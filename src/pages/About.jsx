import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import { companyInfo } from '../data/companyInfo';
import { serviceCategories, ALL_SERVICES, LOWEST_VISIT_PRICE } from '../data/servicesData';
import { ALL_CITIES, LIVE_CITIES } from '../data/cities';
import { inr } from '../lib/format';
import './pages.css';

const BASE = import.meta.env.BASE_URL;

export default function About() {
  usePageMeta('About FixWow', 'FixWow is a doorstep repair, home services and certified refurbished marketplace company headquartered in Chokkana Halli, Bengaluru, expanding across Karnataka.');
  return (
    <>
      <header className="page-head">
        <div className="container page-head__grid">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">About</li></ol>
            <h1>Repairs, done the way we’d want them done at home.</h1>
          </div>
          <p className="lede">FixWow is a doorstep repair and home services company from Chokkana Halli, Bengaluru. We fix vehicles, appliances and homes — and we refurbish and resell what can be saved.</p>
        </div>
      </header>

      <section className="section">
        <div className="container split">
          <Reveal>
            <img src={`${BASE}img/workshop-1280.webp`} width="1280" height="714" loading="lazy" decoding="async" alt="FixWow-style service workshop with cars on lifts" style={{ borderRadius: 14, aspectRatio: '4 / 3', objectFit: 'cover', width: '100%' }} />
          </Reveal>
          <div className="prose">
            <h2 style={{ marginTop: 0 }}>What we do</h2>
            <p>Most households lose a day to every repair: finding someone, haggling, waiting, and hoping it holds. We publish a rate card, send a verified technician in a two-hour window, and take payment only once the job is done.</p>
            <ul>
              <li><strong>Doorstep services</strong> across {serviceCategories.length} trades — {serviceCategories.map((c) => c.shortName.toLowerCase()).join(', ')}.</li>
              <li><strong>Mega Garage</strong> at our HQ for work that needs lifts, booths and diagnostic benches — with free pickup and drop.</li>
              <li><strong>WowCars, WowBikes and WowTronics</strong> — pre-owned vehicles and electronics, inspected and sold with a FixWow warranty.</li>
              <li><strong>Genuine spares and tools</strong> for technicians and DIY customers.</li>
              <li><strong>A partner network</strong> of independent technicians, workshops and dealers who get jobs through FixWow.</li>
            </ul>
            <h2>Where we are</h2>
            <p>We’re live in {LIVE_CITIES.map((c) => c.name).join(', ')} and are opening across Karnataka next — {ALL_CITIES.filter((c) => c.status !== 'live').map((c) => c.name).join(', ')}. After Karnataka, the rest of India.</p>
            <p>Head office: {companyInfo.address.fullAddress}.</p>
          </div>
        </div>
        <div className="container">
          <div className="numbers">
            <div><p className="num">{ALL_SERVICES.length}</p><p>services on the public rate card</p></div>
            <div><p className="num">{inr(LOWEST_VISIT_PRICE)}</p><p>lowest visit price, pay after</p></div>
            <div><p className="num">{companyInfo.policy.reworkDays}</p><p>day rework guarantee</p></div>
            <div><p className="num">{ALL_CITIES.length}</p><p>Karnataka cities on our map</p></div>
          </div>
        </div>
      </section>

      <section className="section section--inverse">
        <div className="container svc-cta" style={{ display: 'grid', gap: 24 }}>
          <h2 className="display">Want to work with us?</h2>
          <div className="cta-row">
            <Link to="/partner" className="btn btn--primary btn--lg">Become a partner <ArrowRight size={18} className="arrow" /></Link>
            <Link to="/contact" className="btn btn--ghost btn--lg">Contact the team</Link>
          </div>
        </div>
      </section>
    </>
  );
}
