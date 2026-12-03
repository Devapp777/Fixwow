import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Phone, MessageCircle, UserRound, Search, CircleAlert, MapPin, CalendarClock, Wrench, Share2, Lock } from 'lucide-react';
import usePageMeta from '../components/ui/usePageMeta';
import { Skeleton } from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import useData from '../lib/useData';
import { getBooking, cancelBooking, rescheduleBooking, watchBooking, trackUrl, BOOKING_FLOW, BOOKING_STATUSES, statusLabel, isConnected, paymentsEnabled } from '../lib/api';
import { nextSevenDays, TIME_WINDOWS } from '../lib/slots';
import { ONLINE_CHANGE_CUTOFF_HOURS, MAX_RESCHEDULES } from '../lib/tracking';
import { payForBooking } from '../lib/razorpay';
import { formatDateTime, formatDate, priceLabel } from '../lib/format';
import { formatIndianPhone } from '../lib/validation';
import { waLink } from '../lib/whatsapp';
import { companyInfo } from '../data/companyInfo';
import './pages.css';
import './track.css';
import SplitText from '../components/motion/SplitText';

function TrackSearch({ initial = '' }) {
  const [id, setId] = useState(initial);
  const navigate = useNavigate();
  return (
    <form className="trk-search" onSubmit={(e) => { e.preventDefault(); if (id.trim()) navigate(`/track/${id.trim().toUpperCase()}`); }}>
      <label className="sr-only" htmlFor="trk-id">Booking ID</label>
      <input id="trk-id" className="input mono" placeholder="FW-261126-001" value={id} onChange={(e) => setId(e.target.value)} autoCapitalize="characters" />
      <button className="btn btn--dark" type="submit"><Search size={16} /> Track</button>
    </form>
  );
}

function VerifyLast4({ onSubmit }) {
  const [v, setV] = useState('');
  return (
    <form className="trk-search" onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(v)) onSubmit(v); }}>
      <label className="sr-only" htmlFor="trk-last4">Last 4 digits of your mobile number</label>
      <input id="trk-last4" className="input mono" placeholder="Last 4 digits" inputMode="numeric" maxLength={4} value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} autoFocus />
      <button className="btn btn--dark" type="submit" disabled={v.length !== 4}>Show booking</button>
    </form>
  );
}

function RescheduleModal({ open, onClose, booking, proof }) {
  const [days] = useState(() => nextSevenDays());
  const [date, setDate] = useState(null);
  const [win, setWin] = useState(null);
  const [state, setState] = useState({ busy: false, err: '' });
  const day = days.find((d) => d.key === date);
  const submit = async () => {
    setState({ busy: true, err: '' });
    try {
      await rescheduleBooking(booking.id, { date, window: TIME_WINDOWS.find((w) => w.id === win).label, ...proof });
      setState({ busy: false, err: '' });
      onClose(true);
    } catch (e) {
      setState({ busy: false, err: e.message });
    }
  };
  return (
    <Modal open={open} onClose={() => onClose(false)} title="Reschedule booking" size="sm"
      footer={<><button className="btn btn--ghost" onClick={() => onClose(false)} data-autofocus>Keep current slot</button><button className="btn btn--dark" onClick={submit} disabled={!date || !win || state.busy}>{state.busy ? 'Saving…' : 'Move my slot'}</button></>}>
      <p className="muted">A coordinator re-confirms the new slot (and the technician) after you move it.</p>
      <div className="bk__days" role="radiogroup" aria-label="Pick a new day" style={{ marginTop: 12 }}>
        {days.map((d) => (
          <button key={d.key} type="button" role="radio" aria-checked={date === d.key} disabled={!d.hasAvailability} className={`bk__day ${date === d.key ? 'is-on' : ''}`} onClick={() => { setDate(d.key); setWin(null); }}>
            <span className="bk__day-w">{d.offset === 0 ? 'Today' : d.offset === 1 ? 'Tomorrow' : d.weekday}</span>
            <span className="bk__day-d num">{d.day}</span>
            <span className="bk__day-m">{d.month}</span>
          </button>
        ))}
      </div>
      {day && (
        <div className="bk__windows" role="radiogroup" aria-label="Pick a new time" style={{ marginTop: 12 }}>
          {day.windows.map((w) => (
            <button key={w.id} type="button" role="radio" aria-checked={win === w.id} disabled={!w.available} className={`bk__win ${win === w.id ? 'is-on' : ''}`} onClick={() => setWin(w.id)}>{w.label}</button>
          ))}
        </div>
      )}
      {state.err && <p className="notice notice--error" role="alert" style={{ marginTop: 12 }}><CircleAlert size={15} /> {state.err}</p>}
    </Modal>
  );
}

/** Slot start as epoch ms (IST), used to hide online changes inside the cutoff. */
function slotStartMs(slot) {
  const w = TIME_WINDOWS.find((x) => x.label === slot.window);
  return new Date(`${slot.date}T${String(w ? w.start : 7).padStart(2, '0')}:00:00+05:30`).getTime();
}

export default function Track() {
  const { bookingId } = useParams();
  usePageMeta(bookingId ? `Booking ${bookingId}` : 'Track your booking', 'Live status of your FixWow booking: confirmation, technician assignment, arrival and completion.', { noindex: true });
  // Connected mode: anonymous visitors prove ownership with the last 4 digits of
  // the booking phone (remembered automatically on the device that booked).
  // Share links carry a public token (?t=…) that opens the booking without digits.
  const [params] = useSearchParams();
  const token = params.get('t') || '';
  const [last4, setLast4] = useState('');
  const proof = { ...(token ? { token } : {}), ...(last4 ? { phoneLast4: last4 } : {}) };
  const { data: b, loading, error } = useData(() => (bookingId ? getBooking(bookingId, proof) : Promise.resolve(null)), [bookingId, last4, token], ['bookings', 'auth']);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [resched, setResched] = useState(false);
  const [shared, setShared] = useState('');
  const [nowMs] = useState(() => Date.now());
  const [cancelErr, setCancelErr] = useState('');
  const [payState, setPayState] = useState({ busy: false, msg: '', err: '' });

  // Live updates: realtime broadcast when connected; storage events in demo mode.
  useEffect(() => (bookingId ? watchBooking(bookingId) : undefined), [bookingId]);

  if (!bookingId) {
    return (
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">Track</li></ol>
          <SplitText as="h1" text="Track a booking" />
          <p className="lede">Enter the booking ID from your confirmation (it looks like FW-261126-001).</p>
          <div style={{ marginTop: 24 }}><TrackSearch /></div>
        </div>
      </header>
    );
  }

  if (loading) {
    return (
      <div className="container trk" aria-busy="true">
        <Skeleton w="30%" h={14} style={{ marginBottom: 16 }} />
        <Skeleton w="60%" h={48} style={{ marginBottom: 32 }} />
        <Skeleton h={280} />
      </div>
    );
  }

  if (error?.code === 'locked') {
    return (
      <div className="container trk">
        <EmptyState icon={<Lock size={32} />} title="Tracking paused for this booking" action={<a className="btn btn--whatsapp" href={waLink(`Hi FixWow, I need help tracking booking ${bookingId}.`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp us</a>}>
          {error.message} Use the tracking link from your confirmation to open it right away.
        </EmptyState>
      </div>
    );
  }

  if (!b && (isConnected || token)) {
    return (
      <div className="container trk">
        <EmptyState icon={<Search size={32} />} title={last4 ? `No booking ${bookingId} for that number` : token ? `That tracking link didn’t work` : `Verify booking ${bookingId}`} action={<VerifyLast4 onSubmit={setLast4} />}>
          {last4 || token ? 'Check the booking ID and the last 4 digits of the mobile number you booked with — or WhatsApp us and we’ll look it up.' : 'For your privacy, enter the last 4 digits of the mobile number used for this booking. Signed in? '}
          {!last4 && <Link className="link-u link-u--static" to="/account">See all your bookings</Link>}
        </EmptyState>
      </div>
    );
  }

  if (!b) {
    return (
      <div className="container trk">
        <EmptyState icon={<Search size={32} />} title={`We couldn’t find ${bookingId}`} action={<TrackSearch initial={bookingId} />}>
          Check the ID in your confirmation message. Bookings are stored in the browser they were made in on this prototype — or WhatsApp us and we’ll look it up.
        </EmptyState>
      </div>
    );
  }

  const cancelled = b.status === 'cancelled';
  const currentIdx = BOOKING_FLOW.indexOf(b.status);
  const reached = (s) => b.history.filter((h) => h.status === s).pop();
  const beforeCutoff = slotStartMs(b.slot) - ONLINE_CHANGE_CUTOFF_HOURS * 3600000 > nowMs;
  const canCancel = ['requested', 'confirmed', 'technician_assigned'].includes(b.status);
  const canReschedule = canCancel && beforeCutoff && (b.rescheduleCount || 0) < MAX_RESCHEDULES;
  const slotDate = formatDate(`${b.slot.date}T12:00:00+05:30`, { weekday: 'short', year: undefined });

  const doCancel = async () => {
    try {
      await cancelBooking(b.id, { by: 'customer', reason: 'Cancelled from tracking page', ...proof });
      setConfirmCancel(false);
    } catch (e) {
      setCancelErr(e.message);
    }
  };

  const share = async () => {
    const url = trackUrl(b);
    try {
      if (navigator.share) await navigator.share({ title: `FixWow booking ${b.id}`, url });
      else { await navigator.clipboard.writeText(url); setShared('Tracking link copied'); }
    } catch { /* dismissed or clipboard blocked */ }
  };

  const paid = b.payment?.status === 'paid';
  const canPay = paymentsEnabled && !paid && !cancelled && b.status !== 'completed' && !b.service.priceUnit;
  const pay = async () => {
    setPayState({ busy: true, msg: '', err: '' });
    try {
      const r = await payForBooking(b.id);
      setPayState({ busy: false, msg: r.paid ? 'Payment received — it will show as paid here in a moment.' : '', err: '' });
    } catch (e) {
      setPayState({ busy: false, msg: '', err: e.message });
    }
  };

  return (
    <div className="container trk">
      <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/track">Track</Link></li><li aria-current="page">{b.id}</li></ol>
      <div className="trk__head">
        <div>
          <p className="mono trk__id">{b.id}</p>
          <h1 className="trk__title">{b.service.name}</h1>
          <p className={`tag ${cancelled ? '' : b.status === 'completed' ? 'tag--success' : 'tag--accent'} trk__status`} aria-live="polite">{statusLabel(b.status)}</p>
        </div>
        <dl className="trk__facts">
          <div><dt><CalendarClock size={14} /> Slot</dt><dd>{slotDate}, {b.slot.window}</dd></div>
          <div><dt><MapPin size={14} /> Address</dt><dd>{b.address.zoneName || b.address.cityName}, {b.address.pincode}</dd></div>
          <div><dt><Wrench size={14} /> Price</dt><dd>{priceLabel({ price: b.service.price, priceUnit: b.service.priceUnit })} · {paid ? 'paid online' : b.payment?.status === 'pending' ? 'payment pending' : 'pay after service'}</dd></div>
        </dl>
      </div>

      <div className="trk__grid">
        <section aria-labelledby="tl-h">
          <h2 id="tl-h" className="trk__h">Progress</h2>
          <ol className="tl" role="list">
            {BOOKING_FLOW.map((s, i) => {
              const h = reached(s);
              const done = !cancelled && i <= currentIdx;
              const current = !cancelled && i === currentIdx;
              const meta = BOOKING_STATUSES.find((x) => x.id === s);
              return (
                <li key={s} className={`tl__item ${done ? 'is-done' : ''} ${current ? 'is-current' : ''}`}>
                  <span className="tl__dot" aria-hidden="true">
                    {done && !current ? <Check size={12} /> : null}
                    {current && <motion.span className="tl__pulse" initial={{ scale: 0.6, opacity: 0.8 }} animate={{ scale: 1.8, opacity: 0 }} transition={{ duration: 1.6, repeat: 2, ease: 'easeOut' }} />}
                  </span>
                  <div className="tl__body">
                    <p className="tl__label">{meta.label}{current && <span className="sr-only"> (current step)</span>}</p>
                    {h ? <p className="tl__time">{formatDateTime(h.at)}</p> : null}
                    {current && <p className="tl__hint">{meta.hint}</p>}
                  </div>
                </li>
              );
            })}
            {cancelled && (
              <li className="tl__item is-cancelled">
                <span className="tl__dot" aria-hidden="true" />
                <div className="tl__body">
                  <p className="tl__label">Cancelled</p>
                  <p className="tl__time">{formatDateTime(reached('cancelled')?.at)}{reached('cancelled')?.by === 'ops' ? ' · by FixWow' : ''}</p>
                </div>
              </li>
            )}
          </ol>
        </section>

        <aside className="trk__side">
          <div className="trk__card">
            <h2 className="trk__h">Your technician</h2>
            {b.technician ? (
              <div className="trk__tech">
                <span className="trk__avatar"><UserRound size={22} /></span>
                <div>
                  <p className="trk__tech-name">{b.technician.name}</p>
                  {b.technician.phone && <a className="link-u link-u--static" href={`tel:${b.technician.phone}`}>{formatIndianPhone(b.technician.phone)}</a>}
                </div>
              </div>
            ) : (
              <p className="muted">{cancelled ? 'No technician — this booking was cancelled.' : 'Technician will be assigned. You’ll see their name and number here, usually within an hour of confirmation.'}</p>
            )}
          </div>

          {(canPay || payState.msg || payState.err) && (
            <div className="trk__card">
              <h2 className="trk__h">Pay online (optional)</h2>
              <p className="muted">UPI, cards or netbanking via Razorpay. Or simply pay after the service.</p>
              {canPay && <button className="btn btn--primary btn--block" onClick={pay} disabled={payState.busy} style={{ marginTop: 12 }}>{payState.busy ? 'Opening…' : `Pay ${priceLabel({ price: b.service.price })} now`}</button>}
              {payState.msg && <p className="notice notice--success" role="status" style={{ marginTop: 12 }}><Check size={15} /> {payState.msg}</p>}
              {payState.err && <p className="notice notice--error" role="alert" style={{ marginTop: 12 }}><CircleAlert size={15} /> {payState.err}</p>}
            </div>
          )}

          <div className="trk__card">
            <h2 className="trk__h">Need to change something?</h2>
            <div className="trk__actions">
              <a className="btn btn--whatsapp" href={waLink(`Hi FixWow, about booking ${b.id}: `)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp us</a>
              <a className="btn btn--ghost" href={companyInfo.phoneHref}><Phone size={16} /> Call {companyInfo.phone}</a>
              {canReschedule && <button className="btn btn--ghost" onClick={() => setResched(true)}><CalendarClock size={16} /> Reschedule</button>}
              {canCancel && <button className="btn btn--ghost trk__cancel" onClick={() => setConfirmCancel(true)}>Cancel booking</button>}
            </div>
            <p className="field__hint">Free cancellation up to {companyInfo.policy.freeCancelHours} hours before your slot. {canCancel && !beforeCutoff ? 'Online changes have closed for this slot — call or WhatsApp us. ' : ''}<Link className="link-u link-u--static" to="/terms#cancel">Policy</Link></p>
          </div>

          {b.trackToken && (
            <div className="trk__card">
              <h2 className="trk__h">Share tracking</h2>
              <p className="muted">Anyone with this link can see the status, slot and technician — not your address or full number.</p>
              <button className="btn btn--ghost btn--block" onClick={share} style={{ marginTop: 12 }}><Share2 size={16} /> Share tracking link</button>
              {shared && <p className="field__hint" role="status">{shared}</p>}
            </div>
          )}
        </aside>
      </div>

      {resched && <RescheduleModal open={resched} booking={b} proof={proof} onClose={() => setResched(false)} />}
      <Modal open={confirmCancel} onClose={() => setConfirmCancel(false)} title="Cancel this booking?" size="sm" footer={<><button className="btn btn--ghost" onClick={() => setConfirmCancel(false)} data-autofocus>Keep booking</button><button className="btn btn--dark" onClick={doCancel}>Yes, cancel</button></>}>
        <p>{b.service.name} on {slotDate}, {b.slot.window}.</p>
        {cancelErr && <p className="notice notice--error" style={{ marginTop: 12 }}><CircleAlert size={15} /> {cancelErr}</p>}
      </Modal>
    </div>
  );
}
