import { useState } from 'react';
import { Check } from 'lucide-react';
import { joinWaitlist } from '../lib/api';
import { normalizeIndianPhone, formatIndianPhone } from '../lib/validation';
import { checkPincode, cityName } from '../data/cities';
import { useI18n } from '../i18n';

/** Inline waitlist capture for cities that are launching soon. */
export default function WaitlistForm({ city, compact = false }) {
  const { t, lang } = useI18n();
  const [phone, setPhone] = useState('');
  const [pincode, setPincode] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const p = normalizeIndianPhone(phone);
    if (!p) return setErr('Enter a valid 10-digit mobile number');
    const pin = pincode ? checkPincode(pincode) : null;
    if (pincode && pin && !pin.ok && pin.reason === 'format') return setErr('Pincode should be 6 digits');
    setErr('');
    await joinWaitlist({ phone: p, pincode, citySlug: pin?.city?.slug || city?.slug, cityName: pin?.city?.name || city?.name, state: pin?.region?.state || city?.state || 'Karnataka' });
    setDone({ city: cityName(pin?.city || city, lang), phone: formatIndianPhone(p) });
  };

  if (done) {
    return (
      <p className="notice notice--success" role="status">
        <Check size={16} /> {t('book.waitlistDone', done)}
      </p>
    );
  }
  return (
    <form className={`wl ${compact ? 'wl--compact' : ''}`} onSubmit={submit} noValidate>
      <div className="input-group wl__phone">
        <span className="input-group__prefix">+91</span>
        <input className="input" type="tel" inputMode="numeric" placeholder={t('book.phone')} aria-label={t('book.phone')} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <input className="input wl__pin" inputMode="numeric" maxLength={6} placeholder={t('book.pincode')} aria-label={`${t('book.pincode')} (optional)`} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} />
      <button className="btn btn--dark" type="submit">{t('cta.joinWaitlist')}</button>
      {err && <p className="field__error wl__err" role="alert">{err}</p>}
    </form>
  );
}
