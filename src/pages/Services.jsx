import { Link, useNavigate, useParams } from 'react-router-dom';
import NotFound from './NotFound';
import { ArrowRight, Clock, Phone, Check } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import { Reveal, RevealGroup, RevealItem } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import { serviceCategories, getCategory } from '../data/servicesData';
import { companyInfo } from '../data/companyInfo';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { inr, priceLabel } from '../lib/format';

import './services.css';
import SplitText from '../components/motion/SplitText';

export default function Services() {
  const { category: catId } = useParams();
  const navigate = useNavigate();
  const { openBooking, city } = useApp();
  const { t } = useI18n();
  const active = catId ? getCategory(catId) : null;
  usePageMeta(
    active ? `${active.shortName} — rates & booking` : 'Services & rate card',
    active ? `${active.name}: ${active.tagline}. Transparent prices, pay after service, 30-day rework guarantee.` : 'FixWow rate card: bike & car servicing, appliance repair, electrical, plumbing, painting, masonry, gardening and deep cleaning. Prices upfront, pay after service.'
  );
  if (catId && !active) return <NotFound />;
  const shown = active ? [active] : serviceCategories;

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs">
            <li><Link to="/">Home</Link></li>
            <li>{active ? <Link to="/services">Services</Link> : 'Services'}</li>
            {active && <li aria-current="page">{active.shortName}</li>}
          </ol>
          <div className="page-head__grid">
            <SplitText as="h1" key={active?.id || 'all'} text={active ? active.shortName : 'The rate card, in full.'} />
            <div>
              <p className="lede">
                {active
                  ? `${active.tagline}. Labour prices below are final; spare parts are quoted and approved by you before fitting.`
                  : 'Every service we offer and exactly what it costs. Labour prices are final; spare parts are quoted and approved by you before fitting.'}
              </p>
              <ul className="svc-trust" role="list">
                <li><Check size={15} /> Pay after the job</li>
                <li><Check size={15} /> 30-day rework guarantee</li>
                <li><Check size={15} /> Free visit charge</li>
              </ul>
            </div>
          </div>
        </div>
      </header>

      <div className="svc-tabs">
        <div className="container">
          <Tabs
            scroll
            label="Service categories"
            value={active?.id || 'all'}
            onChange={(id) => navigate(id === 'all' ? '/services' : `/services/${id}`, { preventScrollReset: true })}
            items={[{ id: 'all', label: 'All' }, ...serviceCategories.map((c) => ({ id: c.id, label: c.shortName }))]}
          />
        </div>
      </div>

      {city.status !== 'live' && (
        <div className="container">
          <p className="notice notice--warn svc-citynote">We’re not live in {city.name} yet — you can still browse prices. Enter your pincode while booking to join the waitlist.</p>
        </div>
      )}

      <div className="container svc-body">
        {shown.map((cat) => (
          <section key={cat.id} className="svc-cat" aria-labelledby={`cat-${cat.id}`}>
            <Reveal className="svc-cat__head">
              <span className="svc-cat__n num">{String(serviceCategories.indexOf(cat) + 1).padStart(2, '0')}</span>
              <div>
                <SplitText as="h2" id={`cat-${cat.id}`} text={cat.name} />
                <p className="muted">{cat.tagline}</p>
              </div>
              {!active && <Link className="link-u link-u--static svc-cat__link" to={`/services/${cat.id}`}>Only {cat.shortName.toLowerCase()} <ArrowRight size={15} /></Link>}
            </Reveal>
            {cat.subcategories.map((sub) => (
              <div key={sub.id} className="svc-sub">
                <div className="svc-sub__head">
                  <h3>{sub.name}</h3>
                  <p className="muted">{sub.description}</p>
                </div>
                <RevealGroup as="ul" role="list" className="svc-list">
                  {sub.services.map((s) => (
                    <RevealItem as="li" key={s.id} className="svc-item">
                      <div className="svc-item__main">
                        <h4>
                          {s.name}
                          {s.popular && <span className="tag tag--accent">Popular</span>}
                        </h4>
                        <p className="svc-item__dur"><Clock size={13} aria-hidden="true" /> {s.duration}</p>
                        <ul className="svc-item__feat" role="list">
                          {s.features.map((f) => <li key={f}>{f}</li>)}
                        </ul>
                      </div>
                      <div className="svc-item__side">
                        <p className="svc-item__price">
                          <span className="num">{priceLabel(s)}</span>
                          {s.originalPrice && <s className="muted">{inr(s.originalPrice)}</s>}
                        </p>
                        {s.priceUnit && <p className="field__hint">Free inspection, final quote on site</p>}
                        <button className="btn btn--dark btn--sm" data-cursor="Book" onClick={() => openBooking({ serviceId: s.id })}>
                          {t('cta.bookNow')} <ArrowRight size={15} className="arrow" />
                        </button>
                      </div>
                    </RevealItem>
                  ))}
                </RevealGroup>
              </div>
            ))}
          </section>
        ))}
      </div>

      <section className="section section--inverse">
        <div className="container svc-cta">
          <SplitText as="h2" className="display" text="Can’t find your job on the list?" />
          <div className="svc-cta__side">
            <p>Tell us what’s wrong. If it’s repairable, we’ll quote it before anyone visits.</p>
            <div className="cta-row">
              <a className="btn btn--primary btn--lg" href={companyInfo.phoneHref}><Phone size={18} /> {companyInfo.phone}</a>
              <Link className="btn btn--ghost btn--lg" to="/contact">Other ways to reach us</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
