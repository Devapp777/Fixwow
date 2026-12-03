import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import './errors.css';

function subscribe(cb) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}
const getOnline = () => navigator.onLine;
const getServer = () => true;

/** Thin strip shown while the browser reports no network. */
export default function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, getOnline, getServer);
  if (online) return null;
  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <WifiOff size={16} aria-hidden="true" />
      <span>You’re offline. Some pages may not load until you reconnect.</span>
    </div>
  );
}
