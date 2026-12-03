import { Link } from 'react-router-dom';
import { LogOut, CalendarClock, ArrowRight } from 'lucide-react';
import usePageMeta from '../components/ui/usePageMeta';
import EmptyState from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import PhoneOtpForm from '../components/auth/PhoneOtpForm';
import useData from '../lib/useData';
import { useSession, signOut } from '../lib/auth';
import { listMyBookings, statusLabel, isConnected, trackPath } from '../lib/api';
import { formatDate, priceLabel } from '../lib/format';
import { formatIndianPhone } from '../lib/validation';
import { useApp } from '../context/AppContext';
import SplitText from '../components/motion/SplitText';
import './pages.css';
import './track.css';

/** /account – a signed-in customer's bookings (phone OTP). */
export default function Account() {
  usePageMeta('My bookings', 'Sign in with your mobile number to see and track your FixWow bookings.', { noindex: true });
  const { session, loading } = useSession();

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">My bookings</li></ol>
          <SplitText as="h1" text="My bookings" />
          {session ? (
            <p className="lede">Signed in as <span className="mono">{formatIndianPhone(session.phone)}</span>.{' '}
              <button className="link-u link-u--static" onClick={() => signOut()}><LogOut size={14} aria-hidden="true" /> Sign out</button>
            </p>
          ) : (
            <p className="lede">Sign in with the mobile number you booked with to see every booking in one place.</p>
          )}
        </div>
      </header>
      <div className="container" style={{ paddingBottom: 'var(--section-y)' }}>
        {loading ? <Skeleton h={160} /> : session ? <MyBookings key={session.userId} /> : (
          <PhoneOtpForm title="Sign in to see your bookings" demoHint={isConnected ? null : 'Use the number you booked with in this browser.'} />
        )}
      </div>
    </>
  );
}

function MyBookings() {
  const { data, loading } = useData(listMyBookings, [], ['bookings', 'auth']);
  const { openBooking } = useApp();
  if (loading && !data) return <Skeleton h={160} />;
  if (!data?.length)
    return (
      <EmptyState icon={<CalendarClock size={32} />} title="No bookings yet" action={<button className="btn btn--primary" onClick={() => openBooking?.()}>Book a service</button>}>
        Bookings made with this mobile number will show up here.
      </EmptyState>
    );
  return (
    <ul role="list" className="acct-list">
      {data.map((b) => (
        <li key={b.id} className="acct-item">
          <div>
            <p className="mono acct-item__id">{b.id}</p>
            <p className="acct-item__svc"><strong>{b.service?.name}</strong></p>
            <p className="muted">{formatDate(`${b.slot.date}T12:00:00+05:30`, { weekday: 'short', year: undefined })}, {b.slot.window} · {priceLabel({ price: b.service?.price, priceUnit: b.service?.priceUnit })}</p>
          </div>
          <div className="acct-item__right">
            <span className={`tag ${b.status === 'cancelled' ? '' : 'tag--accent'}`}>{statusLabel(b.status)}</span>
            <Link className="btn btn--ghost btn--sm" to={trackPath(b)}>Track <ArrowRight size={14} /></Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
