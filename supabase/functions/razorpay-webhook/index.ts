// Razorpay webhook → marks a booking/order paid (or failed).
// Configure in Razorpay Dashboard → Settings → Webhooks:
//   URL:    https://<project-ref>.supabase.co/functions/v1/razorpay-webhook
//   Events: payment.captured, order.paid, payment.failed
//   Secret: same value as the RAZORPAY_WEBHOOK_SECRET function secret
// Deployed with verify_jwt = false (Razorpay sends no Supabase JWT); the HMAC
// signature check below is the authentication.
import { adminClient, hmacSha256Hex, safeEqual } from '../_shared/http.ts';

type RazorpayEvent = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string; amount?: number } };
    order?: { entity?: { id?: string; amount_paid?: number } };
  };
};

const ok = (msg = 'ok') => new Response(msg, { status: 200 });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return new Response('Webhook not configured', { status: 503 });

  const raw = await req.text(); // signature is over the exact raw body
  const signature = req.headers.get('x-razorpay-signature') || '';
  const expected = await hmacSha256Hex(secret, raw);
  if (!signature || !safeEqual(expected, signature)) return new Response('Invalid signature', { status: 400 });

  let evt: RazorpayEvent;
  try {
    evt = JSON.parse(raw);
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }
  const payment = evt?.payload?.payment?.entity;
  const rzOrder = evt?.payload?.order?.entity;
  const orderId: string | undefined = payment?.order_id || rzOrder?.id;
  if (!orderId) return ok('ignored');

  const db = adminClient();
  // Which FixWow record owns this Razorpay order?
  let table: 'bookings' | 'orders' = 'bookings';
  let { data: row, error: lookupErr } = await db.from('bookings').select('id, payment_status').eq('razorpay_order_id', orderId).maybeSingle();
  if (!row && !lookupErr) {
    table = 'orders';
    ({ data: row, error: lookupErr } = await db.from('orders').select('id, payment_status').eq('razorpay_order_id', orderId).maybeSingle());
  }
  if (lookupErr) {
    console.error('lookup failed', lookupErr.message);
    return new Response('db error', { status: 500 }); // Razorpay retries non-2xx
  }
  if (!row) {
    console.warn('webhook for unknown razorpay order', orderId);
    return ok('unknown order');
  }

  if (evt.event === 'payment.captured' || evt.event === 'order.paid') {
    if (row.payment_status === 'paid') return ok('already paid'); // idempotent: Razorpay retries
    const amountPaise = payment?.amount ?? rzOrder?.amount_paid ?? 0;
    const { error } = await db
      .from(table)
      .update({
        payment_status: 'paid',
        payment_method: 'online',
        razorpay_payment_id: payment?.id ?? null,
        amount_paid: Math.round(Number(amountPaise) / 100),
        paid_at: new Date().toISOString(),
      })
      .eq('id', row.id);
    if (error) {
      console.error('mark paid failed', error.message);
      return new Response('db error', { status: 500 }); // Razorpay will retry
    }
    return ok('paid');
  }

  if (evt.event === 'payment.failed' && row.payment_status !== 'paid') {
    await db.from(table).update({ payment_status: 'failed' }).eq('id', row.id);
    return ok('failed recorded');
  }
  return ok('ignored');
});
