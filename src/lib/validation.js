/**
 * Indian mobile numbers: 10 digits starting 6–9, optionally prefixed by
 * +91, 91 or 0. Returns E.164 (+91XXXXXXXXXX) or null.
 */
export function normalizeIndianPhone(input) {
  let d = String(input || '').replace(/[^\d]/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? '+91' + d : null;
}

export function formatIndianPhone(e164) {
  const d = String(e164 || '').replace(/[^\d]/g, '').slice(-10);
  if (d.length !== 10) return e164 || '';
  return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
}

export function phoneError(input) {
  if (!String(input || '').trim()) return 'Enter your mobile number';
  return normalizeIndianPhone(input) ? null : 'Enter a valid 10-digit Indian mobile number (starts with 6–9)';
}

export function required(v, label) {
  return String(v || '').trim() ? null : `${label} is required`;
}
