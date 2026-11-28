import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { sendOtp, verifyOtp, DEMO_OTP } from '../../lib/auth';
import { isConnected } from '../../lib/config';
import { normalizeIndianPhone, formatIndianPhone, phoneError } from '../../lib/validation';
import './auth.css';

/**
 * Two-step mobile sign-in (+91 only). Demo mode: no SMS, code 123456.
 * Connected: Supabase Auth phone OTP (SMS via the provider configured in Supabase).
 */
export default function PhoneOtpForm({ title = 'Sign in with your mobile', onSignedIn, demoHint, className = '' }) {
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const e164 = normalizeIndianPhone(phone);

  const send = async (e) => {
    e.preventDefault();
    const pe = phoneError(phone);
    if (pe) return setErr(pe);
    setErr('');
    setBusy(true);
    try {
      await sendOtp(e164);
      setSent(true);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };
  const verify = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setErr('Enter the 6-digit code');
    setBusy(true);
    setErr('');
    try {
      const session = await verifyOtp(e164, otp);
      await onSignedIn?.(session, e164);
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  return (
    <form className={`otp-card ${className}`} onSubmit={sent ? verify : send} noValidate>
      <h2>{sent ? 'Enter the 6-digit code' : title}</h2>
      {!sent ? (
        <div className="field">
          <label className="field__label" htmlFor="otp-phone">Mobile number</label>
          <div className="input-group"><span className="input-group__prefix">+91</span><input id="otp-phone" className="input" type="tel" inputMode="numeric" autoComplete="tel-national" value={phone} onChange={(e) => setPhone(e.target.value)} autoFocus /></div>
        </div>
      ) : (
        <div className="field">
          <label className="field__label" htmlFor="otp-code">Code sent to {formatIndianPhone(e164)}</label>
          <input id="otp-code" className="input otp-card__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} autoFocus />
          <button type="button" className="link-u link-u--static field__hint" onClick={() => { setSent(false); setOtp(''); setErr(''); }}>Change number</button>
        </div>
      )}
      {err && <p className="field__error" role="alert">{err}</p>}
      <button className="btn btn--dark btn--block" type="submit" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Verify & continue' : 'Send code'}</button>
      {!isConnected && (
        <p className="notice notice--warn"><KeyRound size={15} /> <span>Demo login: no SMS is sent — use code <strong className="mono">{DEMO_OTP}</strong>.{demoHint ? <> {demoHint}</> : null}</span></p>
      )}
    </form>
  );
}
