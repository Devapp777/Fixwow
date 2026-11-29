import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Lock, LogOut, RefreshCw, Search, Phone, MessageCircle, CircleAlert, Database, X } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import Drawer from '../components/ui/Drawer';
import usePageMeta from '../components/ui/usePageMeta';
import useData from '../lib/useData';
import {
  listBookings, updateBookingStatus, assignTechnician, seedDemoBookings, BOOKING_STATUSES, statusLabel,
  listOrders, updateOrderStatus, ORDER_STATUSES, listWaitlist, listLeads, updateLeadStatus, LEAD_TYPES, LEAD_STATUSES,
  isConnected, watchOps, trackPath,
} from '../lib/api';
import { useSession, signOut } from '../lib/auth';
import PhoneOtpForm from '../components/auth/PhoneOtpForm';
import '../components/auth/auth.css';
import { ALL_CITIES, getCity } from '../data/cities';
import { formatDateTime, formatDate, inr, istDateKey } from '../lib/format';
import { formatIndianPhone, normalizeIndianPhone } from '../lib/validation';
import { toCSV, downloadCSV } from '../lib/csv';
import { waLink } from '../lib/whatsapp';
import './ops.css';

/**
 * Connected mode: phone OTP via Supabase Auth, and the account must have role
 * 'ops' (profiles.role or app_metadata.role). The database enforces this with
 * RLS; this gate only decides what to render.
 */
function OpsAuthGate({ children }) {
  const { session, loading } = useSession();
  if (loading) return <div className="container ops-gate"><p className="muted">Checking your session…</p></div>;
  if (!session)
    return (
      <div className="container ops-gate">
        <div className="ops-gate__card">
          <Lock size={28} aria-hidden="true" />
          <h1>FixWow Ops</h1>
          <p className="muted">Sign in with your team mobile number.</p>
          <PhoneOtpForm title="Team sign-in" />
        </div>
      </div>
    );
  if (session.role !== 'ops')
    return (
      <div className="container ops-gate">
        <div className="ops-gate__card">
          <Lock size={28} aria-hidden="true" />
          <h1>No ops access</h1>
          <p className="muted"><span className="mono">{formatIndianPhone(session.phone)}</span> is signed in but does not have the ops role. Ask an admin to set <span className="mono">profiles.role = 'ops'</span> for this number (see docs/BACKEND_SETUP.md).</p>
          <button className="btn btn--ghost btn--block" onClick={() => signOut()}><LogOut size={14} /> Sign out</button>
        </div>
      </div>
    );
  return children;
}

/**
 * DEMO-ONLY ACCESS GATE (used only when no backend is configured). This PIN is compiled into the client bundle and is NOT
 * security. Replace with real auth (e.g. Supabase Auth + row-level security)
 * before any real customer data is handled. Override with VITE_OPS_PIN.
 */
const OPS_DEMO_PIN = import.meta.env.VITE_OPS_PIN || '2468';
const SESSION_KEY = 'fixwow:ops-session';

function PinGate({ onUnlock }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  return (
    <div className="container ops-gate">
      <form
        className="ops-gate__card"
        onSubmit={(e) => {
          e.preventDefault();
          if (pin === OPS_DEMO_PIN) {
            sessionStorage.setItem(SESSION_KEY, '1');
            onUnlock();
          } else {
            setErr('Incorrect PIN');
            setPin('');
          }
        }}
      >
        <Lock size={28} aria-hidden="true" />
        <h1>FixWow Ops</h1>
        <p className="muted">Enter the team PIN to continue.</p>
        <label htmlFor="ops-pin" className="sr-only">PIN</label>
        <input id="ops-pin" className="input ops-gate__pin" type="password" inputMode="numeric" autoComplete="off" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value)} autoFocus aria-invalid={Boolean(err)} />
        {err && <p className="field__error" role="alert">{err}</p>}
        <button className="btn btn--dark btn--block" type="submit">Unlock</button>
        <p className="notice notice--warn"><CircleAlert size={15} /> Demo-only gate. The PIN is <span className="mono">{OPS_DEMO_PIN}</span> and lives in the client bundle — not real security.</p>
      </form>
    </div>
  );
}

const STATUS_NEXT = {
  requested: 'confirmed',
  confirmed: 'technician_assigned',
  technician_assigned: 'en_route',
  en_route: 'in_progress',
  in_progress: 'completed',
};

export default function Ops() {
  usePageMeta('Ops dashboard', 'FixWow operations dashboard (demo).');
  const [unlocked, setUnlocked] = useState(() => isConnected || sessionStorage.getItem(SESSION_KEY) === '1');
  const [tab, setTab] = useState('bookings');

  useEffect(() => {
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex';
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  if (!unlocked) return <PinGate onUnlock={() => setUnlocked(true)} />;

  const body = (
    <div className="ops">
      {!isConnected && <div className="demo-ribbon" role="note"><Database size={13} aria-hidden="true" /> Demo mode — no backend connected. Data lives in this browser only.</div>}
      {isConnected && <OpsLive />}
      <div className="ops__bar">
        <div className="container-wide ops__bar-inner">
          <h1 className="ops__title">Ops</h1>
          <Tabs label="Ops sections" value={tab} onChange={setTab} size="sm" items={[{ id: 'bookings', label: 'Bookings' }, { id: 'orders', label: 'Orders' }, { id: 'waitlist', label: 'Waitlist' }, { id: 'leads', label: 'Leads' }]} />
          {isConnected ? <span className="tag ops__demo">Live · Supabase</span> : <span className="tag tag--demo ops__demo">Demo · data in this browser only</span>}
          {isConnected
            ? <button className="btn btn--ghost btn--sm" onClick={() => signOut()}><LogOut size={14} /> Sign out</button>
            : <button className="btn btn--ghost btn--sm" onClick={() => { sessionStorage.removeItem(SESSION_KEY); setUnlocked(false); }}><LogOut size={14} /> Lock</button>}
        </div>
      </div>
      <div className="container-wide ops__body">
        {tab === 'bookings' && <BookingsTab />}
        {tab === 'orders' && <OrdersTab />}
        {tab === 'waitlist' && <WaitlistTab />}
        {tab === 'leads' && <LeadsTab />}
      </div>
    </div>
  );
  return isConnected ? <OpsAuthGate>{body}</OpsAuthGate> : body;
}

/** Realtime: refresh the dashboard when bookings/orders/leads change (connected mode). */
function OpsLive() {
  useEffect(() => watchOps(), []);
  return null;
}

/* ---------------------------------------------------------------- */
function BookingsTab() {
  const [f, setF] = useState({ q: '', status: 'all', date: '', citySlug: 'all', zoneId: 'all' });
  const { data, loading, reload } = useData(() => listBookings({}), [], ['bookings']);
  const [openId, setOpenId] = useState(null);
  const searchRef = useRef(null);
  const tableRef = useRef(null);

  const all = useMemo(() => data || [], [data]);
  const rows = useMemo(() => {
    const q = f.q.toLowerCase().trim();
    return all.filter((b) => {
      if (f.status !== 'all' && b.status !== f.status) return false;
      if (f.date && b.slot?.date !== f.date) return false;
      if (f.citySlug !== 'all' && b.address?.citySlug !== f.citySlug) return false;
      if (f.zoneId !== 'all' && (b.address?.zoneId || 'unmapped') !== f.zoneId) return false;
      if (q && ![b.id, b.customer?.name, b.customer?.phone, b.service?.name, b.address?.line, b.address?.pincode].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, f]);
  const counts = useMemo(() => Object.fromEntries(BOOKING_STATUSES.map((s) => [s.id, all.filter((b) => b.status === s.id).length])), [all]);
  const zones = f.citySlug !== 'all' ? getCity(f.citySlug)?.zones || [] : [];
  const open = all.find((b) => b.id === openId);

  // Keyboard: "/" focuses search, j/k move between rows, Enter opens.
  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(tag);
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (!typing && (e.key === 'j' || e.key === 'k') && !openId) {
        const trs = [...(tableRef.current?.querySelectorAll('tbody tr') || [])];
        if (!trs.length) return;
        const i = trs.indexOf(document.activeElement);
        const next = e.key === 'j' ? Math.min(trs.length - 1, i + 1) : Math.max(0, i - 1);
        trs[next].focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openId]);

  const exportCsv = () => {
    const csv = toCSV(rows, [
      { label: 'Booking ID', key: 'id' },
      { label: 'Created', get: (b) => b.createdAt },
      { label: 'Status', get: (b) => statusLabel(b.status) },
      { label: 'Customer', get: (b) => b.customer.name },
      { label: 'Phone', get: (b) => b.customer.phone },
      { label: 'Service', get: (b) => b.service.name },
      { label: 'Price', get: (b) => b.service.price + (b.service.priceUnit ? ` ${b.service.priceUnit}` : '') },
      { label: 'Slot date', get: (b) => b.slot.date },
      { label: 'Slot window', get: (b) => b.slot.window },
      { label: 'City', get: (b) => b.address.cityName },
      { label: 'Zone', get: (b) => b.address.zoneName || 'Unmapped – confirm coverage' },
      { label: 'Pincode', get: (b) => b.address.pincode },
      { label: 'Address', get: (b) => [b.address.line, b.address.landmark].filter(Boolean).join(', ') },
      { label: 'Technician', get: (b) => b.technician?.name || '' },
      { label: 'Technician phone', get: (b) => b.technician?.phone || '' },
      { label: 'Notes', get: (b) => b.notes },
      { label: 'Payment', get: (b) => (b.payment ? `${b.payment.method} / ${b.payment.status}` : 'pay_after_service / unpaid') },
      { label: 'Consent at', get: (b) => b.consent?.at || '' },
    ]);
    downloadCSV(`fixwow-bookings-${istDateKey()}.csv`, csv);
  };

  const clear = () => setF({ q: '', status: 'all', date: '', citySlug: 'all', zoneId: 'all' });
  const filtered = f.q || f.status !== 'all' || f.date || f.citySlug !== 'all';

  return (
    <>
      <div className="ops-kpis" role="group" aria-label="Filter by status">
        <button className={`ops-kpi ${f.status === 'all' ? 'is-on' : ''}`} onClick={() => setF({ ...f, status: 'all' })}><span className="num">{all.length}</span><span>All</span></button>
        {BOOKING_STATUSES.map((s) => (
          <button key={s.id} className={`ops-kpi ops-kpi--${s.id} ${f.status === s.id ? 'is-on' : ''}`} onClick={() => setF({ ...f, status: s.id })}><span className="num">{counts[s.id]}</span><span>{s.label}</span></button>
        ))}
      </div>

      <div className="ops-tools">
        <div className="fbar__search ops-search">
          <Search size={16} />
          <input ref={searchRef} className="input" placeholder="Search ID, name, phone, pincode  ( / )" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search bookings" />
        </div>
        <label className="ops-field"><span>Slot date</span><input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
        <button className="btn btn--ghost btn--sm" onClick={() => setF({ ...f, date: istDateKey() })}>Today</button>
        <label className="ops-field"><span>City</span>
          <select className="input" value={f.citySlug} onChange={(e) => setF({ ...f, citySlug: e.target.value, zoneId: 'all' })}>
            <option value="all">All cities</option>
            {ALL_CITIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}{c.status !== 'live' ? ' (soon)' : ''}</option>)}
          </select>
        </label>
        <label className="ops-field"><span>Area</span>
          <select className="input" value={f.zoneId} onChange={(e) => setF({ ...f, zoneId: e.target.value })} disabled={!zones.length}>
            <option value="all">All areas</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
            {zones.length > 0 && <option value="unmapped">Unmapped pincodes</option>}
          </select>
        </label>
        {filtered && <button className="btn btn--ghost btn--sm" onClick={clear}><X size={14} /> Clear</button>}
        <div className="ops-tools__right">
          <button className="btn btn--ghost btn--sm" onClick={() => reload()} aria-label="Refresh"><RefreshCw size={14} /></button>
          {!isConnected && <button className="btn btn--ghost btn--sm" onClick={async () => { await seedDemoBookings(); }}><Database size={14} /> Add demo bookings</button>}
          <button className="btn btn--dark btn--sm" onClick={exportCsv} disabled={!rows.length}><Download size={14} /> Export CSV ({rows.length})</button>
        </div>
      </div>

      <div className="ops-tablewrap">
        <table className="ops-table" ref={tableRef}>
          <thead>
            <tr>
              <th>ID</th><th>Customer</th><th>Service</th><th>Area</th><th>Slot</th><th>Status</th><th>Technician</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data ? (
              <tr><td colSpan={7} className="ops-empty">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="ops-empty">{all.length ? 'No bookings match these filters.' : 'No bookings yet. Make one from the site, or add demo bookings.'}</td></tr>
            ) : (
              rows.map((b) => (
                <tr key={b.id} tabIndex={0} onClick={() => setOpenId(b.id)} onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && setOpenId(b.id)} aria-label={`Booking ${b.id}, ${b.customer.name}, ${statusLabel(b.status)}`}>
                  <td className="mono">{b.id}<div className="ops-sub">{formatDateTime(b.createdAt)}</div></td>
                  <td>{b.customer.name}<div className="ops-sub">{formatIndianPhone(b.customer.phone)}</div></td>
                  <td className="ops-svc">{b.service.name}<div className="ops-sub">{inr(b.service.price)}{b.service.priceUnit ? ` ${b.service.priceUnit}` : ''}</div></td>
                  <td>{b.address.zoneName || <span className="ops-flag">Confirm coverage</span>}<div className="ops-sub">{b.address.cityName} · {b.address.pincode}</div></td>
                  <td>{formatDate(`${b.slot.date}T12:00:00+05:30`, { year: undefined })}<div className="ops-sub">{b.slot.window}</div></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select className={`ops-status ops-status--${b.status}`} value={b.status} onChange={(e) => updateBookingStatus(b.id, e.target.value)} aria-label={`Status for ${b.id}`}>
                      {BOOKING_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </td>
                  <td>{b.technician ? <>{b.technician.name}<div className="ops-sub">{b.technician.phone ? formatIndianPhone(b.technician.phone) : ''}</div></> : <span className="ops-sub">Unassigned</span>}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="ops-help">Keys: <kbd>/</kbd> search · <kbd>j</kbd>/<kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>Esc</kbd> close</p>

      <Drawer open={Boolean(open)} onClose={() => setOpenId(null)} title={open?.id || ''} width={520}>
        {open && <BookingDetail b={open} />}
      </Drawer>
    </>
  );
}

function BookingDetail({ b }) {
  const [tech, setTech] = useState({ name: b.technician?.name || '', phone: b.technician?.phone?.replace('+91', '') || '' });
  const [msg, setMsg] = useState('');
  const next = STATUS_NEXT[b.status];

  const saveTech = async (e) => {
    e.preventDefault();
    const phone = tech.phone ? normalizeIndianPhone(tech.phone) : '';
    if (tech.phone && !phone) return setMsg('Technician phone is not a valid Indian mobile');
    try {
      await assignTechnician(b.id, { name: tech.name, phone });
      setMsg('Technician saved');
    } catch (e2) {
      setMsg(e2.message);
    }
  };

  const customerWa = waLink(`Hi ${b.customer.name.split(' ')[0]}, this is FixWow about booking ${b.id}.`).replace(/wa\.me\/\d+/, `wa.me/${b.customer.phone.replace('+', '')}`);

  return (
    <div className="ops-detail">
      <p className={`ops-status ops-status--${b.status} ops-status--pill`}>{statusLabel(b.status)}</p>
      <h3 className="ops-detail__svc">{b.service.name}</h3>

      <div className="ops-detail__actions">
        {next && <button className="btn btn--primary btn--sm" onClick={() => updateBookingStatus(b.id, next)} data-autofocus>Mark {statusLabel(next).toLowerCase()}</button>}
        {!['completed', 'cancelled'].includes(b.status) && <button className="btn btn--ghost btn--sm" onClick={() => updateBookingStatus(b.id, 'cancelled', { note: 'Cancelled by ops' })}>Cancel</button>}
        <Link className="btn btn--ghost btn--sm" to={trackPath(b)} target="_blank">Customer view</Link>
      </div>

      <dl className="ops-dl">
        <div><dt>Customer</dt><dd>{b.customer.name}<br /><a href={`tel:${b.customer.phone}`} className="link-u link-u--static"><Phone size={12} /> {formatIndianPhone(b.customer.phone)}</a> · <a href={customerWa} target="_blank" rel="noreferrer" className="link-u link-u--static"><MessageCircle size={12} /> WhatsApp</a></dd></div>
        <div><dt>Address</dt><dd>{b.address.line}{b.address.landmark ? `, ${b.address.landmark}` : ''}<br />{b.address.zoneName ? `${b.address.zoneName}, ` : ''}{b.address.cityName} {b.address.pincode}{b.address.needsCoverageCheck && <><br /><span className="ops-flag">Pincode not mapped to a zone — confirm coverage</span></>}</dd></div>
        <div><dt>Payment</dt><dd>{b.payment?.method === 'online' ? 'Online (Razorpay)' : 'Pay after service'} · {b.payment?.status || 'unpaid'}{b.payment?.amountPaid ? ` · ${inr(b.payment.amountPaid)}` : ''}</dd></div>
        <div><dt>Consent</dt><dd>{b.consent?.at ? `Given ${formatDateTime(b.consent.at)}` : '—'}</dd></div>
        <div><dt>Slot</dt><dd>{formatDate(`${b.slot.date}T12:00:00+05:30`, { weekday: 'short' })}, {b.slot.window}</dd></div>
        <div><dt>Price</dt><dd>{inr(b.service.price)}{b.service.priceUnit ? ` ${b.service.priceUnit} (quote on site)` : ' · pay after service'}</dd></div>
        {b.notes && <div><dt>Notes</dt><dd>{b.notes}</dd></div>}
        <div><dt>Source</dt><dd>{b.source} · {b.lang === 'kn' ? 'Kannada' : 'English'}</dd></div>
      </dl>

      <form className="ops-tech" onSubmit={saveTech}>
        <h4>Assign technician</h4>
        <div className="form-grid form-grid--2">
          <input className="input" placeholder="Name" value={tech.name} onChange={(e) => setTech({ ...tech, name: e.target.value })} aria-label="Technician name" />
          <div className="input-group"><span className="input-group__prefix">+91</span><input className="input" placeholder="Mobile" inputMode="numeric" value={tech.phone} onChange={(e) => setTech({ ...tech, phone: e.target.value })} aria-label="Technician phone" /></div>
        </div>
        <button className="btn btn--dark btn--sm" type="submit">{b.technician ? 'Update' : 'Assign'}</button>
        {msg && <p className="field__hint" role="status">{msg}</p>}
      </form>

      <h4 className="ops-detail__h">History</h4>
      <ol className="ops-log" role="list">
        {[...b.history].reverse().map((h, i) => (
          <li key={i}><strong>{statusLabel(h.status)}</strong> · {formatDateTime(h.at)} · {h.by}{h.note ? ` — ${h.note}` : ''}</li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- */
function OrdersTab() {
  const { data, loading } = useData(listOrders, [], ['orders']);
  const [city, setCity] = useState('all');
  const rows = (data || []).filter((o) => city === 'all' || o.address?.citySlug === city);
  const exportCsv = () =>
    downloadCSV(`fixwow-orders-${istDateKey()}.csv`, toCSV(rows, [
      { label: 'Order ID', key: 'id' }, { label: 'Created', key: 'createdAt' }, { label: 'Status', key: 'status' },
      { label: 'Customer', get: (o) => o.customer.name }, { label: 'Phone', get: (o) => o.customer.phone },
      { label: 'Items', get: (o) => o.items.map((i) => `${i.quantity}× ${i.name}`).join('; ') },
      { label: 'Total', get: (o) => o.totals.total }, { label: 'City', get: (o) => o.address.cityName }, { label: 'Pincode', get: (o) => o.address.pincode }, { label: 'Address', get: (o) => o.address.line },
    ]));
  return (
    <>
      <div className="ops-tools">
        <CityFilter value={city} onChange={setCity} />
        <div className="ops-tools__right"><button className="btn btn--dark btn--sm" onClick={exportCsv} disabled={!rows.length}><Download size={14} /> Export CSV ({rows.length})</button></div>
      </div>
      <div className="ops-tablewrap">
        <table className="ops-table">
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Deliver to</th><th>Status</th></tr></thead>
          <tbody>
            {loading && !data ? <tr><td colSpan={6} className="ops-empty">Loading…</td></tr> : rows.length === 0 ? <tr><td colSpan={6} className="ops-empty">No marketplace orders yet.</td></tr> : rows.map((o) => (
              <tr key={o.id}>
                <td className="mono">{o.id}<div className="ops-sub">{formatDateTime(o.createdAt)}</div></td>
                <td>{o.customer.name}<div className="ops-sub">{formatIndianPhone(o.customer.phone)}</div></td>
                <td className="ops-svc">{o.items.map((i) => <div key={i.id}>{i.quantity}× {i.name}</div>)}</td>
                <td className="num">{inr(o.totals.total)}</td>
                <td>{o.address.zoneName || o.address.cityName}<div className="ops-sub">{o.address.pincode}</div></td>
                <td>
                  <select className="ops-status" value={o.status} onChange={(e) => updateOrderStatus(o.id, e.target.value)} aria-label={`Status for ${o.id}`}>
                    {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function CityFilter({ value, onChange, extra = [] }) {
  return (
    <label className="ops-field"><span>City</span>
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">All cities</option>
        {ALL_CITIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        {extra.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
      </select>
    </label>
  );
}

/* ---------------------------------------------------------------- */
function WaitlistTab() {
  const { data } = useData(listWaitlist, [], ['waitlist']);
  const [city, setCity] = useState('all');
  const all = data || [];
  const rows = all.filter((w) => city === 'all' || w.citySlug === city);
  const byCity = all.reduce((acc, w) => ({ ...acc, [w.cityName]: (acc[w.cityName] || 0) + 1 }), {});
  const exportCsv = () => downloadCSV(`fixwow-waitlist-${istDateKey()}.csv`, toCSV(rows, [{ label: 'ID', key: 'id' }, { label: 'Joined', key: 'createdAt' }, { label: 'Phone', key: 'phone' }, { label: 'Pincode', key: 'pincode' }, { label: 'City', key: 'cityName' }, { label: 'State', key: 'state' }, { label: 'Service', key: 'serviceId' }]));
  return (
    <>
      <div className="ops-kpis">
        {Object.entries(byCity).sort((a, b) => b[1] - a[1]).map(([c, n]) => <div key={c} className="ops-kpi"><span className="num">{n}</span><span>{c}</span></div>)}
        {!all.length && <p className="muted">Nobody on a waitlist yet. Entries appear when a customer enters a pincode in a launching-soon city or outside Karnataka.</p>}
      </div>
      <div className="ops-tools">
        <CityFilter value={city} onChange={setCity} extra={[{ value: 'other', label: 'Other / outside Karnataka' }]} />
        <div className="ops-tools__right"><button className="btn btn--dark btn--sm" onClick={exportCsv} disabled={!rows.length}><Download size={14} /> Export CSV ({rows.length})</button></div>
      </div>
      <div className="ops-tablewrap">
        <table className="ops-table">
          <thead><tr><th>ID</th><th>Joined</th><th>Phone</th><th>Pincode</th><th>City</th><th>State</th><th>Interested in</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7} className="ops-empty">No entries.</td></tr> : rows.map((w) => (
              <tr key={w.id}><td className="mono">{w.id}</td><td>{formatDateTime(w.createdAt)}</td><td>{formatIndianPhone(w.phone)}</td><td>{w.pincode || '—'}</td><td>{w.cityName}</td><td>{w.state}</td><td>{w.serviceId || '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- */
function LeadsTab() {
  const { data } = useData(listLeads, [], ['leads']);
  const [type, setType] = useState('all');
  const rows = (data || []).filter((l) => type === 'all' || l.type === type);
  const detail = (l) => Object.entries(l).filter(([k]) => !['id', 'type', 'createdAt', 'status', 'name', 'phone'].includes(k)).map(([k, v]) => `${k}: ${v}`).join(' · ');
  const exportCsv = () => downloadCSV(`fixwow-leads-${istDateKey()}.csv`, toCSV(rows, [{ label: 'ID', key: 'id' }, { label: 'Type', get: (l) => LEAD_TYPES[l.type] }, { label: 'Created', key: 'createdAt' }, { label: 'Status', key: 'status' }, { label: 'Name', key: 'name' }, { label: 'Phone', key: 'phone' }, { label: 'Details', get: detail }]));
  return (
    <>
      <div className="ops-tools">
        <label className="ops-field"><span>Type</span>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {Object.entries(LEAD_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <div className="ops-tools__right"><button className="btn btn--dark btn--sm" onClick={exportCsv} disabled={!rows.length}><Download size={14} /> Export CSV ({rows.length})</button></div>
      </div>
      <div className="ops-tablewrap">
        <table className="ops-table">
          <thead><tr><th>ID</th><th>Type</th><th>Contact</th><th>Details</th><th>Status</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={5} className="ops-empty">No leads yet. Test drives, sell requests, partner applications and callbacks land here.</td></tr> : rows.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.id}<div className="ops-sub">{formatDateTime(l.createdAt)}</div></td>
                <td>{LEAD_TYPES[l.type]}</td>
                <td>{l.name || '—'}<div className="ops-sub">{l.phone ? formatIndianPhone(l.phone) : ''}</div></td>
                <td className="ops-svc ops-sub">{detail(l)}</td>
                <td>
                  <select className="ops-status" value={l.status} onChange={(e) => updateLeadStatus(l.id, e.target.value)} aria-label={`Status for ${l.id}`}>
                    {LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
