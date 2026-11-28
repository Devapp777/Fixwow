import { MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import { LOWEST_VISIT_PRICE } from '../../data/servicesData';
import { inr } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';

/** Sticky bottom bar on small screens. Hidden on ops/seller tools. */
export default function MobileBookBar() {
  const { openBooking } = useApp();
  const { t } = useI18n();
  const { pathname } = useLocation();
  if (pathname.startsWith('/ops') || pathname.startsWith('/seller/dashboard')) return null;
  return (
    <div className="mbar" role="region" aria-label="Quick booking">
      <div className="mbar__price">
        <span className="mbar__label">{t('mobilebar.from', { price: inr(LOWEST_VISIT_PRICE) })}</span>
        <span className="mbar__sub">Pay after service</span>
      </div>
      <a className="icon-btn mbar__wa" href={waLink('Hi FixWow, I need a repair.')} target="_blank" rel="noreferrer" aria-label={t('cta.whatsapp')}>
        <MessageCircle size={20} />
      </a>
      <button className="btn btn--primary" onClick={() => openBooking()}>
        {t('cta.book')}
      </button>
    </div>
  );
}
