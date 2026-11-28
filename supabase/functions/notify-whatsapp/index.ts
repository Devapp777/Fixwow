// WhatsApp Cloud API notifications on booking confirmed / technician assigned.
//
// Trigger: Supabase Dashboard → Database → Webhooks → new webhook on
// public.bookings, event UPDATE, type "Supabase Edge Functions" → notify-whatsapp,
// add HTTP header  x-webhook-secret: <NOTIFY_WEBHOOK_SECRET>.
//
// Env (all optional – without them this function is a no-op that returns 200):
//   WHATSAPP_TOKEN               permanent system-user token (Meta Business)
//   WHATSAPP_PHONE_NUMBER_ID     sender phone number id
//   WHATSAPP_TEMPLATE_CONFIRMED  approved template name, default "booking_confirmed"
//   WHATSAPP_TEMPLATE_ASSIGNED   approved template name, default "technician_assigned"
//   WHATSAPP_TEMPLATE_LANG       template language code, default "en"
//   NOTIFY_WEBHOOK_SECRET        shared secret expected in x-webhook-secret
//
// Template body parameters (in order):
//   booking_confirmed:   {{1}} customer name, {{2}} booking id, {{3}} service, {{4}} slot
//   technician_assigned: {{1}} customer name, {{2}} booking id, {{3}} technician name, {{4}} technician phone
import { safeEqual } from '../_shared/http.ts';

type Booking = {
  id: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  service_name: string | null;
  slot_date: string;
  slot_window: string;
  technician_name: string | null;
  technician_phone: string | null;
  lang?: string;
};

const respond = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return respond({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('NOTIFY_WEBHOOK_SECRET');
  if (secret && !safeEqual(req.headers.get('x-webhook-secret') || '', secret)) return respond({ error: 'Unauthorized' }, 401);

  const payload = await req.json().catch(() => null);
  const record: Booking | undefined = payload?.record;
  const old: Partial<Booking> | undefined = payload?.old_record;
  if (payload?.table !== 'bookings' || !record || record.status === old?.status) return respond({ skipped: 'no status change' });

  const kind = record.status === 'confirmed' ? 'confirmed' : record.status === 'technician_assigned' ? 'assigned' : null;
  if (!kind) return respond({ skipped: `status ${record.status} has no template` });

  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');
  if (!token || !phoneId) return respond({ skipped: 'WhatsApp not configured' });

  const template =
    kind === 'confirmed'
      ? Deno.env.get('WHATSAPP_TEMPLATE_CONFIRMED') || 'booking_confirmed'
      : Deno.env.get('WHATSAPP_TEMPLATE_ASSIGNED') || 'technician_assigned';
  const params =
    kind === 'confirmed'
      ? [record.customer_name, record.id, record.service_name || 'your service', `${record.slot_date}, ${record.slot_window}`]
      : [record.customer_name, record.id, record.technician_name || 'our technician', record.technician_phone || '+91 90190 88160'];

  const to = String(record.customer_phone).replace(/\D/g, ''); // 91XXXXXXXXXX
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'template',
      template: {
        name: template,
        language: { code: Deno.env.get('WHATSAPP_TEMPLATE_LANG') || 'en' },
        components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text: String(text).slice(0, 200) })) }],
      },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('whatsapp send failed', res.status, out?.error?.message);
    return respond({ error: 'send failed', status: res.status }, 200); // don't make the DB webhook retry forever
  }
  return respond({ sent: true, template, id: out?.messages?.[0]?.id });
});
