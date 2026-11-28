// Thin localStorage wrapper with a namespaced key space and change events.
// Everything persisted by the prototype lives under `fixwow:v2:*`.
const NS = 'fixwow:v2:';
const EVT = 'fixwow:store';

const mem = new Map(); // fallback when localStorage is unavailable (private mode, SSR)

function ls() {
  try {
    const k = '__fw_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}
const store = typeof window !== 'undefined' ? ls() : null;

export function read(key, fallback) {
  try {
    const raw = store ? store.getItem(NS + key) : mem.get(NS + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  const raw = JSON.stringify(value);
  if (store) store.setItem(NS + key, raw);
  else mem.set(NS + key, raw);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVT, { detail: { key } }));
}

/** Announce a change without writing (the Supabase adapter uses this after mutations / realtime events). */
export function notify(key) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVT, { detail: { key } }));
}

/** Subscribe to changes made in this tab or in other tabs. Returns an unsubscribe fn. */
export function subscribe(cb) {
  if (typeof window === 'undefined') return () => {};
  const local = (e) => cb(e.detail?.key);
  const cross = (e) => {
    if (e.key && e.key.startsWith(NS)) cb(e.key.slice(NS.length));
  };
  window.addEventListener(EVT, local);
  window.addEventListener('storage', cross);
  return () => {
    window.removeEventListener(EVT, local);
    window.removeEventListener('storage', cross);
  };
}
