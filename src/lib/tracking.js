/**
 * Booking tracking helpers shared by both adapters and the UI.
 *
 * A booking can be opened by: its owner (signed in) or ops; the public share
 * link /track/:code?t=:token; or the booking code + last 4 digits of the
 * booking phone. The digit check is rate limited (see
 * supabase/migrations/20261129000400_tracking_security.sql) and mirrored in
 * the demo adapter with the same numbers.
 */
import { read, write } from './storage';

export const TRACK_LIMITS = { perBooking: 5, perClient: 20, windowMinutes: 15 };
/** Customers can reschedule/cancel online until this many hours before the slot. */
export const ONLINE_CHANGE_CUTOFF_HOURS = 2;
export const MAX_RESCHEDULES = 3;

/** Random per-browser id, sent as a rate-limit hint when the server can't see an IP. */
export function deviceHint() {
  let h = read('deviceHint', null);
  if (!h) {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    h = Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
    write('deviceHint', h);
  }
  return h;
}

/** Random 10-char base32 (a–z, 2–7) public tracking token. */
export function newTrackToken() {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  const a = new Uint8Array(10);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => alphabet[x % 32]).join('');
}

/** Path (router-relative) and absolute share URL for a booking. */
export const trackPath = (b) => (b?.trackToken ? `/track/${b.id}?t=${b.trackToken}` : `/track/${b?.id || ''}`);
export function trackUrl(b) {
  const base = typeof window !== 'undefined' ? window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, '') : '';
  return base + trackPath(b);
}

/** Error thrown when tracking is locked after too many wrong attempts. */
export function lockedError(r) {
  const e = new Error(r?.message || 'Too many attempts. Please try again later, or WhatsApp us.');
  e.code = 'locked';
  e.retryAfterSeconds = r?.retryAfterSeconds || 0;
  return e;
}
