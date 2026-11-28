import { useEffect } from 'react';

const SITE = 'FixWow';
const DEFAULT_DESC = 'Doorstep repairs and home services across Karnataka — bikes, cars, appliances, wiring, plumbing, painting and cleaning, plus certified refurbished cars, bikes and electronics. Live in Bengaluru.';

function setMeta(selector, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    const [, k, v] = selector.match(/\[(\w+)="([^"]+)"\]/);
    el.setAttribute(k, v);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Sets document.title + description/OG tags for the current route. */
export default function usePageMeta(title, description = DEFAULT_DESC) {
  useEffect(() => {
    const full = title ? `${title} · ${SITE}` : `${SITE} — Doorstep repairs & home services in Karnataka`;
    document.title = full;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', full);
    setMeta('meta[property="og:description"]', 'content', description);
  }, [title, description]);
}
