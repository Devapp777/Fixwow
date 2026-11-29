import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Clock, Copy, MapPin, MessageCircle, CircleAlert, Info } from 'lucide-react';
import Modal, { ModalHeader } from '../ui/Modal';
import CheckDraw from '../ui/CheckDraw';
import Tabs from '../ui/Tabs';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import { serviceCategories, getService } from '../../data/servicesData';
import { checkPincode, cityName } from '../../data/cities';
import { createBooking, joinWaitlist, paymentsEnabled, trackPath, trackUrl, CONSENT_TEXT, CONSENT_VERSION } from '../../lib/api';
import { payForBooking } from '../../lib/razorpay';
import '../auth/auth.css';
import { nextSevenDays } from '../../lib/slots';
import { inr, priceLabel, formatDate } from '../../lib/format';
import { normalizeIndianPhone, phoneError, formatIndianPhone } from '../../lib/validation';
import { waLink } from '../../lib/whatsapp';
import { read, write } from '../../lib/storage';
import './booking.css';

const STEPS = ['service', 'address', 'slot', 'review'];

function emptyForm() {
  const saved = read('customer', {});
  return {
    serviceId: null,
    categoryId: serviceCategories[0].id,
    name: saved.name || '',
    phone: saved.phone ? saved.phone.replace('+91', '') : '',
    pincode: saved.pincode || '',
    line: saved.line || '',
    landmark: saved.landmark || '',
    notes: '',
    date: null,
    window: null,
  };
}

export default function BookingModal() {
  const { booking, closeBooking } = useApp();
  return (
    <Modal open={booking.open} onClose={closeBooking} size="md" bare labelledBy="bk-title">
      <BookingFlow preset={booking.preset} onClose={closeBooking} />
    </Modal>
  );
}

function initialForm(preset) {
  const f = emptyForm();
  const svc = preset?.serviceId ? getService(preset.serviceId) : null;
  if (svc) {
    f.serviceId = svc.id;
    f.categoryId = svc.categoryId;
  } else if (preset?.categoryId) {
    f.categoryId = preset.categoryId;
  }
  return f;
}

/** Mounted fresh each time the modal opens, so state starts from the preset. */
function BookingFlow({ preset, onClose: closeBooking }) {
  const { t, lang } = useI18n();
  const [form, setForm] = useState(() => initialForm(preset));
  const [step, setStep] = useState(() => (form.serviceId ? 1 : 0));
  const [dir, setDir] = useState(1);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // booking record
  const [waitlisted, setWaitlisted] = useState(null);
  const [copied, setCopied] = useState(false);
  const [consent, setConsent] = useState(false);
  const [payOnline, setPayOnline] = useState(false);
  const [payMsg, setPayMsg] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const svc = form.serviceId ? getService(form.serviceId) : null;
  const category = serviceCategories.find((c) => c.id === form.categoryId);
  const pin = useMemo(() => (form.pincode.length === 6 ? checkPincode(form.pincode) : null), [form.pincode]);
  const [days] = useState(() => nextSevenDays());
  const day = days.find((d) => d.key === form.date);

  const errors = {
    name: form.name.trim().length < 2 ? 'Enter your name' : null,
    phone: phoneError(form.phone),
    pincode: !/^\d{6}$/.test(form.pincode) ? t('book.pinFormat') : pin && !pin.ok ? (pin.reason === 'format' ? t('book.pinFormat') : null) : null,
    line: form.line.trim().length < 5 ? 'Add house / flat number and street' : null,
  };
  const pinBlocked = pin && (pin.kind === 'soon' || (!pin.ok && pin.reason === 'outside-state'));
  const addressValid = !errors.name && !errors.phone && !errors.pincode && !errors.line && pin?.ok && pin.kind === 'live';

  const canNext = [Boolean(svc), addressValid, Boolean(form.date && form.window), true][step];

  const go = (to) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
    setError('');
  };
  const next = () => {
    if (step === 1 && !addressValid) {
      setTouched({ name: true, phone: true, pincode: true, line: true });
      return;
    }
    if (canNext) go(step + 1);
  };

  const canPayOnline = paymentsEnabled && svc && !svc.priceUnit;
  const wantsOnline = canPayOnline && payOnline;
  const submit = async () => {
    if (!consent) {
      setError('Please tick the consent box so we can use your details for this booking.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const phone = normalizeIndianPhone(form.phone);
      const zone = pin.zone;
      write('customer', { name: form.name.trim(), phone, pincode: form.pincode, line: form.line, landmark: form.landmark });
      const rec = await createBooking({
        customer: { name: form.name, phone },
        address: {
          line: form.line.trim(),
          landmark: form.landmark.trim(),
          pincode: form.pincode,
          citySlug: pin.city.slug,
          cityName: pin.city.name,
          zoneId: zone?.id || null,
          zoneName: zone?.name || null,
          needsCoverageCheck: pin.needsCoverageCheck,
        },
        service: { id: svc.id, name: svc.name, price: svc.price, priceUnit: svc.priceUnit || null, categoryId: svc.categoryId },
        slot: { date: form.date, window: day.windows.find((w) => w.id === form.window).label },
        notes: form.notes.trim(),
        lang,
        consent: { text: CONSENT_TEXT, version: CONSENT_VERSION },
        paymentMethod: wantsOnline ? 'online' : 'pay_after_service',
      });
      setResult(rec);
      setDir(1);
      setStep(4);
      if (wantsOnline) {
        // Booking is already saved; payment is optional and can be retried from /track.
        payForBooking(rec.id)
          .then((r) => setPayMsg(r.paid ? 'Payment received — thank you!' : 'Payment not completed. You can pay from the tracking page or after the service.'))
          .catch((e) => setPayMsg(`${e.message} You can pay after the service.`));
      }
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again or WhatsApp us.');
    } finally {
      setSubmitting(false);
    }
  };

  const doWaitlist = async () => {
    const phone = normalizeIndianPhone(form.phone);
    if (!phone) {
      setTouched((x) => ({ ...x, phone: true }));
      return;
    }
    setSubmitting(true);
    try {
      await joinWaitlist({ phone, pincode: form.pincode, citySlug: pin?.city?.slug, cityName: pin?.city?.name || (pin?.region ? `${pin.region.state} (other)` : 'Outside Karnataka'), state: pin?.region?.state || 'Other', serviceId: form.serviceId });
      setWaitlisted({ city: pin?.city ? cityName(pin.city, lang) : pin?.region?.state || 'India', phone: formatIndianPhone(phone) });
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(result.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard blocked */ }
  };

  const waText = result
    ? `Hi FixWow, please confirm my booking ${result.id}: ${result.service.name} on ${formatDate(result.slot.date + 'T12:00:00+05:30', { year: undefined })}, ${result.slot.window}. Pincode ${result.address.pincode}. Name: ${result.customer.name}. Tracking: ${trackUrl(result)}`
    : '';

  const stepLabels = [t('book.step.service'), t('book.step.address'), t('book.step.slot'), t('book.step.review')];
  const progress = step >= 4 ? 1 : (step + 1) / STEPS.length;

  const footer =
    step < 4 && !waitlisted ? (
      <div className="bk__foot">
        {svc && step > 0 ? (
          <div className="bk__foot-sum">
            <span className="bk__foot-name">{svc.name}</span>
            <span className="num bk__foot-price">{priceLabel(svc)}</span>
          </div>
        ) : (
          <span />
        )}
        <div className="bk__foot-btns">
          {step > 0 && (
            <button className="btn btn--ghost" onClick={() => go(step - 1)}>
              <ArrowLeft size={16} /> {t('book.back')}
            </button>
          )}
          {step === 1 && pinBlocked ? null : step < 3 ? (
            <button className="btn btn--primary" onClick={next} aria-disabled={!canNext && step !== 1} disabled={step !== 1 && !canNext}>
              {t('book.next')} <ArrowRight size={16} className="arrow" />
            </button>
          ) : (
            <button className="btn btn--primary" onClick={submit} disabled={submitting} aria-disabled={!consent}>
              {submitting ? t('book.confirming') : t('book.confirm')}
              {!submitting && <Check size={16} />}
            </button>
          )}
        </div>
      </div>
    ) : null;

  return (
    <>
      <ModalHeader id="bk-title" title={step === 4 ? t('book.successTitle') : t('book.title')} eyebrow={step < 4 && !waitlisted ? `${Math.min(step + 1, 4)} / 4 · ${stepLabels[Math.min(step, 3)]}` : null} onClose={closeBooking} />
      <div className="modal__body">
      {step < 4 && (
        <div className="bk__stepper" aria-hidden="true">
          <div className="bk__track">
            <motion.div className="bk__bar" initial={false} animate={{ scaleX: progress }} transition={{ type: 'spring', stiffness: 200, damping: 30 }} />
          </div>
          <ol className="bk__labels">
            {stepLabels.map((l, i) => (
              <li key={l} className={i < step ? 'is-done' : i === step ? 'is-current' : ''}>
                {i < step ? <Check size={12} /> : <span>{i + 1}</span>} {l}
              </li>
            ))}
          </ol>
        </div>
      )}

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div
          key={waitlisted ? 'wl' : step}
          custom={dir}
          initial={{ opacity: 0, x: dir * 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: dir * -24 }}
          transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {waitlisted ? (
            <div className="bk__done">
              <CheckDraw />
              <p className="bk__done-msg">{t('book.waitlistDone', waitlisted)}</p>
              <button className="btn btn--dark" onClick={closeBooking}>{t('book.done')}</button>
            </div>
          ) : step === 0 ? (
            <section aria-label={t('book.chooseCategory')}>
              <h3 className="bk__h">{t('book.chooseCategory')}</h3>
              <Tabs
                scroll
                label="Service category"
                size="sm"
                value={form.categoryId}
                onChange={(id) => setForm((f) => ({ ...f, categoryId: id }))}
                items={serviceCategories.map((c) => ({ id: c.id, label: c.shortName }))}
              />
              <h3 className="bk__h bk__h--gap">{t('book.chooseService')}</h3>
              <div className="bk__services" role="radiogroup" aria-label={t('book.chooseService')}>
                {category.subcategories.flatMap((sub) =>
                  sub.services.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="radio"
                      aria-checked={form.serviceId === s.id}
                      className={`bk__svc ${form.serviceId === s.id ? 'is-on' : ''}`}
                      onClick={() => setForm((f) => ({ ...f, serviceId: s.id }))}
                      onDoubleClick={() => { setForm((f) => ({ ...f, serviceId: s.id })); go(1); }}
                    >
                      <span className="bk__radio" aria-hidden="true">{form.serviceId === s.id && <Check size={12} />}</span>
                      <span className="bk__svc-main">
                        <span className="bk__svc-name">{s.name}</span>
                        <span className="bk__svc-meta"><Clock size={12} aria-hidden="true" /> {s.duration}{s.popular ? ' · Popular' : ''}</span>
                      </span>
                      <span className="bk__svc-price">
                        <span className="num">{priceLabel(s)}</span>
                        {s.originalPrice && <s className="muted">{inr(s.originalPrice)}</s>}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </section>
          ) : step === 1 ? (
            <section aria-label={t('book.yourDetails')} className="form-grid">
              <div className="form-grid form-grid--2">
                <Field id="bk-name" label={t('book.name')} error={touched.name && errors.name}>
                  <input id="bk-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} onBlur={() => setTouched((x) => ({ ...x, name: true }))} aria-invalid={Boolean(touched.name && errors.name)} data-autofocus placeholder="e.g. Kavya Rao" />
                </Field>
                <Field id="bk-phone" label={t('book.phone')} hint={t('book.phoneHint')} error={touched.phone && errors.phone}>
                  <div className="input-group">
                    <span className="input-group__prefix">+91</span>
                    <input id="bk-phone" className="input" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} value={form.phone} onChange={set('phone')} onBlur={() => setTouched((x) => ({ ...x, phone: true }))} aria-invalid={Boolean(touched.phone && errors.phone)} placeholder="98450 12345" />
                  </div>
                </Field>
              </div>

              <Field id="bk-pin" label={t('book.pincode')} error={touched.pincode && errors.pincode}>
                <input id="bk-pin" className="input bk__pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.pincode} onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))} onBlur={() => setTouched((x) => ({ ...x, pincode: true }))} aria-invalid={Boolean(touched.pincode && errors.pincode)} aria-describedby="bk-pin-status" placeholder="560064" />
              </Field>
              <div id="bk-pin-status" aria-live="polite">
                <PinStatus pin={pin} t={t} lang={lang} />
              </div>

              {pinBlocked ? (
                <div className="bk__waitlist">
                  <p className="muted">Leave your number and we’ll message you the day we start in your area. No spam.</p>
                  <button className="btn btn--dark" onClick={doWaitlist} disabled={submitting}>
                    {t('cta.joinWaitlist')}
                  </button>
                  {error && <p className="field__error">{error}</p>}
                </div>
              ) : (
                <>
                  <Field id="bk-line" label={t('book.address')} error={touched.line && errors.line}>
                    <input id="bk-line" className="input" autoComplete="street-address" value={form.line} onChange={set('line')} onBlur={() => setTouched((x) => ({ ...x, line: true }))} aria-invalid={Boolean(touched.line && errors.line)} placeholder="Flat 304, Sobha Dream Acres, 2nd Cross" />
                  </Field>
                  <div className="form-grid form-grid--2">
                    <Field id="bk-landmark" label={t('book.landmark')}>
                      <input id="bk-landmark" className="input" value={form.landmark} onChange={set('landmark')} placeholder="Near Shobha City main gate" />
                    </Field>
                    <Field id="bk-notes" label={t('book.notes')}>
                      <input id="bk-notes" className="input" value={form.notes} onChange={set('notes')} placeholder="Makes noise when starting" />
                    </Field>
                  </div>
                </>
              )}
            </section>
          ) : step === 2 ? (
            <section aria-label={t('book.pickDate')}>
              <h3 className="bk__h">{t('book.pickDate')}</h3>
              <div className="bk__days" role="radiogroup" aria-label={t('book.pickDate')}>
                {days.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    role="radio"
                    aria-checked={form.date === d.key}
                    disabled={!d.hasAvailability}
                    className={`bk__day ${form.date === d.key ? 'is-on' : ''}`}
                    onClick={() => setForm((f) => ({ ...f, date: d.key, window: f.date === d.key ? f.window : null }))}
                  >
                    <span className="bk__day-w">{d.offset === 0 ? t('book.today') : d.offset === 1 ? t('book.tomorrow') : d.weekday}</span>
                    <span className="bk__day-d num">{d.day}</span>
                    <span className="bk__day-m">{d.month}</span>
                  </button>
                ))}
              </div>
              <h3 className="bk__h bk__h--gap">{t('book.pickTime')}</h3>
              {!form.date ? (
                <p className="muted bk__hint">Choose a day to see open windows.</p>
              ) : (
                <div className="bk__windows" role="radiogroup" aria-label={t('book.pickTime')}>
                  {day.windows.map((w) => (
                    <button key={w.id} type="button" role="radio" aria-checked={form.window === w.id} disabled={!w.available} className={`bk__win ${form.window === w.id ? 'is-on' : ''}`} onClick={() => setForm((f) => ({ ...f, window: w.id }))}>
                      {w.label}
                    </button>
                  ))}
                </div>
              )}
              {day && !day.windows.some((w) => w.available) && <p className="muted">{t('book.noSlots')}</p>}
              <p className="field__hint bk__hint">Times are IST. Roadside breakdown help runs 24×7 — call {` `}<a className="link-u link-u--static" href="tel:+919019088160">+91 90190 88160</a>.</p>
            </section>
          ) : step === 3 ? (
            <section aria-label={t('book.review')}>
              <dl className="bk__review">
                <ReviewRow label={t('book.step.service')} onEdit={() => go(0)} t={t}>
                  <strong>{svc.name}</strong>
                  <span className="muted">{svc.duration}</span>
                </ReviewRow>
                <ReviewRow label={t('book.step.address')} onEdit={() => go(1)} t={t}>
                  <strong>{form.name} · {formatIndianPhone(normalizeIndianPhone(form.phone))}</strong>
                  <span className="muted">{form.line}{form.landmark ? `, ${form.landmark}` : ''}, {pin.zone ? pin.zone.name + ', ' : ''}{pin.city.name} {form.pincode}</span>
                </ReviewRow>
                <ReviewRow label={t('book.step.slot')} onEdit={() => go(2)} t={t}>
                  <strong>{day.offset === 0 ? t('book.today') : day.offset === 1 ? t('book.tomorrow') : day.weekday}, {day.day} {day.month}</strong>
                  <span className="muted">{day.windows.find((w) => w.id === form.window).label}</span>
                </ReviewRow>
              </dl>

              <div className="bk__price">
                <div className="bk__price-row"><span>{t('book.priceService')}</span><span className="num">{priceLabel(svc)}</span></div>
                {svc.originalPrice && <div className="bk__price-row bk__price-row--sub"><span>Usual price</span><s className="num">{inr(svc.originalPrice)}</s></div>}
                <div className="bk__price-row"><span>{t('book.priceVisit')}</span><span>{t('book.priceFree')}</span></div>
                <div className="bk__price-row"><span>{t('book.priceParts')}</span><span className="muted bk__price-note">{t('book.pricePartsNote')}</span></div>
                <div className="bk__price-row bk__price-row--total">
                  <span>{t('book.priceTotal')}</span>
                  <span className="num">{svc.priceUnit ? t('book.priceQuote') : inr(svc.price)}</span>
                </div>
                <p className="bk__paynote"><Info size={14} aria-hidden="true" /> {t('book.payNote')} GST included. Free cancellation up to 2 hours before your slot.</p>
              </div>
              {canPayOnline && (
                <fieldset className="paychoice">
                  <legend className="sr-only">Payment</legend>
                  <label><input type="radio" name="bk-pay" checked={!payOnline} onChange={() => setPayOnline(false)} /> <span>Pay after service<small>Cash or UPI to the technician once the job is done</small></span></label>
                  <label><input type="radio" name="bk-pay" checked={payOnline} onChange={() => setPayOnline(true)} /> <span>Pay now — UPI, cards, netbanking<small>Secure checkout by Razorpay · full refund if we cancel</small></span></label>
                </fieldset>
              )}
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); if (e.target.checked) setError(''); }} />
                <span>{CONSENT_TEXT} <Link className="link-u link-u--static" to="/privacy" target="_blank" rel="noopener">Privacy Policy</Link></span>
              </label>
              {pin.needsCoverageCheck && (
                <p className="notice notice--warn" style={{ marginTop: 12 }}><CircleAlert size={16} /> {t('book.pinLiveUnmapped', { city: pin.city.name, pin: form.pincode })}</p>
              )}
              {error && <p className="notice notice--error" role="alert" style={{ marginTop: 12 }}><CircleAlert size={16} /> {error}</p>}
            </section>
          ) : (
            result && (
              <div className="bk__done">
                <CheckDraw />
                <p className="bk__done-msg">{t('book.successSub')}</p>
                <div className="bk__id">
                  <span className="mono">{result.id}</span>
                  <button className="icon-btn" onClick={copyId} aria-label="Copy booking ID">{copied ? <Check size={16} /> : <Copy size={16} />}</button>
                </div>
                <p className="muted bk__done-sum">
                  {result.service.name} · {formatDate(result.slot.date + 'T12:00:00+05:30', { year: undefined })}, {result.slot.window}
                </p>
                {payMsg && <p className="notice" role="status">{payMsg}</p>}
                <p className="field__hint">A coordinator confirms within 15 minutes (7 AM – 10 PM). You’ll see the technician’s name here once assigned.</p>
                <div className="bk__done-btns">
                  <Link to={trackPath(result)} className="btn btn--primary" onClick={closeBooking}>
                    {t('book.trackLink')} <ArrowRight size={16} className="arrow" />
                  </Link>
                  <a href={waLink(waText)} target="_blank" rel="noreferrer" className="btn btn--whatsapp">
                    <MessageCircle size={16} /> {t('book.waConfirm')}
                  </a>
                </div>
              </div>
            )
          )}
        </motion.div>
      </AnimatePresence>
      </div>
      <AnimatePresence>
        {copied && (
          <motion.p
            className="bk-toast"
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 28 } }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.18 } }}
          >
            <span className="bk-toast__icon" aria-hidden="true"><Check size={14} /></span> Booking ID copied
          </motion.p>
        )}
      </AnimatePresence>
      {footer && <footer className="modal__foot">{footer}</footer>}
    </>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      {children}
      {error ? <span className="field__error" role="alert">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </div>
  );
}

function ReviewRow({ label, children, onEdit, t }) {
  return (
    <div className="bk__rrow">
      <dt>{label}</dt>
      <dd>{children}</dd>
      <button type="button" className="link-u link-u--static bk__edit" onClick={onEdit}>{t('book.edit')}</button>
    </div>
  );
}

function PinStatus({ pin, t, lang }) {
  if (!pin) return null;
  if (!pin.ok && pin.reason === 'format') return null;
  if (!pin.ok)
    return <p className="notice notice--warn"><MapPin size={16} /> {t('book.pinOutside')}</p>;
  if (pin.kind === 'soon')
    return <p className="notice notice--warn"><MapPin size={16} /> {t('book.pinSoon', { city: pin.city ? cityName(pin.city, lang) : (lang === 'kn' ? 'ನಿಮ್ಮ ನಗರ' : 'Your city') })}</p>;
  if (pin.zone)
    return <p className="notice notice--success"><Check size={16} /> {t('book.pinLive', { zone: pin.zone.name, min: pin.zone.etaMin })}</p>;
  return <p className="notice"><Info size={16} /> {t('book.pinLiveUnmapped', { city: cityName(pin.city, lang), pin: pin.pincode })}</p>;
}
