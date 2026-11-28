import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, useReducedMotion } from 'motion/react';
import { ArrowRight, ArrowUpRight, MessageCircle, Clock } from 'lucide-react';
import SplitText from '../components/motion/SplitText';
import RotatingWord from '../components/motion/RotatingWord';
import { Reveal, RevealGroup, RevealItem } from '../components/motion/Reveal';
import Marquee from '../components/motion/Marquee';
import Magnetic from '../components/motion/Magnetic';
import Scramble from '../components/motion/Scramble';
import ScrollHighlight from '../components/motion/ScrollHighlight';
import VelocityMarquee from '../components/motion/VelocityMarquee';
import HorizontalScroll from '../components/motion/HorizontalScroll';
import PinnedStats from '../components/motion/PinnedStats';
import ImageReveal from '../components/motion/ImageReveal';
import DrawIcon from '../components/motion/DrawIcon';
import Tilt from '../components/motion/Tilt';
import Accordion from '../components/motion/Accordion';
import { introDelay } from '../components/motion/motionState';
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

const MANIFESTO =
  'Most households lose a day to every repair: finding someone, haggling, waiting, and hoping it holds. We publish the price, send a verified technician in a two-hour window, and take payment only once the job is done and tested.';

const STEPS = [
  ['book', 'Book in under a minute', 'Pick the job, your pincode and a 2-hour window. No login, no advance payment.'],
  ['tech', 'A verified technician arrives', 'You get their name and number before they leave. Most fixes happen right there.'],
  ['garage', 'Heavy work goes to Mega Garage', 'Engine, body, PCB jobs: photo job-card, free pickup, updates, and doorstep return.'],
  ['shield', 'Pay after, covered for 30 days', 'Digital invoice on WhatsApp. Same fault again? We redo it free of labour.'],
];

const FAQS = [
  ['Do I pay anything upfront?', 'No. You pay once the work is done and tested — by UPI, card or cash. There is no advance and no login needed to book.'],
  ['How is the price decided?', 'Every job is on our public rate card, and that is the number you see at checkout. If spares are needed, they are quoted and approved by you before anything is fitted.'],
  ['What if the same problem comes back?', 'Every job carries a 30-day rework guarantee. If the same fault returns within 30 days, we fix it again at no labour cost.'],
  ['What happens with bigger jobs?', 'Work that needs lifts, booths or diagnostic benches goes to our Mega Garage in Chokkana Halli, with free pickup and drop in live zones and photo updates along the way.'],
  ['Can I cancel or move my slot?', 'Yes. Cancellation is free up to 2 hours before your slot. Message us on WhatsApp or call and we’ll move it.'],
  ['When can I reach a person?', 'Our team answers phone and WhatsApp from 7 AM to 10 PM. Roadside breakdown help runs 24×7.'],
];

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
  const intro = introDelay();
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
            <motion.p className="hero__kicker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: intro }}>
              <span className={`dot ${live ? 'dot--live' : 'dot--soon'}`} aria-hidden="true" />
              {live ? t('city.liveIn', { city: cityName(city, lang) }) : t('city.soonIn', { city: cityName(city, lang) })}
              {live && <span className="hero__kicker-sep">·</span>}
              {live && <span>{t('city.zones', { n: city.zones.length })}</span>}
            </motion.p>

            <SplitText
              as="h1"
              className="hero__title"
              mode="chars"
              trigger="mount"
              delay={intro + 0.05}
              label={`${t('hero.fix')} ${words[0]} ${t('hero.line2')}`}
              lines={[[t('hero.fix'), <RotatingWord key="rw" words={words} className="hero__word" />], t('hero.line2')]}
            />

            <Reveal delay={intro + 0.45}>
              <p className="hero__sub">{t('hero.sub')}</p>
            </Reveal>

            {live ? (
              <Reveal delay={intro + 0.55} className="hero__quick">
                <p className="hero__quick-label">{t('hero.quick')}</p>
                <div className="chip-row">
                  {HERO_WORDS.map((w) => {
                    const s = getService(w.serviceId);
                    return (
                      <button key={w.serviceId} className="chip" data-cursor="Book" onClick={() => openBooking({ serviceId: w.serviceId })}>
                        <span>{lang === 'kn' ? w.wordKn : w.word.charAt(0).toUpperCase() + w.word.slice(1)}</span>
                        <span className="chip__count">{inr(s.price)}</span>
                      </button>
                    );
                  })}
                </div>
              </Reveal>
            ) : (
              <Reveal delay={intro + 0.55} className="hero__quick">
                <p className="hero__soon">{t('hero.soon', { city: cityName(city, lang) })}</p>
                <WaitlistForm city={city} />
              </Reveal>
            )}

            <Reveal delay={intro + 0.65} className="hero__ctas">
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

          <motion.figure className="hero__media" initial={reduce ? false : { clipPath: 'inset(100% 0% 0% 0%)' }} animate={{ clipPath: 'inset(0% 0% 0% 0%)' }} transition={{ duration: 1.2, ease: [0.76, 0, 0.24, 1], delay: intro + 0.1 }}>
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
              <Scramble className="num" text={inr(LOWEST_VISIT_PRICE)} duration={1100} />
              <span>visits from · pay after</span>
            </div>
          </motion.figure>
        </div>

      </section>

      <Marquee items={marqueeItems} label="Areas and brands we serve" speed={70} />

      {/* MANIFESTO ---------------------------------------------------------- */}
      <section className="section manifesto" aria-labelledby="man-h">
        <div className="container manifesto__grid">
          <p className="eyebrow eyebrow--accent" id="man-h"><Scramble text="Why FixWow exists" /></p>
          <ScrollHighlight className="manifesto__text" text={MANIFESTO} />
        </div>
      </section>

      {/* SERVICES INDEX ---------------------------------------------------- */}
      <section className="section" aria-labelledby="svc-h">
        <div className="container svcidx">
          <div className="svcidx__aside">
            <p className="eyebrow eyebrow--accent"><Scramble text="What we fix" /></p>
            <SplitText as="h2" id="svc-h" className="display" text="Eight trades. One rate card." />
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
                  <Link to={`/services/${c.id}`} className="svcrow" data-cursor="View">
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

      <VelocityMarquee items={serviceCategories.map((c) => c.shortName)} label="Trades we cover" />

      {/* HOW IT WORKS: pinned horizontal track on desktop, stack on mobile -------- */}
      <section className="section--alt how" aria-labelledby="how-h">
        <HorizontalScroll
          label="How it works"
          head={
            <div className="container how__head">
              <p className="eyebrow eyebrow--accent"><Scramble text="How it works" /></p>
              <SplitText as="h2" id="how-h" className="display" text="Small job? Fixed at your door. Big job? We take it to the garage." />
            </div>
          }
        >
          <ImageReveal className="how__media">
            <img src={`${BASE}img/workshop-1280.webp`} srcSet={`${BASE}img/workshop-720.webp 720w, ${BASE}img/workshop-1280.webp 1280w`} sizes="(min-width: 960px) 45vw, 100vw" width="1280" height="714" loading="lazy" decoding="async" alt="Technicians working on cars on hydraulic lifts in a service workshop" />
          </ImageReveal>
          {STEPS.map(([icon, h, p], i) => (
            <article key={h} className="how__card">
              <div className="how__card-top">
                <span className="how__n num">0{i + 1}</span>
                <DrawIcon name={icon} size={56} delay={0.1} />
              </div>
              <div>
                <h3>{h}</h3>
                <p>{p}</p>
              </div>
            </article>
          ))}
          <Link to="/garage" className="how__card how__card--link" data-cursor="View">
            <span className="how__n num">→</span>
            <span className="how__link-h">Inside the Mega Garage <ArrowUpRight size={22} className="svcrow__arrow" /></span>
          </Link>
        </HorizontalScroll>
      </section>

      <section aria-labelledby="num-h">
        <PinnedStats
          eyebrow="By the numbers"
          title={<SplitText as="h2" id="num-h" text="Small promises, kept every day." />}
          items={[
            { label: 'Starting visit price, pay after', to: LOWEST_VISIT_PRICE, prefix: '₹' },
            { label: 'Day rework guarantee on every job', to: companyInfo.policy.reworkDays },
            { label: 'Zones live in Bengaluru', to: getCity('bengaluru').zones.length },
            { label: 'Karnataka cities on our map', to: ALL_CITIES.length },
          ]}
        />
      </section>

      {/* MARKETPLACE ------------------------------------------------------- */}
      <section className="section" aria-labelledby="mkt-h">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow eyebrow--accent"><Scramble text="Certified pre-owned" /></p>
              <SplitText as="h2" id="mkt-h" text="Refurbished by the people who repair them." />
            </div>
            <p className="lede">Cars, two-wheelers, phones, laptops and appliances — inspected in our workshop, sold with a FixWow warranty and 7-day returns.</p>
          </div>

          <RevealGroup className="verts">
            <RevealItem>
              <Tilt>
              <Link to="/marketplace/cars" className="vert vert--big" data-cursor="View">
                <img src="https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1100&q=70" alt="" width="1100" height="733" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowCars</span>
                  <span className="vert__h">150-point checked cars, 6-month warranty</span>
                  <span className="vert__cta">Browse cars <ArrowUpRight size={18} /></span>
                </span>
              </Link>
              </Tilt>
            </RevealItem>
            <RevealItem>
              <Tilt>
              <Link to="/marketplace/bikes" className="vert" data-cursor="View">
                <img src="https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=70" alt="" width="800" height="533" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowBikes</span>
                  <span className="vert__h">80-point inspected two-wheelers</span>
                  <span className="vert__cta">Browse bikes <ArrowUpRight size={18} /></span>
                </span>
              </Link>
              </Tilt>
            </RevealItem>
            <RevealItem>
              <Tilt>
              <Link to="/marketplace/electronics" className="vert" data-cursor="View">
                <img src="https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=70" alt="" width="800" height="533" loading="lazy" decoding="async" />
                <span className="vert__body">
                  <span className="vert__k">WowTronics</span>
                  <span className="vert__h">Phones, laptops & appliances</span>
                  <span className="vert__cta">Browse electronics <ArrowUpRight size={18} /></span>
                </span>
              </Link>
              </Tilt>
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
              <p className="eyebrow eyebrow--accent"><Scramble text="The FixWow difference" /></p>
              <SplitText as="h2" id="g-h" text="Promises we can actually keep." />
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

      {/* FAQ ---------------------------------------------------------------- */}
      <section className="section section--alt" aria-labelledby="faq-h">
        <div className="container faq">
          <div className="faq__aside">
            <p className="eyebrow eyebrow--accent"><Scramble text="Questions" /></p>
            <SplitText as="h2" id="faq-h" className="display" text="Before you book." />
            <p className="lede">Still unsure? <a className="link-u link-u--static" href={waLink('Hi FixWow, I have a question before booking.')} target="_blank" rel="noreferrer">Ask us on WhatsApp <ArrowRight size={16} /></a></p>
          </div>
          <Accordion items={FAQS} />
        </div>
      </section>

      {/* CITIES ------------------------------------------------------------- */}
      <section className="section" aria-labelledby="c-h">
        <div className="container cities">
          <div>
            <p className="eyebrow eyebrow--accent">{t('city.state')}</p>
            <SplitText as="h2" id="c-h" className="display" text="Karnataka, city by city." />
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
            <SplitText as="h2" id="p-h" className="display" text="Jobs in your locality. Zero joining fee." />
          </div>
          <div className="partnerband__side">
            <p>Electricians, mechanics, plumbers, painters, AC technicians and workshop owners across Karnataka — we bring the customers and handle the scheduling, you do the work you’re good at.</p>
            <div className="partnerband__ctas">
              <Magnetic><Link to="/partner" className="btn btn--primary btn--lg">Partner with FixWow <ArrowRight size={18} className="arrow" /></Link></Magnetic>
              <Link to="/seller/dashboard" className="btn btn--ghost btn--lg">Sell on the marketplace</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
