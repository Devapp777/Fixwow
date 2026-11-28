import { useSyncExternalStore } from 'react';

/** Subscribes to a CSS media query. Returns false during SSR / first paint fallback. */
export function useMedia(query) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

export const FINE_POINTER = '(hover: hover) and (pointer: fine)';
export const REDUCED = '(prefers-reduced-motion: reduce)';
export const DESKTOP = '(min-width: 960px)';

/** True on a desktop-class pointer with motion allowed: gate for cursor, tilt, magnetic. */
export function useRichPointer() {
  const fine = useMedia(FINE_POINTER);
  const reduce = useMedia(REDUCED);
  return fine && !reduce;
}
