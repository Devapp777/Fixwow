/**
 * Demo adapter: everything lives in this browser's localStorage (see ../storage.js).
 * The ops dashboard only sees bookings made in the same browser. Used whenever
 * the build has no VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.
 */
import { read, write } from '../storage';
import { istDateKey } from '../format';
import { INITIAL_SELLERS, INITIAL_MARKETPLACE_PRODUCTS } from '../../data/marketplaceData';
import { TRACK_LIMITS, ONLINE_CHANGE_CUTOFF_HOURS, MAX_RESCHEDULES, deviceHint, newTrackToken, lockedError } from '../tracking';
import { TIME_WINDOWS } from '../slots';
import { BOOKING_STATUSES, BOOKING_FLOW, LEAD_TYPES, CONSENT_TEXT, CONSENT_VERSION, filterBookings, phoneDigits } from '../constants';

const LATENCY = 160; // ms, simulated so loading states are exercised
const wait = (ms = LATENCY) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const clone = (v) => JSON.parse(JSON.stringify(v));

/* ------------------------------------------------------------------ */
/* IDs: date-based + per-day sequence, e.g. FW-261126-007              */
/* ------------------------------------------------------------------ */
function nextId(prefix) {
  const day = istDateKey().replace(/-/g, '').slice(2); // YYMMDD
  const counters = read('counters', {});
  const key = `${prefix}-${day}`;
  const seq = (counters[key] || 0) + 1;
  counters[key] = seq;
  write('counters', counters);
  return `${prefix}-${day}-${String(seq).padStart(3, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Bookings                                                             */
/* ------------------------------------------------------------------ */
function getBookings() {
  const list = read('bookings', []);
  // Bookings saved before tracking tokens existed get one on first read.
  if (list.some((b) => !b.trackToken)) {
    for (const b of list) if (!b.trackToken) b.trackToken = newTrackToken();
    write('bookings', list);
  }
  return list;
}
function saveBookings(list) {
  write('bookings', list);
}

/**
 * @param {object} input
 * @param {{name:string, phone:string}} input.customer  phone in E.164
 * @param {{line:string, landmark?:string, pincode:string, citySlug:string, cityName:string, zoneId?:string, zoneName?:string, needsCoverageCheck?:boolean}} input.address
 * @param {{id:string, name:string, price:number, priceUnit?:string, categoryId:string}} input.service
 * @param {{date:string, window:string}} input.slot  date = YYYY-MM-DD (IST)
 */
export async function createBooking(input) {
  await wait();
  const { customer, address, service, slot } = input || {};
  if (!customer?.phone || !customer?.name) throw new Error('Customer name and phone are required');
  if (!address?.pincode || !address?.line) throw new Error('Address and pincode are required');
  if (!service?.id) throw new Error('Service is required');
  if (!slot?.date || !slot?.window) throw new Error('Pick a date and time slot');

  const booking = {
    id: nextId('FW'),
    trackToken: newTrackToken(),
    createdAt: now(),
    updatedAt: now(),
    status: 'requested',
    history: [{ status: 'requested', at: now(), by: 'customer' }],
    customer: { name: customer.name.trim(), phone: customer.phone },
    address,
    service,
    slot,
    rescheduleCount: 0,
    notes: input.notes || '',
    price: {
      base: service.price,
      unit: service.priceUnit || null,
      visitFee: 0,
      // Unit-priced jobs (per sq.ft / per point) are quoted after inspection.
      estimate: service.priceUnit ? null : service.price,
    },
    technician: null,
    payment: { method: 'pay_after_service', status: 'unpaid', amountPaid: null, paidAt: null },
    consent: input.consent?.text ? { at: now(), version: input.consent.version || null, text: input.consent.text } : null,
    source: input.source || 'web',
    lang: input.lang || 'en',
  };
  const list = getBookings();
  list.unshift(booking);
  saveBookings(list);
  return clone(booking);
}

/* Access rules mirror track_booking() in Postgres: a valid token always works;
 * last-4 checks are rate limited per booking and per client. In demo mode every
 * booking lives in this browser, so with no proof at all the booking is shown
 * (the equivalent of the connected adapter's remembered device keys). */
const findBooking = (id) => getBookings().find((x) => x.id.toUpperCase() === String(id || '').trim().toUpperCase()) || null;
function access(id, { token, phoneLast4: last4 } = {}) {
  const code = String(id || '').trim().toUpperCase();
  const b = findBooking(code);
  if (b && token && b.trackToken === String(token).trim().toLowerCase()) return { b, redact: true };
  if (!token && !last4) return { b, redact: false };
  const since = Date.now() - TRACK_LIMITS.windowMinutes * 60000;
  const hint = deviceHint();
  const attempts = read('trackAttempts', []).filter((a) => a.at > since);
  const forCode = attempts.filter((a) => a.code === code);
  const forClient = attempts.filter((a) => a.hint === hint);
  if (forCode.length >= TRACK_LIMITS.perBooking || forClient.length >= TRACK_LIMITS.perClient) {
    const oldest = Math.min(...(forCode.length >= TRACK_LIMITS.perBooking ? forCode : forClient).map((a) => a.at));
    const secs = Math.max(1, Math.ceil((oldest + TRACK_LIMITS.windowMinutes * 60000 - Date.now()) / 1000));
    throw lockedError({ retryAfterSeconds: secs, message: `Too many attempts. Please try again in ${Math.ceil(secs / 60)} min, or WhatsApp us.` });
  }
  if (b && /^\d{4}$/.test(last4 || '') && phoneDigits(b.customer?.phone).endsWith(last4)) return { b, redact: true };
  write('trackAttempts', [...attempts, { code, hint, at: Date.now() }]);
  return { b: null };
}
function redacted(b) {
  return { ...b, customer: { ...b.customer, phone: '+91XXXXXX' + phoneDigits(b.customer.phone).slice(-4) }, address: { ...b.address, line: null, landmark: null }, notes: '', redacted: true };
}

/** (id, { token, phoneLast4 }?) -> booking | null; throws code 'locked'. */
export async function getBooking(id, opts) {
  await wait(120);
  const { b, redact } = access(id, opts);
  return b ? clone(redact ? redacted(b) : b) : null;
}

/** filters: { status, date (YYYY-MM-DD slot date), citySlug, zoneId, q } */
export async function listBookings(filters = {}) {
  await wait(120);
  return clone(filterBookings(getBookings(), filters));
}

/** Bookings for the signed-in customer (demo: matched on the demo-login phone). */
export async function listMyBookings() {
  await wait(120);
  const s = read('auth', null);
  if (!s?.phone) return [];
  return clone(getBookings().filter((b) => phoneDigits(b.customer?.phone) === phoneDigits(s.phone)));
}

function mutateBooking(id, fn) {
  const list = getBookings();
  const i = list.findIndex((b) => b.id === id);
  if (i < 0) throw new Error('Booking not found');
  const updated = fn(clone(list[i]));
  updated.updatedAt = now();
  list[i] = updated;
  saveBookings(list);
  return clone(updated);
}

export async function updateBookingStatus(id, status, { by = 'ops', note = '' } = {}) {
  await wait(100);
  if (!BOOKING_STATUSES.some((s) => s.id === status)) throw new Error('Unknown status');
  return mutateBooking(id, (b) => {
    if (b.status === status) return b;
    b.status = status;
    b.history.push({ status, at: now(), by, note });
    return b;
  });
}

export async function assignTechnician(id, { name, phone }) {
  await wait(100);
  if (!name?.trim()) throw new Error('Technician name is required');
  return mutateBooking(id, (b) => {
    b.technician = { name: name.trim(), phone: phone || '', assignedAt: now() };
    const order = BOOKING_FLOW.indexOf(b.status);
    if (order > -1 && order < BOOKING_FLOW.indexOf('technician_assigned')) {
      b.status = 'technician_assigned';
      b.history.push({ status: 'technician_assigned', at: now(), by: 'ops', note: name.trim() });
    }
    return b;
  });
}

export async function cancelBooking(id, { by = 'customer', reason = '', ...proof } = {}) {
  await wait(100);
  const a = by === 'ops' ? { b: findBooking(id) } : access(id, proof);
  if (!a.b) throw new Error('Booking not found');
  const out = mutateBooking(a.b.id, (b) => {
    if (['completed', 'cancelled'].includes(b.status)) throw new Error('This booking can no longer be cancelled');
    if (by === 'customer' && !['requested', 'confirmed', 'technician_assigned'].includes(b.status))
      throw new Error('Your technician is already on the way – please call us to cancel');
    b.status = 'cancelled';
    b.history.push({ status: 'cancelled', at: now(), by, note: reason });
    return b;
  });
  return a.redact ? redacted(out) : out;
}

/** IST wall-clock Date for a slot (date YYYY-MM-DD + window start hour). */
const slotStart = (date, label) => {
  const w = TIME_WINDOWS.find((x) => x.label === label);
  return new Date(`${date}T${String(w ? w.start : 7).padStart(2, '0')}:00:00+05:30`);
};

/** Mirrors reschedule_booking() in Postgres. */
export async function rescheduleBooking(id, { date, window: label, by = 'customer', ...proof } = {}) {
  await wait(100);
  const a = by === 'ops' ? { b: findBooking(id) } : access(id, proof);
  if (!a.b) throw new Error('Booking not found');
  const out = mutateBooking(a.b.id, (b) => {
    if (!['requested', 'confirmed', 'technician_assigned'].includes(b.status))
      throw new Error('This booking can no longer be rescheduled online – please call or WhatsApp us');
    if (!date || !TIME_WINDOWS.some((w) => w.label === label)) throw new Error('Pick a valid date and time slot');
    if (by !== 'ops') {
      if ((b.rescheduleCount || 0) >= MAX_RESCHEDULES) throw new Error(`This booking has been rescheduled ${MAX_RESCHEDULES} times – please call or WhatsApp us`);
      if (slotStart(b.slot.date, b.slot.window).getTime() - ONLINE_CHANGE_CUTOFF_HOURS * 3600000 < Date.now())
        throw new Error(`Online rescheduling closes ${ONLINE_CHANGE_CUTOFF_HOURS} hours before your slot – please call or WhatsApp us`);
      const next = slotStart(date, label).getTime();
      if (next < Date.now() + 90 * 60000 || date > istDateKey(30)) throw new Error('Pick a slot at least 90 minutes from now and within 30 days');
    }
    if (b.slot.date === date && b.slot.window === label) return b;
    b.slot = { date, window: label };
    b.rescheduleCount = (b.rescheduleCount || 0) + 1;
    b.status = 'requested';
    b.technician = null;
    b.history.push({ status: 'requested', at: now(), by, note: `Rescheduled to ${date}, ${label}` });
    return b;
  });
  return a.redact ? redacted(out) : out;
}

/* ------------------------------------------------------------------ */
/* Orders (marketplace checkout)                                        */
/* ------------------------------------------------------------------ */
export async function createOrder({ items, customer, address, totals, payment = 'pay_on_delivery' }) {
  await wait();
  if (!items?.length) throw new Error('Your cart is empty');
  if (!customer?.phone) throw new Error('Phone is required');
  const order = {
    id: nextId('FWO'),
    createdAt: now(),
    status: 'placed',
    history: [{ status: 'placed', at: now(), by: 'customer' }],
    items: items.map(({ id, name, price, quantity, type, category }) => ({ id, name, price, quantity: quantity || 1, type, category })),
    customer,
    address,
    totals,
    payment,
  };
  const list = read('orders', []);
  list.unshift(order);
  write('orders', list);
  return clone(order);
}

export async function listOrders() {
  await wait(120);
  return clone(read('orders', []));
}

export async function updateOrderStatus(id, status) {
  await wait(100);
  const list = read('orders', []);
  const o = list.find((x) => x.id === id);
  if (!o) throw new Error('Order not found');
  o.status = status;
  o.history.push({ status, at: now(), by: 'ops' });
  write('orders', list);
  return clone(o);
}

/* ------------------------------------------------------------------ */
/* Sellers & listings                                                   */
/* ------------------------------------------------------------------ */
function getSellers() {
  const s = read('sellers', null);
  if (s) return s;
  write('sellers', INITIAL_SELLERS);
  return clone(INITIAL_SELLERS);
}
const SEED_VERSION = 2; // bump when demo listings change; user-created listings are kept
function getListings() {
  const l = read('listings', null);
  if (l && read('listingsSeed', 0) === SEED_VERSION) return l;
  const own = (l || []).filter((x) => !x.demo);
  const seeded = [...own, ...INITIAL_MARKETPLACE_PRODUCTS.map((p) => ({ ...p, demo: true, status: 'active' }))];
  write('listings', seeded);
  write('listingsSeed', SEED_VERSION);
  return seeded;
}

export async function listSellers() {
  await wait(80);
  return clone(getSellers());
}
export async function getSeller(id) {
  await wait(80);
  return clone(getSellers().find((s) => s.id === id) || null);
}
export async function getSellerByPhone(phoneE164) {
  await wait(80);
  const digits = (p) => String(p || '').replace(/\D/g, '').slice(-10);
  return clone(getSellers().find((s) => digits(s.phone) === digits(phoneE164)) || null);
}
export async function createSeller({ phone }) {
  await wait();
  const seller = {
    id: `seller-${Date.now().toString(36)}`,
    name: '',
    photo: '',
    phone,
    location: '',
    businessName: '',
    businessDesc: '',
    memberSince: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    totalSales: 0,
    rating: null,
  };
  const list = getSellers();
  list.push(seller);
  write('sellers', list);
  return clone(seller);
}
export async function updateSeller(id, patch) {
  await wait();
  const list = getSellers();
  const i = list.findIndex((s) => s.id === id);
  if (i < 0) throw new Error('Seller not found');
  list[i] = { ...list[i], ...patch, id };
  write('sellers', list);
  // keep denormalised seller_name on listings in sync
  if (patch.name) {
    const ls = getListings().map((l) => (l.seller_id === id ? { ...l, seller_name: patch.name } : l));
    write('listings', ls);
  }
  return clone(list[i]);
}

/** filters: { vertical, sellerId } */
export async function listListings(filters = {}) {
  await wait();
  return clone(
    getListings().filter((l) => {
      if (l.status && l.status !== 'active') return false;
      if (filters.vertical && l.vertical !== filters.vertical) return false;
      if (filters.sellerId && l.seller_id !== filters.sellerId) return false;
      return true;
    })
  );
}
export async function createListing(sellerId, data) {
  await wait();
  const seller = getSellers().find((s) => s.id === sellerId);
  if (!seller) throw new Error('Seller not found');
  const listing = {
    ...data,
    id: `prod-${Date.now().toString(36)}`,
    seller_id: sellerId,
    seller_name: seller.name || 'FixWow Seller',
    createdAt: now(),
    status: 'active',
    demo: false,
  };
  const list = getListings();
  list.unshift(listing);
  write('listings', list);
  return clone(listing);
}
export async function removeListing(id, sellerId) {
  await wait(100);
  const list = getListings().map((l) => (l.id === id && l.seller_id === sellerId ? { ...l, status: 'removed' } : l));
  write('listings', list);
}

/* ------------------------------------------------------------------ */
/* Waitlist (cities not live yet) and leads (sell / test drive / partner) */
/* ------------------------------------------------------------------ */
export async function joinWaitlist({ phone, pincode, citySlug, cityName, state, serviceId }) {
  await wait();
  if (!phone) throw new Error('Phone is required');
  const list = read('waitlist', []);
  const dup = list.find((w) => w.phone === phone && w.pincode === pincode);
  if (dup) return clone(dup);
  const entry = { id: nextId('WL'), createdAt: now(), phone, pincode, citySlug: citySlug || 'other', cityName: cityName || 'Other', state: state || 'Other', serviceId: serviceId || null };
  list.unshift(entry);
  write('waitlist', list);
  return clone(entry);
}
export async function listWaitlist() {
  await wait(100);
  return clone(read('waitlist', []));
}

export async function createLead(type, data) {
  await wait();
  if (!LEAD_TYPES[type]) throw new Error('Unknown lead type');
  const lead = { id: nextId('LD'), type, createdAt: now(), status: 'new', ...data };
  const list = read('leads', []);
  list.unshift(lead);
  write('leads', list);
  return clone(lead);
}
export async function listLeads() {
  await wait(100);
  return clone(read('leads', []));
}
export async function updateLeadStatus(id, status) {
  const list = read('leads', []);
  const l = list.find((x) => x.id === id);
  if (l) {
    l.status = status;
    write('leads', list);
  }
  return clone(l);
}

/* ------------------------------------------------------------------ */
/* Demo seeding for the ops dashboard                                   */
/* ------------------------------------------------------------------ */
export async function seedDemoBookings() {
  const samples = [
    ['Anita R.', '+919845012345', 'thanisandra', 'Thanisandra & Shobha City', '560077', 'ac-jet-service', 'Power Jet Deep Clean AC Service', 499, 'appliances'],
    ['Karthik M.', '+919900123456', 'hebbal', 'Hebbal & Sahakarnagar', '560092', 'bike-general-service', 'Standard Doorstep Bike Service', 499, 'automobile'],
    ['Fathima S.', '+918123456789', 'yelahanka', 'Yelahanka & Yelahanka New Town', '560064', 'leakage-tap-repair', 'Tap, Mixer, Faucet & Shower Leak Repair', 149, 'plumbing'],
    ['Rohit P.', '+917019876543', 'koramangala', 'Koramangala & HSR Layout', '560034', 'mcb-tripping-fix', 'MCB Tripping & Short Circuit Emergency Fix', 249, 'home-wiring'],
  ];
  for (const [i, s] of samples.entries()) {
    await createBooking({
      customer: { name: `${s[0]} (demo)`, phone: s[1] },
      address: { line: `#${12 + i * 7}, 2nd Cross (demo address)`, pincode: s[4], citySlug: 'bengaluru', cityName: 'Bengaluru', zoneId: s[2], zoneName: s[3] },
      service: { id: s[5], name: s[6], price: s[7], categoryId: s[8] },
      slot: { date: istDateKey(i % 3), window: ['10 AM – 12 PM', '12 – 2 PM', '4 – 6 PM', '6 – 8 PM'][i] },
      source: 'demo-seed',
      consent: { text: CONSENT_TEXT, version: CONSENT_VERSION },
    });
  }
}

/* ------------------------------------------------------------------ */
/* Realtime + payments: not available in demo mode                     */
/* ------------------------------------------------------------------ */
// localStorage already broadcasts changes across tabs (see storage.subscribe).
export function watchBooking() {
  return () => {};
}
export function watchOps() {
  return () => {};
}
export async function createPaymentOrder() {
  throw new Error('Online payment is not available in demo mode');
}

/* ------------------------------------------------------------------ */
/* Auth (demo): no SMS is sent, code 123456 signs any number in.        */
/* ------------------------------------------------------------------ */
export const DEMO_OTP = '123456';
export async function sendOtp(phoneE164) {
  await wait();
  if (!/^\+91[6-9]\d{9}$/.test(phoneE164 || '')) throw new Error('Enter a valid Indian mobile number');
  return { demo: true };
}
export async function verifyOtp(phoneE164, code) {
  await wait();
  if (code !== DEMO_OTP) throw new Error(`That code is not right. (Demo code: ${DEMO_OTP})`);
  const session = { phone: phoneE164, userId: `demo-${phoneDigits(phoneE164)}`, role: null, demo: true };
  write('auth', session);
  return session;
}
export async function getSession() {
  return read('auth', null);
}
export async function signOut() {
  write('auth', null);
}
export function onAuthChange(cb) {
  const h = (e) => { if (e.detail?.key === 'auth') cb(read('auth', null)); };
  window.addEventListener('fixwow:store', h);
  return () => window.removeEventListener('fixwow:store', h);
}
