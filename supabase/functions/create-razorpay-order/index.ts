// POST { kind: 'booking' | 'order', id: string, trackToken?: string }
// Creates a Razorpay order for a FixWow booking/order. The amount is ALWAYS
// computed here from the database (services rate card / server-priced order),
// never taken from the client.
//
// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET (+ SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY which the platform injects).
import { adminClient, corsHeaders, json, phoneDigits } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed' }, 405);

  const keyId = Deno.env.get('RAZORPAY_KEY_ID');
  const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) return json(req, { error: 'Online payments are not configured yet. Please pay after the service.' }, 503);

  let body: { kind?: string; id?: string; trackToken?: string | null };
  try {
    body = await req.json();
  } catch {
    return json(req, { error: 'Invalid JSON' }, 400);
  }
  const kind = body.kind === 'order' ? 'order' : 'booking';
  const id = String(body.id || '').trim().toUpperCase();
  if (!/^FWO?-\d{6}-\d{3,}$/.test(id)) return json(req, { error: 'Invalid id' }, 400);

  const db = adminClient();

  // Who is calling? (optional: anonymous customers prove access with the booking's
  // public tracking token – not phone digits, which would be an unthrottled oracle)
  type AuthUser = { id: string; phone?: string; app_metadata?: Record<string, unknown> };
  let user: AuthUser | null = null;
  const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (jwt && jwt !== Deno.env.get('SUPABASE_ANON_KEY')) {
    const { data } = await db.auth.getUser(jwt);
    user = (data?.user ?? null) as AuthUser | null;
  }
  const u = user as AuthUser | null;
  let isOps = u?.app_metadata?.role === 'ops';
  if (u && !isOps) {
    const { data } = await db.from('profiles').select('role').eq('id', u.id).maybeSingle();
    isOps = data?.role === 'ops';
  }
  const caller = user as AuthUser | null;
  const token = /^[a-z2-7]{10}$/.test(body.trackToken || '') ? body.trackToken! : null;
  const owns = (row: { customer_id: string | null; customer_phone_digits: string; track_token?: string | null }): boolean =>
    Boolean(isOps ||
    (caller && row.customer_id === caller.id) ||
    (caller?.phone && phoneDigits(caller.phone) === row.customer_phone_digits) ||
    (token && row.track_token === token));

  let amountInr: number;
  let receipt: string;
  let description: string;
  let prefill: Record<string, string>;
  const table = kind === 'booking' ? 'bookings' : 'orders';

  if (kind === 'booking') {
    const { data: b } = await db
      .from('bookings')
      .select('id, status, payment_status, service_id, customer_id, customer_name, customer_phone, customer_phone_digits, track_token')
      .eq('id', id)
      .maybeSingle();
    if (!b || !owns(b)) return json(req, { error: 'Booking not found' }, 404);
    if (b.payment_status === 'paid') return json(req, { error: 'This booking is already paid' }, 409);
    if (['cancelled', 'completed'].includes(b.status)) return json(req, { error: 'This booking can no longer be paid online' }, 409);
    // Price from the server-side rate card at payment time.
    const { data: svc } = await db.from('services').select('name, price, price_unit, active').eq('id', b.service_id).maybeSingle();
    if (!svc || !svc.active) return json(req, { error: 'Service unavailable' }, 409);
    if (svc.price_unit) return json(req, { error: 'This job is quoted after inspection – please pay after the service' }, 409);
    amountInr = svc.price;
    receipt = b.id;
    description = `${svc.name} · ${b.id}`;
    prefill = { name: b.customer_name || '', contact: b.customer_phone || '' };
  } else {
    const { data: o } = await db
      .from('orders')
      .select('id, status, payment_status, total_amount, prices_verified, customer_id, customer_name, customer_phone, customer_phone_digits')
      .eq('id', id)
      .maybeSingle();
    if (!o || !owns(o)) return json(req, { error: 'Order not found' }, 404);
    if (o.payment_status === 'paid') return json(req, { error: 'This order is already paid' }, 409);
    if (o.status === 'cancelled') return json(req, { error: 'This order was cancelled' }, 409);
    if (!o.prices_verified || !o.total_amount) return json(req, { error: 'This order needs a confirmed quote – pay on delivery' }, 409);
    amountInr = o.total_amount;
    receipt = o.id;
    description = `FixWow order ${o.id}`;
    prefill = { name: o.customer_name || '', contact: o.customer_phone || '' };
  }

  if (!Number.isInteger(amountInr) || amountInr <= 0) return json(req, { error: 'Nothing to pay' }, 409);

  const rp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amountInr * 100, currency: 'INR', receipt, notes: { kind, id } }),
  });
  const order = await rp.json();
  if (!rp.ok) {
    console.error('razorpay order failed', rp.status, order?.error?.description);
    return json(req, { error: 'Could not start the payment. Please try again or pay after the service.' }, 502);
  }

  const { error } = await db.from(table).update({ razorpay_order_id: order.id, payment_status: 'pending', payment_method: 'online' }).eq('id', id);
  if (error) console.error('db update failed', error.message);

  return json(req, { orderId: order.id, amount: order.amount, currency: order.currency, keyId, description, prefill });
});
