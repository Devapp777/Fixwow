import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import { CircleHelp, X, MessageCircle, Phone, ArrowRight, ChevronLeft } from 'lucide-react';
import { COMMON_ISSUES, getService } from '../../data/servicesData';
import { companyInfo } from '../../data/companyInfo';
import { priceLabel } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';

/**
 * Quick help: common problem → the rate-card service that fixes it → book,
 * plus WhatsApp and call. Replaces the old echo "AI assistant".
 */
export default function QuickHelp() {
  const [open, setOpen] = useState(false);
  const [issueId, setIssueId] = useState(null);
  const panelRef = useRef(null);
  const btnRef = useRef(null);
  const { openBooking } = useApp();
  const { t, lang } = useI18n();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    setTimeout(() => panelRef.current?.querySelector('button')?.focus(), 50);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname.startsWith('/ops')) return null;

  const issue = COMMON_ISSUES.find((i) => i.id === issueId);
  const svc = issue ? getService(issue.serviceId) : null;

  return (
    <div className="qh">
      <AnimatePresence>
        {open && (
          <motion.div
            ref={panelRef}
            className="qh__panel"
            role="dialog"
            aria-label={t('help.title')}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            style={{ transformOrigin: 'bottom right' }}
          >
            <div className="qh__head">
              <div>
                <p className="qh__title">{t('help.title')}</p>
                <p className="qh__sub">{t('help.sub')}</p>
              </div>
              <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close quick help"><X size={18} /></button>
            </div>

            {!issue ? (
              <ul className="qh__issues" role="list">
                {COMMON_ISSUES.map((i) => (
                  <li key={i.id}>
                    <button type="button" onClick={() => setIssueId(i.id)}>
                      <span>{lang === 'kn' ? i.labelKn : i.label}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="qh__result">
                <button type="button" className="qh__back" onClick={() => setIssueId(null)}>
                  <ChevronLeft size={16} /> {lang === 'kn' ? issue.labelKn : issue.label}
                </button>
                <p className="eyebrow eyebrow--accent">{t('help.suggested')}</p>
                <p className="qh__svc">{svc.name}</p>
                <p className="qh__meta">
                  <strong className="num">{priceLabel(svc)}</strong> · {svc.duration} · pay after service
                </p>
                <ul className="qh__feat" role="list">
                  {svc.features.slice(0, 3).map((f) => <li key={f}>{f}</li>)}
                </ul>
                <button className="btn btn--primary btn--block" onClick={() => { setOpen(false); openBooking({ serviceId: svc.id }); }}>
                  {t('cta.bookNow')} <ArrowRight size={16} className="arrow" />
                </button>
              </div>
            )}

            <div className="qh__contact">
              <a className="btn btn--whatsapp btn--sm" href={waLink(issue ? `Hi FixWow, ${issue.label.toLowerCase()} – can you help?` : 'Hi FixWow, I need help with a repair.')} target="_blank" rel="noreferrer">
                <MessageCircle size={16} /> WhatsApp
              </a>
              <a className="btn btn--ghost btn--sm" href={companyInfo.phoneHref}>
                <Phone size={15} /> {t('cta.call')}
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button ref={btnRef} className="qh__fab" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t('help.open')}>
        {open ? <X size={20} /> : <CircleHelp size={20} />}
        <span className="qh__fablabel">{t('help.open')}</span>
      </button>
    </div>
  );
}
