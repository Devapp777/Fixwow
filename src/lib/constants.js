/** Shared, backend-agnostic constants and helpers for the data layer. */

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

export const ORDER_STATUSES = ['placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'];

export const LEAD_TYPES = {
  test_drive: 'Test drive / ride',
  sell: 'Sell request',
  valuation: 'Car valuation',
  partner: 'Partner application',
  finance: 'Loan enquiry',
  callback: 'Callback request',
  data_deletion: 'Data deletion request',
};
export const LEAD_STATUSES = ['new', 'contacted', 'converted', 'closed'];

/** DPDP Act 2023 notice shown next to the consent checkbox; stored with each booking. */
export const CONSENT_VERSION = '2026-11-v1';
export const CONSENT_TEXT =
  'I agree that FixWow may use my name, phone number and address to schedule and deliver this service, contact me about it (call, SMS or WhatsApp) and keep a record of the job, as described in the Privacy Policy. I can withdraw consent or ask for my data to be deleted at any time.';

export const phoneLast4 = (phone) => String(phone || '').replace(/\D/g, '').slice(-4);
export const phoneDigits = (phone) => String(phone || '').replace(/\D/g, '').slice(-10);

/** filters: { status, date (YYYY-MM-DD slot date), citySlug, zoneId, q } */
export function filterBookings(list, filters = {}) {
  const q = (filters.q || '').toLowerCase().trim();
  return list.filter((b) => {
    if (filters.status && filters.status !== 'all' && b.status !== filters.status) return false;
    if (filters.date && b.slot?.date !== filters.date) return false;
    if (filters.citySlug && filters.citySlug !== 'all' && b.address?.citySlug !== filters.citySlug) return false;
    if (filters.zoneId && filters.zoneId !== 'all' && (b.address?.zoneId || 'unmapped') !== filters.zoneId) return false;
    if (q) {
      const hay = [b.id, b.customer?.name, b.customer?.phone, b.service?.name, b.address?.line, b.address?.pincode].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
