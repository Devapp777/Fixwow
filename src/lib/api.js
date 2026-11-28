/**
 * FixWow data layer.
 *
 * Every function is async and returns plain JSON objects so this module can be
 * swapped for Supabase / a REST backend without touching the UI: keep the same
 * function names and return shapes, replace the bodies with fetch() / supabase
 * calls. Today everything is persisted in localStorage (see ./storage.js), which
 * means data lives only in the visitor's browser – the ops dashboard sees
 * bookings made in the same browser.
 */
import { read, write, subscribe as subscribeStore } from './storage';
import { istDateKey } from './format';
import { INITIAL_SELLERS, INITIAL_MARKETPLACE_PRODUCTS } from '../data/marketplaceData';

const LATENCY = 160; // ms, simulated so loading states are exercised
const wait = (ms = LATENCY) => new Promise((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();
const clone = (v) => JSON.parse(JSON.stringify(v));

export const subscribe = subscribeStore;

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
export const BOOKING_STATUSES = [
  { id: 'requested', label: 'Requested', hint: 'We have your request and will confirm shortly.' },
  { id: 'confirmed', label: 'Confirmed', hint: 'Your slot is locked in.' },
  { id: 'technician_assigned', label: 'Technician assigned', hint: 'A verified technician is on your job.' },
  { id: 'en_route', label: 'On the way', hint: 'Your technician is travelling to you.' },
  { id: 'in_progress', label: 'Work in progress', hint: 'Repair underway.' },
  { id: 'completed', label: 'Completed', hint: '30-day rework guarantee starts today.' },
  { id: 'cancelled', label: 'Cancelled', hint: 'This booking was cancelled.' },
];
export const BOOKING_FLOW = BOOKING_STATUSES.filter((s) => s.id !== 'cancelled').map((s) => s.id);
export const statusLabel = (id) => BOOKING_STATUSES.find((s) => s.id === id)?.label || id;

function getBookings() {
  return read('bookings', []);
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
    createdAt: now(),
    updatedAt: now(),
    status: 'requested',
    history: [{ status: 'requested', at: now(), by: 'customer' }],
    customer: { name: customer.name.trim(), phone: customer.phone },
    address,
    service,
    slot,
    notes: input.notes || '',
    price: {
      base: service.price,
      unit: service.priceUnit || null,
      visitFee: 0,
      // Unit-priced jobs (per sq.ft / per point) are quoted after inspection.
      estimate: service.priceUnit ? null : service.price,
    },
    technician: null,
    source: input.source || 'web',
    lang: input.lang || 'en',
  };
  const list = getBookings();
  list.unshift(booking);
  saveBookings(list);
  return clone(booking);
}

export async function getBooking(id) {
  await wait(120);
  const b = getBookings().find((x) => x.id.toUpperCase() === String(id || '').toUpperCase());
  return b ? clone(b) : null;
}

/** filters: { status, date (YYYY-MM-DD slot date), citySlug, zoneId, q } */
export async function listBookings(filters = {}) {
  await wait(120);
  const q = (filters.q || '').toLowerCase().trim();
  return clone(
    getBookings().filter((b) => {
      if (filters.status && filters.status !== 'all' && b.status !== filters.status) return false;
      if (filters.date && b.slot?.date !== filters.date) return false;
      if (filters.citySlug && filters.citySlug !== 'all' && b.address?.citySlug !== filters.citySlug) return false;
      if (filters.zoneId && filters.zoneId !== 'all' && (b.address?.zoneId || 'unmapped') !== filters.zoneId) return false;
      if (q) {
        const hay = [b.id, b.customer?.name, b.customer?.phone, b.service?.name, b.address?.line, b.address?.pincode].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
  );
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

export async function cancelBooking(id, { by = 'customer', reason = '' } = {}) {
  await wait(100);
  return mutateBooking(id, (b) => {
    if (['completed', 'cancelled'].includes(b.status)) throw new Error('This booking can no longer be cancelled');
    if (by === 'customer' && !['requested', 'confirmed', 'technician_assigned'].includes(b.status))
      throw new Error('Your technician is already on the way – please call us to cancel');
    b.status = 'cancelled';
    b.history.push({ status: 'cancelled', at: now(), by, note: reason });
    return b;
  });
}

/* ------------------------------------------------------------------ */
/* Orders (marketplace checkout)                                        */
/* ------------------------------------------------------------------ */
export const ORDER_STATUSES = ['placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'];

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

export const LEAD_TYPES = {
  test_drive: 'Test drive / ride',
  sell: 'Sell request',
  valuation: 'Car valuation',
  partner: 'Partner application',
  finance: 'Loan enquiry',
  callback: 'Callback request',
};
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
    });
  }
}
