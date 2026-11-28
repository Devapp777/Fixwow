import { Link } from 'react-router-dom';
import { ArrowRight, Phone, Home, Building2, Check, MapPin } from 'lucide-react';
import { Reveal, RevealGroup, RevealItem } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import { useApp } from '../context/AppContext';
import { companyInfo } from '../data/companyInfo';
import { getService } from '../data/servicesData';
import { inr } from '../lib/format';
import './pages.css';
import './garage.css';
import SplitText from '../components/motion/SplitText';
import ImageReveal from '../components/motion/ImageReveal';

const BASE = import.meta.env.BASE_URL;

const TRACKS = [
  {
    icon: Home,
    k: 'Track 1',
    h: 'Fixed at your door',
    p: 'Routine servicing and quick fixes. The technician arrives with a full kit and genuine spares.',
    steps: [
      ['Arrives in your window', 'Two-hour slot, technician’s name and number shared in advance.'],
      ['Repair in front of you', 'Oil change, punctures, tap leaks, AC jet wash, MCB faults — done on the spot.'],
      ['Tested, invoiced, guaranteed', 'Digital invoice on WhatsApp and the 30-day rework guarantee.'],
    ],
  },
  {
    icon: Building2,
    k: 'Track 2',
    h: 'Taken to the Mega Garage',
    p: 'Engine overhauls, accident repairs, PCB rebuilds — jobs that need lifts, booths and benches.',
    steps: [
      ['Inspection & safe pickup', 'Photo job-card at your door, written estimate, then pickup.'],
      ['Precision work in our bays', 'Hydraulic lifts, scan tools, lathe and a paint booth, run by senior specialists.'],
      ['40-point check & return', 'Quality check, then delivered back to your door. Pickup and drop are free in live zones.'],
    ],
  },
];

const CAPS = [
  ['Automobile bays — cars & bikes', 'Hydraulic lifts, computerised wheel alignment, engine overhaul bays and a heated paint booth.', ['Engine & transmission overhauls', 'Chassis & frame straightening', 'Scratch removal & paint booth', 'OBD-II computerised diagnostics']],
  ['Electronics & appliance lab', 'Chip-level benches for inverter AC boards, fridge compressors and smart TVs.', ['Inverter PCB micro-soldering', 'Compressor brazing & vacuuming', 'Washer drum & bearing extraction', 'TV panel & backlight rebuilds']],
  ['Machining & rewinding shop', 'Lathe turning, drill boring, pipe bending and motor rewinding.', ['Motor & pump armature rewinding', 'Precision lathe turning', 'High-pressure hose crimping', 'OEM spare calibration']],
];

export default function Garage() {
  const { openBooking } = useApp();
  usePageMeta('Mega Garage & workshop', 'FixWow Mega Garage in Chokkana Halli, Bengaluru: free pickup and drop for major car, bike, appliance and electronics repairs, with photo updates and a 40-point quality check.');
  const insp = getService('garage-inspection-pickup');
  return (
    <>
      <header className="page-head">
        <div className="container page-head__grid">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">Mega Garage</li></ol>
            <SplitText as="h1" text="At your door, or in our garage." />
          </div>
          <div>
            <p className="lede">Minor job? We fix it where it stands. Major job? We pick it up, repair it in our Chokkana Halli workshop, and bring it back. You never drive to a service centre.</p>
            <div className="cta-row" style={{ marginTop: 20 }}>
              <button className="btn btn--primary" onClick={() => openBooking({ serviceId: insp.id })}>Book inspection & pickup · {inr(insp.price)} <ArrowRight size={16} className="arrow" /></button>
              <a className="btn btn--ghost" href={companyInfo.phoneHref}><Phone size={16} /> Garage helpdesk</a>
            </div>
          </div>
        </div>
      </header>

      <section className="section">
        <div className="container gtracks">
          {TRACKS.map((tr) => (
            <Reveal key={tr.k} className="gtrack">
              <p className="eyebrow eyebrow--accent"><tr.icon size={14} /> {tr.k}</p>
              <h2>{tr.h}</h2>
              <p className="muted">{tr.p}</p>
              <ol role="list" className="gtrack__steps">
                {tr.steps.map(([h, p], i) => (
                  <li key={h}><span className="num">{i + 1}</span><div><strong>{h}</strong><p>{p}</p></div></li>
                ))}
              </ol>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section section--alt">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow eyebrow--accent">Inside the workshop</p>
              <SplitText as="h2" text="What the Mega Garage can do." />
            </div>
            <p className="lede">Our central hub at Chokkana Halli, plus certified partner workshops for overflow.</p>
          </div>
          <ImageReveal className="gimg">
            <img src={`${BASE}img/workshop-1280.webp`} srcSet={`${BASE}img/workshop-720.webp 720w, ${BASE}img/workshop-1280.webp 1280w`} sizes="100vw" width="1280" height="714" loading="lazy" decoding="async" alt="Service bays with hydraulic lifts and diagnostic equipment" />
          </ImageReveal>
          <RevealGroup className="gcaps">
            {CAPS.map(([h, p, list], i) => (
              <RevealItem key={h} className="gcap">
                <span className="num gcap__n">{String(i + 1).padStart(2, '0')}</span>
                <h3>{h}</h3>
                <p className="muted">{p}</p>
                <ul role="list">{list.map((x) => <li key={x}><Check size={14} /> {x}</li>)}</ul>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <section className="section">
        <div className="container split">
          <div>
            <p className="eyebrow eyebrow--accent"><MapPin size={14} /> Flagship workshop</p>
            <SplitText as="h2" className="display" style={{ marginTop: 12 }} text="FixWow Central Garage" />
          </div>
          <div className="stack">
            <p className="lede">{companyInfo.address.fullAddress}. Walk in with your vehicle, or call for free pickup or a flatbed tow.</p>
            <div className="cta-row">
              <button className="btn btn--dark" onClick={() => openBooking({ serviceId: 'garage-major-repair' })}>Schedule garage pickup <ArrowRight size={16} className="arrow" /></button>
              <a className="btn btn--ghost" href={companyInfo.mapUrl} target="_blank" rel="noreferrer">Directions</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
