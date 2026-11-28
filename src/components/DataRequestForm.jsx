import { useState } from 'react';
import { Check, CircleAlert } from 'lucide-react';
import { createLead } from '../lib/api';
import { normalizeIndianPhone, phoneError } from '../lib/validation';

/** DPDP data-principal requests (erasure, access, correction, withdraw consent) → leads (type data_deletion) in /ops. */
export default function DataRequestForm() {
  const [form, setForm] = useState({ name: '', phone: '', request: 'erase', message: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const pe = phoneError(form.phone);
    if (pe) return setErr(pe);
    setErr('');
    setBusy(true);
    try {
      const lead = await createLead('data_deletion', {
        name: form.name.trim(),
        phone: normalizeIndianPhone(form.phone),
        request: form.request,
        message: form.message.trim(),
        consentAt: new Date().toISOString(),
      });
      setDone(lead);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <p className="notice notice--success" role="status">
        <Check size={16} /> Request <span className="mono">{done.id}</span> received. We will verify it with a call or WhatsApp to your number and respond within 30 days.
      </p>
    );

  return (
    <form className="dr-form" onSubmit={submit} noValidate style={{ display: 'grid', gap: 12, maxWidth: 520, marginTop: 16 }}>
      <div className="field">
        <label className="field__label" htmlFor="dr-request">Request</label>
        <select id="dr-request" className="input" value={form.request} onChange={set('request')}>
          <option value="erase">Delete my data</option>
          <option value="access">Send me a summary of my data</option>
          <option value="correct">Correct my data</option>
          <option value="withdraw">Withdraw consent</option>
        </select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="dr-name">Name</label>
        <input id="dr-name" className="input" value={form.name} onChange={set('name')} autoComplete="name" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="dr-phone">Mobile number you used with FixWow</label>
        <div className="input-group"><span className="input-group__prefix">+91</span><input id="dr-phone" className="input" type="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} autoComplete="tel-national" /></div>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="dr-msg">Details (optional)</label>
        <textarea id="dr-msg" className="input" rows={3} value={form.message} onChange={set('message')} placeholder="Booking IDs, what to correct, etc." />
      </div>
      {err && <p className="notice notice--error" role="alert"><CircleAlert size={15} /> {err}</p>}
      <button className="btn btn--dark" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Submit request'}</button>
    </form>
  );
}
