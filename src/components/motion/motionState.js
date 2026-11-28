/** Shared, non-component motion state: the Lenis instance and the once-per-session intro flag. */

let lenis = null;
export const getLenis = () => lenis;
export const setLenis = (l) => {
  lenis = l;
};

/** Instant jump that keeps Lenis' internal target in sync with the native position. */
export function jumpTo(y) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
  else window.scrollTo(0, y);
}

const INTRO_KEY = 'fw-intro-seen';
let introDecided = null;

/** Whether the intro plays on this page load. Decided once, then cached for the session load. */
export function shouldShowIntro() {
  if (introDecided !== null) return introDecided;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) introDecided = false;
    else if (sessionStorage.getItem(INTRO_KEY)) introDecided = false;
    else {
      sessionStorage.setItem(INTRO_KEY, '1');
      introDecided = true;
    }
  } catch {
    introDecided = false;
  }
  return introDecided;
}

/** Seconds to hold first-load entrance animations so they play as the intro lifts. */
export function introDelay() {
  return typeof window !== 'undefined' && shouldShowIntro() ? 1.15 : 0;
}
