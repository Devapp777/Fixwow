import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Wrench, Building2, Store } from 'lucide-react';
import LeadModal from '../components/market/LeadModal';
import { Reveal, RevealGroup, RevealItem } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import { ALL_CITIES } from '../data/cities';
import { companyInfo } from '../data/companyInfo';
import './pages.css';
import './partner.css';
import SplitText from '../components/motion/SplitText';

const TYPES = [
  { id: 'Skilled technician', icon: Wrench, h: 'Technicians', p: 'Electricians, mechanics, plumbers, AC and appliance technicians, painters, cleaners.' },
  { id: 'Service centre / garage', icon: Building2, h: 'Service centres & garages', p: 'Take overflow and specialist jobs from FixWow on a revenue-share basis.' },
  { id: 'Dealer / seller', icon: Store, h: 'Dealers & sellers', p: 'List pre-owned cars, bikes and electronics on WowCars, WowBikes and WowTronics.' },
];

const PROPS = ['Zero registration fee', 'Jobs in your own locality', 'Training and support from the FixWow team', 'Brand visibility and uniforms', 'Choose your own working hours', 'Grow with us as we open new cities'];

export default function Partner() {
  usePageMeta('Partner with FixWow', 'Join the FixWow partner network as a technician, service centre or dealer. Zero registration fee, jobs in your locality, across Karnataka.');
  const [open, setOpen] = useState(null);
  return (
    <>
      <header className="page-head">
        <div className="container page-head__grid">
          <div>
            <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">Partner with us</li></ol>
            <SplitText as="h1" text="Your skills. Our customers." />
          </div>
          <div>
            <p className="lede">We find the customers, schedule the jobs and collect the reviews. You do great work and grow a steady income — in Bengaluru today, across Karnataka next.</p>
            <div className="cta-row" style={{ marginTop: 20 }}>
              <button className="btn btn--primary btn--lg" onClick={() => setOpen(TYPES[0].id)}>Register as a partner <ArrowRight size={18} className="arrow" /></button>
              <Link className="btn btn--ghost btn--lg" to="/seller/dashboard">Seller hub</Link>
            </div>
          </div>
        </div>
      </header>

      <section className="section">
        <div className="container">
          <RevealGroup className="ptypes">
            {TYPES.map((t) => (
              <RevealItem key={t.id} className="ptype">
                <t.icon size={24} aria-hidden="true" />
                <h2>{t.h}</h2>
                <p className="muted">{t.p}</p>
                <button className="link-u link-u--static" onClick={() => setOpen(t.id)}>Apply as {t.h.toLowerCase()} <ArrowRight size={15} /></button>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </section>

      <section className="section section--alt">
        <div className="container split">
          <div>
            <p className="eyebrow eyebrow--accent">What you get</p>
            <SplitText as="h2" className="display" style={{ marginTop: 12 }} text="Built for people who fix things for a living." />
          </div>
          <ul className="pprops" role="list">
            {PROPS.map((p) => <li key={p}><Check size={18} /> {p}</li>)}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><div><p className="eyebrow eyebrow--accent">How it works</p><SplitText as="h2" text="Three steps to your first job." /></div></div>
          <ol className="psteps" role="list">
            {[['Register', 'Two-minute form. No fee, no paperwork upfront.'], ['Verify', 'A partner manager calls within 24 hours for ID, skills check and a short orientation.'], ['Get jobs', 'Accept jobs near you on WhatsApp. Build ratings, earn more.']].map(([h, p], i) => (
              <Reveal as="li" key={h} delay={i * 0.08}><span className="num">{String(i + 1).padStart(2, '0')}</span><h3>{h}</h3><p className="muted">{p}</p></Reveal>
            ))}
          </ol>
          <p className="muted" style={{ marginTop: 24 }}>Questions? Email <a className="link-u link-u--static" href={`mailto:${companyInfo.partnerEmail}`}>{companyInfo.partnerEmail}</a> or call {companyInfo.phone}.</p>
        </div>
      </section>

      <LeadModal
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        type="partner"
        eyebrow="Partner onboarding"
        title="Join the FixWow partner network"
        fields={[
          { name: 'partnerType', label: 'I am a', type: 'select', options: TYPES.map((t) => t.id), default: open || TYPES[0].id },
          { name: 'name', label: 'Full name', required: true, half: true },
          { name: 'phone', label: 'Mobile (WhatsApp)', type: 'tel', half: true },
          { name: 'trade', label: 'Skill / specialisation', type: 'select', options: ['Bike & two-wheeler mechanic', 'Car repair & maintenance', 'Electrician & house wiring', 'AC & appliance repair', 'Plumbing', 'Carpentry & painting', 'Deep cleaning', 'Masonry & tiling', 'Gardening', 'Pre-owned vehicle dealer', 'Electronics dealer'], half: true },
          { name: 'experience', label: 'Experience', type: 'select', options: ['Less than 1 year', '1–3 years', '3–5 years', '5–10 years', '10+ years'], half: true },
          { name: 'city', label: 'City', type: 'select', options: ALL_CITIES.map((c) => c.name), half: true },
          { name: 'locality', label: 'Locality / pincode', required: true, half: true },
        ]}
        submitLabel="Submit application"
        successTitle="Application received"
        successText="A partner manager will call you within 24 hours to complete verification."
      />
    </>
  );
}
