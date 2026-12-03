import { companyInfo } from '../../data/companyInfo';
import { waLink } from '../../lib/whatsapp';
import './errors.css';

const HOME = import.meta.env.BASE_URL;

/** A failed dynamic import (new deploy or flaky network): only a full reload fixes it. */
function isChunkError(error) {
  const msg = String(error?.message || error || '');
  return /dynamically imported module|Importing a module script failed|Failed to fetch|ChunkLoadError|Loading chunk/i.test(msg);
}

/**
 * On-brand "something broke" screen. Deliberately free of router/context hooks so it
 * still renders when the error came from the router or a provider.
 */
export default function ErrorFallback({ error, onRetry, compact = false }) {
  const chunk = isChunkError(error);
  const retry = () => {
    if (chunk || !onRetry) window.location.reload();
    else onRetry();
  };
  return (
    <section className={`err-screen${compact ? ' err-screen--compact' : ''}`} role="alert" aria-labelledby="err-title">
      <div className="err-card">
        <p className="err-eyebrow">FixWow</p>
        <h1 id="err-title" className="err-title">
          {chunk ? 'We couldn’t load this page.' : 'Something went wrong on our side.'}
        </h1>
        <p className="err-body">
          {chunk
            ? 'Your connection may have dropped, or we just shipped an update. Retry to load the latest version.'
            : 'This page hit an unexpected error. Your saved bookings are safe. Try again, or head back to the home page.'}
        </p>
        <div className="err-actions">
          <button type="button" className="btn btn--primary" onClick={retry}>Retry</button>
          <a className="btn btn--ghost err-ghost" href={HOME}>Go home</a>
        </div>
        <p className="err-help">
          Need help right now? <a href={waLink('Hi FixWow, the website showed an error. I need help with a booking.')} target="_blank" rel="noopener noreferrer">WhatsApp us</a>{' '}
          or call <a href={companyInfo.phoneHref}>{companyInfo.phone}</a>.
        </p>
        {import.meta.env.DEV && error && <pre className="err-dev">{String(error?.stack || error)}</pre>}
      </div>
    </section>
  );
}
