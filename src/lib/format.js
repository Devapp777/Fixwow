const TZ = 'Asia/Kolkata';

export function inr(n) {
  if (n == null || Number.isNaN(Number(n))) return '—';
  return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

/** ₹4.25 L style for big ticket items (cars). */
export function inrCompact(n) {
  if (n >= 100000) return '₹' + (n / 100000).toFixed(n % 100000 === 0 ? 0 : 2).replace(/\.?0+$/, '') + ' L';
  return inr(n);
}

export function priceLabel(svc) {
  if (!svc) return '';
  return svc.priceUnit ? `${inr(svc.price)} ${svc.priceUnit.replace('per ', '/ ')}` : inr(svc.price);
}

export function formatDate(d, opts = {}) {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleDateString('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', ...opts });
}

export function formatDateTime(d) {
  const date = d instanceof Date ? d : new Date(d);
  return date.toLocaleString('en-IN', { timeZone: TZ, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** YYYY-MM-DD for "today" in IST, or for a date offset in days. */
export function istDateKey(offsetDays = 0, base = new Date()) {
  const d = new Date(base.getTime() + offsetDays * 86400000);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return parts; // en-CA gives YYYY-MM-DD
}

/** Current hour+minute in IST as fractional hours, e.g. 14.5 */
export function istHourNow(base = new Date()) {
  const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
    .format(base)
    .split(':')
    .map(Number);
  return h + m / 60;
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'FW';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}
