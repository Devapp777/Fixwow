import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, MessageCircle, Mail, MapPin, Clock, ExternalLink, Check } from 'lucide-react';
import usePageMeta from '../components/ui/usePageMeta';
import { companyInfo } from '../data/companyInfo';
import { createLead } from '../lib/api';
import { normalizeIndianPhone } from '../lib/validation';
import { waLink } from '../lib/whatsapp';
import './pages.css';
import SplitText from '../components/motion/SplitText';

export default function Contact() {
  usePageMeta('Contact FixWow', `Call ${companyInfo.phone}, WhatsApp, or visit us at Chokkana Halli, Bengaluru 560064. Open ${companyInfo.operatingHours}.`);
  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const phone = normalizeIndianPhone(form.phone);
    if (form.name.trim().length < 2) return setErr('Please enter your name');
    if (!phone) return setErr('Enter a valid 10-digit Indian mobile number');
    setErr('');
    const lead = await createLead('callback', { name: form.name.trim(), phone, message: form.message.trim() });
    setSent(lead);
  };

  return (
    <>
      <header className="page-head">
        <div className="container page-head__grid">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">Contact</li></ol>
            <SplitText as="h1" text="Talk to a person, not a bot." />
          </div>
          <p className="lede">Call or WhatsApp for anything — bookings, quotes, a technician running late. We answer {companyInfo.hours[0].time}, every day.</p>
        </div>
      </header>

      <section className="section">
        <div className="container split split--rev">
          <div>
            <dl className="kv">
              <div><dt><Phone size={14} /> Phone</dt><dd><a className="link-u link-u--static" href={companyInfo.phoneHref}>{companyInfo.phone}</a><span className="muted">Landline {companyInfo.landline}</span></dd></div>
              <div><dt><MessageCircle size={14} /> WhatsApp</dt><dd><a className="link-u link-u--static" href={waLink('Hi FixWow!')} target="_blank" rel="noreferrer">{companyInfo.whatsapp}</a><span className="muted">Fastest for photos of the problem</span></dd></div>
              <div><dt><Mail size={14} /> Email</dt><dd><a className="link-u link-u--static" href={`mailto:${companyInfo.email}`}>{companyInfo.email}</a><span className="muted">Partners: <a className="link-u link-u--static" href={`mailto:${companyInfo.partnerEmail}`}>{companyInfo.partnerEmail}</a></span></dd></div>
              <div><dt><Clock size={14} /> Hours</dt><dd>{companyInfo.hours.map((h) => <span key={h.days}><strong>{h.days}</strong> · {h.time}</span>)}</dd></div>
              <div><dt><MapPin size={14} /> Head office & garage</dt><dd><span>{companyInfo.address.fullAddress}</span><a className="link-u link-u--static" href={companyInfo.mapUrl} target="_blank" rel="noreferrer">Open in Google Maps <ExternalLink size={13} /></a></dd></div>
            </dl>

            <form className="form-grid" style={{ marginTop: 40 }} onSubmit={submit} noValidate>
              <h2 style={{ fontSize: 'var(--fs-lg)' }}>Request a callback</h2>
              {sent ? (
                <p className="notice notice--success" role="status"><Check size={16} /> Thanks, {form.name.split(' ')[0]}. We’ll call you within 30 minutes during working hours. Reference <span className="mono">{sent.id}</span>.</p>
              ) : (
                <>
                  <div className="form-grid form-grid--2">
                    <div className="field"><label className="field__label" htmlFor="cb-name">Name</label><input id="cb-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" /></div>
                    <div className="field"><label className="field__label" htmlFor="cb-phone">Mobile</label><div className="input-group"><span className="input-group__prefix">+91</span><input id="cb-phone" className="input" type="tel" inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div></div>
                  </div>
                  <div className="field"><label className="field__label" htmlFor="cb-msg">What do you need? (optional)</label><textarea id="cb-msg" className="input" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
                  {err && <p className="field__error" role="alert">{err}</p>}
                  <div><button className="btn btn--dark" type="submit">Call me back</button></div>
                </>
              )}
            </form>
          </div>
          <div>
            <iframe className="mapframe" title="Map of FixWow head office, Chokkana Halli, Bengaluru" src={companyInfo.mapEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
            <p className="field__hint" style={{ marginTop: 8 }}>Walk-ins welcome at the garage. Call ahead for a pickup or flatbed tow.</p>
          </div>
        </div>
      </section>
    </>
  );
}
