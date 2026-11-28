import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, CircleAlert } from 'lucide-react';
import Modal, { ModalHeader } from '../ui/Modal';
import CheckDraw from '../ui/CheckDraw';
import { createLead } from '../../lib/api';
import { normalizeIndianPhone, phoneError } from '../../lib/validation';
import { read } from '../../lib/storage';

/**
 * Generic lead form (test drive, sell request, partner application, loan enquiry).
 * fields: [{ name, label, type: 'text'|'tel'|'number'|'select'|'date'|'textarea', options?, required?, placeholder?, half? }]
 * Every submission is stored via api.createLead and shows up in /ops → Leads.
 */
export default function LeadModal(props) {
  const id = useId();
  return (
    <Modal open={props.open} onClose={props.onClose} size="md" bare labelledBy={`${id}-t`}>
      <LeadForm {...props} titleId={`${id}-t`} />
    </Modal>
  );
}

function initialValues(fields) {
  const saved = read('customer', {});
  const init = {};
  for (const f of fields) {
    init[f.name] = f.default ?? (f.name === 'name' ? saved.name || '' : f.name === 'phone' ? (saved.phone || '').replace('+91', '') : f.type === 'select' ? f.options[0] : '');
  }
  return init;
}

/** Mounted fresh on every open, so the form starts clean (prefilled from the last booking). */
function LeadForm({ onClose, type, title, eyebrow, intro, fields, context = {}, submitLabel = 'Submit', successTitle, successText, titleId }) {
  const [values, setValues] = useState(() => initialValues(fields));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');

  const errorFor = (f) => {
    const v = values[f.name];
    if (f.type === 'tel') return phoneError(v);
    if (f.required && !String(v ?? '').trim()) return `${f.label} is required`;
    return null;
  };
  const invalid = fields.some((f) => errorFor(f));

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (invalid) return;
    setBusy(true);
    try {
      const data = { ...values };
      for (const f of fields) if (f.type === 'tel') data[f.name] = normalizeIndianPhone(values[f.name]);
      const lead = await createLead(type, { ...context, ...data });
      setDone(lead);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ModalHeader id={titleId} title={done ? successTitle : title} eyebrow={done ? null : eyebrow} onClose={onClose} />
      <div className="modal__body">
      {done ? (
        <div className="bk__done">
          <CheckDraw />
          <p className="bk__done-msg">{successText}</p>
          <p className="muted">Reference <span className="mono">{done.id}</span></p>
          <button className="btn btn--dark" onClick={onClose}>Done</button>
        </div>
      ) : (
        <form className="form-grid lead-form" onSubmit={submit} noValidate>
          {intro && <p className="muted">{intro}</p>}
          <div className="form-grid form-grid--2">
            {fields.map((f, i) => {
              const id = `lead-${type}-${f.name}`;
              const error = touched && errorFor(f);
              const common = { id, className: 'input', value: values[f.name] ?? '', onChange: (e) => setValues((v) => ({ ...v, [f.name]: e.target.value })), 'aria-invalid': Boolean(error), placeholder: f.placeholder, 'data-autofocus': i === 0 ? true : undefined };
              return (
                <div key={f.name} className="field" style={f.half ? undefined : { gridColumn: '1 / -1' }}>
                  <label className="field__label" htmlFor={id}>{f.label}{f.required || f.type === 'tel' ? '' : ' (optional)'}</label>
                  {f.type === 'select' ? (
                    <select {...common}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                  ) : f.type === 'textarea' ? (
                    <textarea {...common} rows={3} />
                  ) : f.type === 'tel' ? (
                    <div className="input-group"><span className="input-group__prefix">+91</span><input {...common} type="tel" inputMode="numeric" autoComplete="tel-national" /></div>
                  ) : (
                    <input {...common} type={f.type || 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} min={f.min} />
                  )}
                  {error && <span className="field__error">{error}</span>}
                </div>
              );
            })}
          </div>
          {err && <p className="notice notice--error"><CircleAlert size={15} /> {err}</p>}
          <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={busy}>
            <Send size={16} /> {busy ? 'Sending…' : submitLabel}
          </button>
          <p className="field__hint">We use your number only to contact you about this request. See our <Link className="link-u link-u--static" to="/privacy" onClick={onClose}>privacy policy</Link>.</p>
        </form>
      )}
      </div>
    </>
  );
}
