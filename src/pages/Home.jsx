import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, MessageCircle, Clock } from 'lucide-react';
import SplitText from '../components/motion/SplitText';
import RotatingWord from '../components/motion/RotatingWord';
import { Reveal, RevealGroup, RevealItem } from '../components/motion/Reveal';
import Counter from '../components/motion/Counter';
import Marquee from '../components/motion/Marquee';
import Magnetic from '../components/motion/Magnetic';
import ProductCard from '../components/market/ProductCard';
import WaitlistForm from '../components/WaitlistForm';
import { CardSkeleton } from '../components/ui/Skeleton';
import usePageMeta from '../components/ui/usePageMeta';
import { useApp } from '../context/AppContext';
import { useI18n } from '../i18n';
import { serviceCategories, fromPrice, HERO_WORDS, LOWEST_VISIT_PRICE, getService } from '../data/servicesData';
import { ALL_CITIES, LIVE_CITIES, cityName, getCity } from '../data/cities';
import { SERVICED_BRANDS, companyInfo } from '../data/companyInfo';
import { listListings, listSellers } from '../lib/api';
import useData from '../lib/useData';
import { inr, priceLabel } from '../lib/format';
import { waLink } from '../lib/whatsapp';
import './home.css';

const BASE = import.meta.env.BASE_URL;

const GUARANTEES = [
  ['Verified technicians', 'Background verification and a hands-on skills test before anyone gets a job.'],
  ['The price before the visit', 'Every job is on our public rate card. Spares are quoted and approved by you before fitting.'],
  ['30-day rework guarantee', 'If the same fault returns within 30 days, we fix it again at no labour cost.'],
  ['Pay after the job', 'Nothing upfront. UPI, card or cash once the work is done and tested.'],
  ['One number, 7 AM – 10 PM', 'Real people on phone and WhatsApp. Roadside breakdown help runs 24×7.'],
  ['Garage when it’s needed', 'Big jobs go to our Chokkana Halli workshop with free pickup and drop in live zones.'],
];

export default function Home({ cityOverride }) {
  const { city: selectedCity, openBooking } = useApp();
  const city = cityOverride || selectedCity;
  const { t, lang } = useI18n();
  const reduce = useReducedMotion();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const imgY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '12%']);
  const live = city.status === 'live';

  usePageMeta(
    cityOverride ? `Doorstep repairs in ${city.name}` : null,
    live
      ? `Doorstep bike, car, appliance, electrical and plumbing repairs in ${city.name}. Rate card upfront, pay after service, 30-day rework guarantee.`
      : `FixWow is launching doorstep repairs and home services in ${city.name}, Karnataka. Join the waitlist to hear first.`
  );

  const listings = useData(async () => {
    const [items, sellers] = await Promise.all([listListings(), listSellers()]);
    return { items, sellers };
  }, [], ['listings', 'sellers']);

  const words = HERO_WORDS.map((w) => (lang === 'kn' ? w.wordKn : w.word));
  const etaZone = city.zones?.find((z) => z.id === 'thanisandra') || city.zones?.[0];
  const marqueeItems = [...(live ? city.zones.map((z) => z.name) : []), ...ALL_CITIES.filter((c) => c.slug !== city.slug).map((c) => c.name), ...SERVICED_BRANDS];

  const featured = listings.data?.items
    ? ['prod-c2', 'prod-b2', 'prod-t9', 'prod-3'].map((id) => listings.data.items.find((p) => p.id === id)).filter(Boolean)
    : [];

  return (
    <>
      {/* HERO ----------------------------------------------------------- */}
      <section className="hero" ref={heroRef}>
        <div className="container hero__grid">
          <div className="hero__copy">
            <motion.p className="hero__kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
              <span className={`dot ${live ? 'dot--live' : 'dot--soon'}`} aria-hidden="true" />
              {live ? t('city.liveIn', { city: cityName(city, lang) }) : t('city.soonIn', { city: cityName(city, lang) })}
              {live && <span className="hero__kicker-sep">·</span>}
              {live && <span>{t('city.zones', { n: city.zones.length })}</span>}
            </motion.p>

            <SplitText
              as="h1"
              className="hero__title"
              lines={[
                <span key="l1">
                  {t('hero.fix')}{' '}
                  <RotatingWord words={words} className="hero__word" />
                </span>,
                t('hero.line2'),
              ]}
              stagger={0.12}
            />

            <Reveal delay={0.35}>
              <p className="hero__sub">{t('hero.sub')}</p>
            </Reveal>

            {live ? (
              <Reveal delay={0.45} className="hero__quick">
                <p className="hero__quick-label">{t('hero.quick')}</p>
                <div className="chip-row">
                  {HERO_WORDS.map((w) => {
                    const s = getService(w.serviceId);
                    return (
                      <button key={w.serviceId} className="chip" onClick={() => openBooking({ serviceId: w.serviceId })}>
                        <span>{lang === 'kn' ? w.wordKn : w.word.charAt(0).toUpperCase() + w.word.slice(1)}</span>
                        <span className="chip__count">{inr(s.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </Reveal>
            ) : (
              <Reveal delay={0.45} className="hero__quick">
                <p className="hero__soon">{t('hero.soon', { city: cityName(city, lang) })}</p>
                <WaitlistForm city={city} />
              </Reveal>
            )}

            <Reveal delay={0.55} className="hero__ctas">
              <Magnetic>
                <button className="btn btn--primary btn--lg" onClick={() => openBooking()}>
                  {t('cta.book')} <ArrowRight size={18} className="arrow" />
                </button>
              </Magnetic>
              <a className="btn btn--ghost btn--lg" href={waLink('Hi FixWow, I need help with a repair.')} target="_blank" rel="noreferrer">
                <MessageCircle size={18} /> {t('cta.whatsapp')}
              </a>
            </Reveal>
          </div>

          <motion.figure className="hero__media" initial={{ opacity: 0, clipPath: 'inset(8% 8% 8% 8%)' }} animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }} transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1], delay: 0.1 }}>
            <motion.img
              style={{ y: imgY }}
              src={`${BASE}img/hero-technician-1280.webp`}
              srcSet={`${BASE}img/hero-technician-720.webp 720w, ${BASE}img/hero-technician-1280.webp 1280w`}
              sizes="(min-width: 960px) 40vw, 100vw"
              width="1280"
              height="714"
              alt="FixWow technician servicing a car and washing machine outside an apartment block"
              fetchPriority="high"
            />
            {live && etaZone && (
              <figcaption className="hero__eta">
                <Clock size={15} aria-hidden="true" />
                {t('hero.eta', { zone: etaZone.name.split(' & ')[0], min: etaZone.etaMin })}
              </figcaption>
            )}
            <div className="hero__ratecard" aria-hidden="true">
              <span className="num">{inr(LOWEST_VISIT_PRICE)}</span>
              <span>visits from · pay after</span>
            </div>
          </motion.figure>
        </div>

        <div className="container">
          <dl className="stats">
            <div className="stats__item">
              <dt>Starting visit price</dt>
              <dd className="num"><Counter to={LOWEST_VISIT_PRICE} prefix="₹" /></dd>
            </div>
            <div className="stats__item">
              <dt>Day rework guarantee</dt>
              <dd className="num"><Counter to={companyInfo.policy.reworkDays} /></dd>
            </div>
            <div className="stats__item">
              <dt>Zones live in Bengaluru</dt>
              <dd className="num"><Counter to={getCity('bengaluru').zones.length} /></dd>
            </div>
            <div className="stats__item">
              <dt>Karnataka cities on our map</dt>
              <dd className="num"><Counter to={ALL_CITIES.length} /></dd>
            </div>
          </dl>
        </div>
      </section>

      <Marquee items={marqueeItems} label="Areas and brands we serve" speed={70} />

      {/* SERVICES INDEX ---------------------------------------------------- */}
      <section className="section" aria-labelledby="svc-h">
        <div className="container svcidx">
          <div className="svcidx__aside">
            <p className="eyebrow eyebrow--accent">What we fix</p>
            <h2 id="svc-h" className="display">Eight trades. One rate card.</h2>
            <p className="lede">Every price below comes straight from our published rate card — the same number you’ll see at checkout.</p>
            <Link to="/services" className="btn btn--dark">
              {t('cta.viewAll')} <ArrowRight size={16} className="arrow" />
            </Link>
          </div>
          <RevealGroup as="ol" className="svcidx__list" role="list">
            {serviceCategories.map((c, i) => {
              const fp = fromPrice(c.id);
              const unit = !fp ? c.subcategories[0].services[0] : null;
              return (
                <RevealItem as="li" key={c.id}>
                  <Link to={`/services/${c.id}`} className="svcrow">
                    <span className="svcrow__n num">{String(i + 1).padStart(2, '0')}</span>
                    <span className="svcrow__main">
                      <span className="svcrow__name">{c.shortName}</span>
                      <span className="svcrow__tag">{c.tagline}</span>
                    </span>
                    <span className="svcrow__price">
                      <span className="svcrow__from">{t('cta.from')}</span>
                      <span className="num">{fp ? inr(fp) : priceLabel(unit)}</span>
                    </span>
                    <ArrowUpRight className="svcrow__arrow" size={22} aria-hidden="true" />
                  </Link>
                </RevealItem>
              );
            })}
          </RevealGroup>
        </div>
      </section>

      {/* HOW IT WORKS / DUAL MODEL ---------------------------------------- */}
      <section className="section section--alt" aria-labelledby="how-h">
        <div className="container how">
          <Reveal className="how__media">
            <img src={`${BASE}img/workshop-1280.webp`} srcSet={`${BASE}img/workshop-720.webp 720w, ${BASE}img/workshop-1280.webp 1280w`} sizes="(min-width: 960px) 55vw, 100vw" width="1280" height="714" loading="lazy" decoding="async" alt="Technicians working on cars on hydraulic lifts in a service workshop" />
          </Reveal>
          <div className="how__copy">
            <p className="eyebrow eyebrow--accent">How it works</p>
            <h2 id="how-h" className="display">Small job? Fixed at your door. Big job? We take it to the garage.</h2>
            <ol className="how__steps" role="list">
              {[
                ['Book in under a minute', 'Pick the job, your pincode and a 2-hour window. No login, no advance payment.'],
                ['A verified technician arrives', 'You get their name and number before they leave. Most fixes happen right there.'],
                ['Heavy work goes to Mega Garage', 'Engine, body, PCB jobs: photo job-card, free pickup, updates, and doorstep return.'],
                ['Pay after, covered for 30 days', 'Digital invoice on WhatsApp. Same fault again? We redo it free of labour.'],
              ].map(([h, p], i) => (
                <Reveal as="li" key={h} delay={i * 0.06} className="how__step">
                  <span className="how__n num">{i + 1}</span>
                  <div>
                    <h3>{h}</h3>
                    <p>{p}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
            <Link to="/garage" className="link-u link-u--static">Inside the Mega Garage <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* MARKETPLACE ------------------------------------------------------- */}
      <section className="section" aria-labelledby="mkt-h">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow eyebrow--accent">Certified pre-owned</p>
              <h2 id="mkt-h">Refurbished by the people who repair them.</h2>
            </div>
            <p className="lede">Cars, two-wheelers, phones, laptops and appliances — inspected in our workshop, sold with a FixWow warranty and 7-day returns.</p>
          </div>

          <RevealGroup className="verts">
            <RevealItem>
              <Link to="/marketplace/cars" className="vert vert--big">
                <img src="https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1100&q=70" alt="" width="1100" height="733" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowCars</span>
                  <span className="vert__h">150-point checked cars, 6-month warranty</span>
                  <span className="vert__cta">Browse cars <ArrowUpRight size={18} /></span>
                </span>
              </Link>
            </RevealItem>
            <RevealItem>
              <Link to="/marketplace/bikes" className="vert">
                <img src="https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=70" alt="" width="800" height="533" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowBikes</span>
                  <span className="vert__h">80-point inspected two-wheelers</span>
                  <span className="vert__cta">Browse bikes <ArrowUpRight size={18} /></span>
                </span>
              </Link>
            </RevealItem>
            <RevealItem>
              <Link to="/marketplace/electronics" className="vert">
                <img src="https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=70" alt="" width="800" height="533" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowTronics</span>
                  <span className="vert__h">Phones, laptops & appliances</span>
                  <span className="vert__cta">Browse electronics <ArrowUpRight size={18} /></span>
                </span>
              </Link>
            </RevealItem>
          </RevealGroup>

          <div className="pgrid home__products">
            {listings.loading
              ? Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)
              : featured.map((p) => <ProductCard key={p.id} product={p} seller={listings.data.sellers.find((s) => s.id === p.seller_id)} />)}
          </div>
          <div className="home__more">
            <Link to="/marketplace" className="btn btn--ghost">See everything in the marketplace <ArrowRight size={16} className="arrow" /></Link>
          </div>
        </div>
      </section>

      {/* GUARANTEES -------------------------------------------------------- */}
      <section className="section section--alt" aria-labelledby="g-h">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow eyebrow--accent">The FixWow difference</p>
              <h2 id="g-h">Promises we can actually keep.</h2>
            </div>
            <p className="lede">No “best in India” claims. Just how we work, written down — and in our <Link to="/terms" className="link-u link-u--static">terms</Link>.</p>
          </div>
          <RevealGroup as="dl" className="promises">
            {GUARANTEES.map(([h, p], i) => (
              <RevealItem key={h} className="promise">
                <dt>
                  <span className="promise__n num">{String(i + 1).padStart(2, '0')}</span>
                  {h}
                </dt>
                <dd>{p}</dd>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* CITIES ------------------------------------------------------------- */}
      <section className="section" aria-labelledby="c-h">
        <div className="container cities">
          <div>
            <p className="eyebrow eyebrow--accent">{t('city.state')}</p>
            <h2 id="c-h" className="display">Karnataka, city by city.</h2>
            <p className="lede">
              Live in {LIVE_CITIES.map((c) => c.name).join(', ')} today. The rest of Karnataka is next, then the rest of India. Your city not live yet? Join its waitlist and we’ll tell you the day we start.
            </p>
          </div>
          <RevealGroup as="ul" className="cities__list" role="list" stagger={0.04}>
            {ALL_CITIES.map((c) => (
              <RevealItem as="li" key={c.slug}>
                <Link to={`/in/${c.slug}`} className="cityrow">
                  <span className="cityrow__name">{cityName(c, lang)}</span>
                  <span className={`cityrow__status ${c.status === 'live' ? 'is-live' : ''}`}>
                    <span className={`dot ${c.status === 'live' ? 'dot--live' : 'dot--soon'}`} />
                    {c.status === 'live' ? t('city.live') : t('city.soon')}
                  </span>
                </Link>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      {/* PARTNER BAND ------------------------------------------------------- */}
      <section className="section section--inverse partnerband" aria-labelledby="p-h">
        <div className="container partnerband__grid">
          <div>
            <p className="eyebrow">For technicians, garages & dealers</p>
            <h2 id="p-h" className="display">Jobs in your locality. Zero joining fee.</h2>
          </div>
          <div className="partnerband__side">
            <p>Electricians, mechanics, plumbers, painters, AC technicians and workshop owners across Karnataka — we bring the customers and handle the scheduling, you do the work you’re good at.</p>
            <div className="partnerband__ctas">
              <Link to="/partner" className="btn btn--primary btn--lg">Partner with FixWow <ArrowRight size={18} className="arrow" /></Link>
              <Link to="/seller/dashboard" className="btn btn--ghost btn--lg">Sell on the marketplace</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
