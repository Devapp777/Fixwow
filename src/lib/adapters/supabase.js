/**
 * Supabase adapter: same function names and return shapes as ./local.js.
 * Loaded lazily (dynamic import from ../api.js) only when the build has
 * VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY. Security lives in the database
 * (RLS + SECURITY DEFINER RPCs in /supabase/migrations), not here.
 */
import { supabase } from '../supabase';
import { read, write, notify } from '../storage';
import { filterBookings, phoneDigits, phoneLast4 } from '../constants';
import { deviceHint, lockedError } from '../tracking';

const fail = (error) => {
  const e = new Error(error?.message || 'Something went wrong. Please try again or WhatsApp us.');
  e.code = error?.code;
  return e;
};
async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw fail(error);
  return data;
}
async function q(promise) {
  const { data, error } = await promise;
  if (error) throw fail(error);
  return data;
}
async function currentUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user || null;
}

/* ------------------------------------------------------------------ */
/* Tracking keys: the public token (and last 4 phone digits) for        */
/* bookings opened on this device, so /track/:id opens without asking.  */
/* ------------------------------------------------------------------ */
const trackKey = (id) => {
  const v = read('trackKeys', {})[String(id).toUpperCase()];
  return typeof v === 'string' ? { last4: v } : v || {};
};
function rememberTrackKey(id, { last4, token } = {}) {
  if (!id) return;
  const prev = trackKey(id);
  const next = { ...prev };
  if (/^\d{4}$/.test(last4 || '')) next.last4 = last4;
  if (/^[a-z2-7]{10}$/.test(token || '')) next.token = token;
  write('trackKeys', { ...read('trackKeys', {}), [String(id).toUpperCase()]: next });
}
/** RPC args proving access to a booking (explicit values win over remembered ones). */
function proof(code, { phoneLast4: last4, token } = {}) {
  const k = trackKey(code);
  return { phone_last4: last4 || k.last4 || null, token: token || k.token || null, client_hint: deviceHint() };
}
/** null -> not found / not allowed; { locked } -> throw; else the booking. */
function guarded(code, b, args) {
  if (b?.locked) throw lockedError(b);
  if (b) rememberTrackKey(code, { last4: args.phone_last4, token: b.trackToken || args.token });
  return b || null;
}

/* ------------------------------------------------------------------ */
/* Bookings                                                             */
/* ------------------------------------------------------------------ */
export async function createBooking(input) {
  const { customer, address, service, slot } = input || {};
  if (!customer?.phone || !customer?.name) throw new Error('Customer name and phone are required');
  if (!address?.pincode || !address?.line) throw new Error('Address and pincode are required');
  if (!service?.id) throw new Error('Service is required');
  if (!slot?.date || !slot?.window) throw new Error('Pick a date and time slot');
  const booking = await rpc('create_booking', {
    p: {
      customer: { name: customer.name.trim(), phone: customer.phone },
      address: { line: address.line, landmark: address.landmark || '', pincode: address.pincode, citySlug: address.citySlug, zoneId: address.zoneId || '' },
      service: { id: service.id },
      slot,
      notes: input.notes || '',
      source: input.source || 'web',
      lang: input.lang || 'en',
      consent: input.consent || null,
      paymentMethod: input.paymentMethod === 'online' ? 'online' : 'pay_after_service',
    },
  });
  rememberTrackKey(booking.id, { last4: phoneLast4(customer.phone), token: booking.trackToken });
  notify('bookings');
  return booking;
}

/**
 * Signed-in owners/ops read the full booking; everyone else needs the public
 * tracking token (share link) or the last 4 digits of the booking phone, both
 * remembered on the booking device. Returns null when not found / not allowed
 * (the Track page then asks for the digits); throws code 'locked' after too
 * many wrong attempts.
 */
export async function getBooking(id, opts = {}) {
  const code = String(id || '').trim().toUpperCase();
  if (!code) return null;
  if (await currentUser()) {
    const own = await rpc('get_booking', { booking_code: code });
    if (own) return own;
  }
  const args = proof(code, opts);
  if (!args.phone_last4 && !args.token) return null;
  return guarded(code, await rpc('track_booking', { booking_code: code, ...args }), args);
}

export async function listBookings(filters = {}) {
  return filterBookings((await rpc('list_bookings')) || [], filters);
}

export async function listMyBookings() {
  const user = await currentUser();
  if (!user) return [];
  const mine = phoneDigits(user.phone);
  // list_bookings is RLS-scoped; filter again so an ops user sees only their own here.
  return ((await rpc('list_bookings')) || []).filter((b) => phoneDigits(b.customer?.phone) === mine);
}

export async function updateBookingStatus(id, status, { note = '' } = {}) {
  const b = await rpc('ops_update_booking_status', { booking_code: id, new_status: status, note });
  notify('bookings');
  return b;
}

export async function assignTechnician(id, { name, phone }) {
  if (!name?.trim()) throw new Error('Technician name is required');
  const b = await rpc('ops_assign_technician', { booking_code: id, tech_name: name.trim(), tech_phone: phone || '' });
  notify('bookings');
  return b;
}

export async function cancelBooking(id, { reason = '', ...opts } = {}) {
  const code = String(id || '').trim().toUpperCase();
  const args = proof(code, opts);
  const b = guarded(code, await rpc('cancel_booking', { booking_code: code, reason, ...args }), args);
  if (!b) throw new Error('Booking not found');
  notify('bookings');
  return b;
}

/** Move the slot (before the technician is en route, >= 2 h before the current slot). */
export async function rescheduleBooking(id, { date, window: slotWindow, ...opts } = {}) {
  const code = String(id || '').trim().toUpperCase();
  const args = proof(code, opts);
  const b = guarded(code, await rpc('reschedule_booking', { booking_code: code, new_date: date, new_window: slotWindow, ...args }), args);
  if (!b) throw new Error('Booking not found');
  notify('bookings');
  return b;
}

/* ------------------------------------------------------------------ */
/* Orders                                                               */
/* ------------------------------------------------------------------ */
export async function createOrder({ items, customer, address, totals, payment = 'pay_on_delivery', consent = null }) {
  if (!items?.length) throw new Error('Your cart is empty');
  if (!customer?.phone) throw new Error('Phone is required');
  const order = await rpc('create_order', {
    p: { items: items.map(({ id, name, price, quantity, type, category }) => ({ id, name, price, quantity: quantity || 1, type, category })), customer, address, totals, payment, consent },
  });
  notify('orders');
  return order;
}

export async function listOrders() {
  return (await rpc('list_orders')) || [];
}

export async function updateOrderStatus(id, status) {
  await q(supabase.from('orders').update({ status }).eq('id', id));
  notify('orders');
  return (await listOrders()).find((o) => o.id === id) || null;
}

/* ------------------------------------------------------------------ */
/* Sellers & listings                                                   */
/* ------------------------------------------------------------------ */
const toSeller = (r) =>
  r && r.id
    ? {
        id: r.id,
        name: r.name || '',
        photo: r.photo || '',
        phone: r.phone || '',
        location: r.location || '',
        businessName: r.business_name || '',
        businessDesc: r.business_desc || '',
        memberSince: r.member_since || '',
        totalSales: r.total_sales || 0,
        rating: r.rating == null ? null : Number(r.rating),
        isPhotoUploaded: Boolean(r.photo),
        demo: Boolean(r.is_demo),
      }
    : null;

const SELLER_FIELDS = { name: 'name', photo: 'photo', location: 'location', businessName: 'business_name', businessDesc: 'business_desc' };

export async function listSellers() {
  return (await q(supabase.from('sellers').select('*').order('created_at'))).map(toSeller);
}
export async function getSeller(id) {
  return toSeller(await q(supabase.from('sellers').select('*').eq('id', id).maybeSingle()));
}
/** Connected mode: the signed-in user's seller row (phone comes from the verified session). */
export async function getSellerByPhone() {
  if (!(await currentUser())) return null;
  return toSeller(await rpc('my_seller'));
}
export async function createSeller({ phone }) {
  const user = await currentUser();
  if (!user) throw new Error('Please sign in first');
  const row = await q(
    supabase
      .from('sellers')
      .insert({ user_id: user.id, phone: phone || `+${user.phone}`, member_since: new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) })
      .select('*')
      .single()
  );
  notify('sellers');
  return toSeller(row);
}
export async function updateSeller(id, patch) {
  const row = {};
  for (const [k, col] of Object.entries(SELLER_FIELDS)) if (k in patch) row[col] = patch[k] ?? '';
  const data = await q(supabase.from('sellers').update(row).eq('id', id).select('*').single());
  notify('sellers');
  notify('listings');
  return toSeller(data);
}

const LISTING_COLS = { id: 'id', seller_id: 'seller_id', vertical: 'vertical', categoryId: 'category_id', categoryName: 'category_name', title: 'title', brand: 'brand', price: 'price', originalPrice: 'original_price', image: 'image' };
const toListing = (r) => ({
  ...(r.details || {}),
  id: r.id,
  seller_id: r.seller_id,
  seller_name: r.sellers?.name || 'FixWow Seller',
  vertical: r.vertical,
  categoryId: r.category_id,
  categoryName: r.category_name,
  title: r.title,
  brand: r.brand,
  price: r.price,
  originalPrice: r.original_price,
  image: r.image,
  status: r.status,
  demo: r.is_demo,
  createdAt: r.created_at,
});

export async function listListings(filters = {}) {
  let query = supabase.from('listings').select('*, sellers(name)').eq('status', 'active').order('created_at', { ascending: false });
  if (filters.vertical) query = query.eq('vertical', filters.vertical);
  if (filters.sellerId) query = query.eq('seller_id', filters.sellerId);
  return (await q(query)).map(toListing);
}
export async function createListing(sellerId, data) {
  const row = { seller_id: sellerId, details: {} };
  for (const [k, v] of Object.entries(data || {})) {
    if (['id', 'seller_id', 'seller_name', 'status', 'demo', 'createdAt'].includes(k)) continue;
    if (LISTING_COLS[k]) row[LISTING_COLS[k]] = v;
    else row.details[k] = v;
  }
  row.price = Math.round(Number(row.price) || 0);
  if (row.original_price != null) row.original_price = Math.round(Number(row.original_price) || 0) || null;
  const created = await q(supabase.from('listings').insert(row).select('*, sellers(name)').single());
  notify('listings');
  return toListing(created);
}
export async function removeListing(id, sellerId) {
  await q(supabase.from('listings').update({ status: 'removed' }).eq('id', id).eq('seller_id', sellerId));
  notify('listings');
}

/* ------------------------------------------------------------------ */
/* Waitlist + leads                                                     */
/* ------------------------------------------------------------------ */
export async function joinWaitlist(entry) {
  if (!entry?.phone) throw new Error('Phone is required');
  const w = await rpc('join_waitlist', { p: entry });
  notify('waitlist');
  return w;
}
export async function listWaitlist() {
  const rows = await q(supabase.from('waitlist').select('*').order('created_at', { ascending: false }));
  return rows.map((w) => ({ id: w.id, createdAt: w.created_at, phone: w.phone, pincode: w.pincode, citySlug: w.city_slug, cityName: w.city_name, state: w.state, serviceId: w.service_id }));
}
export async function createLead(type, data) {
  const lead = await rpc('create_lead', { lead_type: type, data: data || {} });
  notify('leads');
  return lead;
}
export async function listLeads() {
  const rows = await q(supabase.from('leads').select('*').order('created_at', { ascending: false }));
  return rows.map((l) => ({ ...(l.data || {}), id: l.id, type: l.type, createdAt: l.created_at, status: l.status, name: l.name, phone: l.phone }));
}
export async function updateLeadStatus(id, status) {
  const l = await q(supabase.from('leads').update({ status }).eq('id', id).select('*').single());
  notify('leads');
  return { ...(l.data || {}), id: l.id, type: l.type, createdAt: l.created_at, status: l.status, name: l.name, phone: l.phone };
}

export async function seedDemoBookings() {
  throw new Error('Sample bookings are only available in demo mode');
}

/* ------------------------------------------------------------------ */
/* Realtime                                                             */
/* ------------------------------------------------------------------ */
/**
 * /track/:id – listens on the public broadcast topic `track:<id>` (the DB
 * trigger sends a PII-free nudge on every status / technician / payment
 * change) and refetches through the normal RLS/RPC path. A slow poll covers
 * dropped sockets.
 */
export function watchBooking(id) {
  const code = String(id || '').toUpperCase();
  if (!code) return () => {};
  const channel = supabase
    .channel(`track:${code}`, { config: { private: false } })
    .on('broadcast', { event: 'booking_changed' }, () => notify('bookings'))
    .subscribe();
  const poll = setInterval(() => {
    if (document.visibilityState === 'visible') notify('bookings');
  }, 60000);
  return () => {
    clearInterval(poll);
    supabase.removeChannel(channel);
  };
}

/** /ops – row changes on operational tables (RLS limits events to ops users). */
export function watchOps() {
  const map = { bookings: 'bookings', booking_events: 'bookings', orders: 'orders', leads: 'leads', waitlist: 'waitlist' };
  let channel = supabase.channel('ops-live');
  for (const [table, key] of Object.entries(map)) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => notify(key));
  }
  channel.subscribe();
  return () => supabase.removeChannel(channel);
}

/* ------------------------------------------------------------------ */
/* Payments (Razorpay via Edge Function – amount is computed server-side) */
/* ------------------------------------------------------------------ */
export async function createPaymentOrder({ kind = 'booking', id }) {
  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: { kind, id, trackToken: kind === 'booking' ? trackKey(id).token || null : null },
  });
  if (error) {
    // FunctionsHttpError keeps the Response in `context`; surface the function's own message.
    let msg = '';
    try {
      msg = (await error.context?.json())?.error || '';
    } catch {
      /* not JSON */
    }
    throw new Error(msg || 'Could not start the payment. Please pay after the service.');
  }
  if (data?.error) throw new Error(data.error);
  return data; // { orderId, amount, currency, keyId, name, description, prefill }
}

/* ------------------------------------------------------------------ */
/* Auth: Supabase phone OTP (+91 only)                                   */
/* ------------------------------------------------------------------ */
const isIndian = (p) => /^\+91[6-9]\d{9}$/.test(p || '');

async function toSession(session) {
  if (!session?.user) return null;
  const u = session.user;
  let role = u.app_metadata?.role || null;
  if (!role) {
    const { data } = await supabase.from('profiles').select('role').eq('id', u.id).maybeSingle();
    role = data?.role || 'customer';
  }
  return { phone: u.phone ? `+${String(u.phone).replace(/^\+/, '')}` : null, userId: u.id, role, demo: false };
}

export async function sendOtp(phoneE164) {
  if (!isIndian(phoneE164)) throw new Error('Only Indian (+91) mobile numbers are supported');
  const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164 });
  if (error) throw fail(error);
  return { demo: false };
}
export async function verifyOtp(phoneE164, code) {
  if (!isIndian(phoneE164)) throw new Error('Only Indian (+91) mobile numbers are supported');
  const { data, error } = await supabase.auth.verifyOtp({ phone: phoneE164, token: code, type: 'sms' });
  if (error) throw fail(error);
  notify('auth');
  return toSession(data.session);
}
export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return toSession(data.session);
}
export async function signOut() {
  await supabase.auth.signOut();
  notify('auth');
}
export function onAuthChange(cb) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    // Defer: calling supabase inside this callback can deadlock the auth lock.
    setTimeout(() => toSession(session).then(cb), 0);
  });
  return () => data.subscription.unsubscribe();
}
