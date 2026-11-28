import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MapPin, ChevronDown, Check } from 'lucide-react';
import Modal from '../ui/Modal';
import { REGIONS, cityName } from '../../data/cities';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';

export default function CityPicker({ compact = false, onPicked }) {
  const { city, setCitySlug } = useApp();
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const pick = (slug) => {
    setCitySlug(slug);
    setOpen(false);
    onPicked?.();
    if (pathname.startsWith('/in/')) navigate(`/in/${slug}`);
  };

  return (
    <>
      <button type="button" className={`citybtn ${compact ? 'citybtn--compact' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${t('city.label')}: ${cityName(city, lang)}. ${t('city.choose')}`}>
        <MapPin size={16} aria-hidden="true" />
        <span className="citybtn__name">{cityName(city, lang)}</span>
        <span className={`dot ${city.status === 'live' ? 'dot--live' : 'dot--soon'}`} aria-hidden="true" />
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={t('city.choose')} eyebrow={REGIONS.map((r) => (lang === 'kn' ? r.stateKn : r.state)).join(' · ')} size="sm">
        {REGIONS.map((region) => (
          <ul key={region.id} className="citylist" role="list">
            {[...region.cities].sort((a, b) => (a.status === b.status ? 0 : a.status === 'live' ? -1 : 1)).map((c) => (
              <li key={c.slug}>
                <button type="button" className="citylist__btn" onClick={() => pick(c.slug)} aria-current={c.slug === city.slug ? 'true' : undefined} data-autofocus={c.slug === city.slug ? true : undefined}>
                  <span className="citylist__name">
                    {cityName(c, lang)}
                    {lang !== 'kn' && <span className="citylist__kn" lang="kn">{c.nameKn}</span>}
                  </span>
                  <span className={`citylist__status ${c.status === 'live' ? 'is-live' : ''}`}>
                    <span className={`dot ${c.status === 'live' ? 'dot--live' : 'dot--soon'}`} />
                    {c.status === 'live' ? t('city.live') : t('city.soon')}
                  </span>
                  {c.slug === city.slug && <Check size={16} className="citylist__check" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        ))}
        <p className="field__hint" style={{ marginTop: 16 }}>More states are on the roadmap. Outside Karnataka? Enter your pincode while booking to join the waitlist.</p>
      </Modal>
    </>
  );
}
