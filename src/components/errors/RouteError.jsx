import { useRouteError } from 'react-router-dom';
import ErrorFallback from './ErrorFallback';

/** React Router errorElement: errors thrown while rendering the route tree land here. */
export default function RouteError() {
  const error = useRouteError();
  if (import.meta.env.DEV) console.error('[FixWow] route error', error);
  return <ErrorFallback error={error} onRetry={() => window.location.reload()} />;
}
