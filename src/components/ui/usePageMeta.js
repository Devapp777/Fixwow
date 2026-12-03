import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { DEFAULT_DESC, canonicalFor, fullTitle } from '../../lib/seo';

function setMeta(selector, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement('meta');
    const [, k, v] = selector.match(/\[([\w:-]+)="([^"]+)"\]/);
    el.setAttribute(k, v);
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/**
 * Sets document.title, description, canonical and Open Graph / Twitter tags for
 * the current route. `noindex` marks private or per-user pages (ops, account, tracking).
 */
export default function usePageMeta(title, description = DEFAULT_DESC, { noindex = false } = {}) {
  const { pathname } = useLocation();
  useEffect(() => {
    const full = fullTitle(title);
    const url = canonicalFor(pathname);
    document.title = full;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', full);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[name="twitter:title"]', 'content', full);
    setMeta('meta[name="twitter:description"]', 'content', description);
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex, nofollow' : 'index, follow');
    setCanonical(url);
  }, [title, description, pathname, noindex]);
}
