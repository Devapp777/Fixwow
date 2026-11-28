import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Check, ShieldCheck, Car, Gauge, FileText, ArrowRight } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import Modal from '../components/ui/Modal';
import ProductCard from '../components/market/ProductCard';
import LeadModal from '../components/market/LeadModal';
import EmptyState from '../components/ui/EmptyState';
import { CardSkeleton } from '../components/ui/Skeleton';
import { Reveal } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import useMarket from '../lib/useMarket';
import { WOW_CARS_BRANDS, WOW_CARS_BODY_TYPES, WOW_CARS_BUDGETS } from '../data/marketplaceData';
import { inr, inrCompact } from '../lib/format';
import './pages.css';
import './vertical.css';
import SplitText from '../components/motion/SplitText';

const BASE = import.meta.env.BASE_URL;
const BUDGET_TEST = {
  'Under ₹5 Lakh': (p) => p < 500000,
  '₹5 - 8 Lakh': (p) => p >= 500000 && p <= 800000,
  '₹8 - 12 Lakh': (p) => p > 800000 && p <= 1200000,
  'Above ₹12 Lakh': (p) => p > 1200000,
};
// Indicative valuation model — base values per brand (₹). Replace with real pricing data.
const VAL_BASE = { 'Maruti Suzuki': 480000, Hyundai: 620000, 'Tata Motors': 580000, Toyota: 950000, Mahindra: 700000, Kia: 850000, Honda: 680000, Volkswagen: 600000 };

const TODAY = new Date().toISOString().slice(0, 10);

export default function MarketCars() {
  usePageMeta('WowCars — certified pre-owned cars', 'Certified pre-owned cars with a 150-point inspection, 6-month engine & gearbox warranty, doorstep test drives and RC transfer. Live in Bengaluru.');
  const { items, loading, sellerOf } = useMarket('wow-cars');
  const [f, setF] = useState({ q: '', body: 'All Types', brand: 'All Brands', budget: 'All Budgets', fuel: 'All', trans: 'All', sort: 'recommended' });
  const [report, setReport] = useState(null);
  const [drive, setDrive] = useState(null);
  const [lead, setLead] = useState(null); // 'finance' | 'valuation'

  const shown = useMemo(() => {
    const q = f.q.toLowerCase().trim();
    const list = items.filter((c) => {
      if (f.body !== 'All Types' && c.bodyType !== f.body) return false;
      if (f.brand !== 'All Brands' && c.brand !== f.brand) return false;
      if (f.fuel !== 'All' && c.fuelType !== f.fuel) return false;
      if (f.trans !== 'All' && c.transmission !== f.trans) return false;
      if (BUDGET_TEST[f.budget] && !BUDGET_TEST[f.budget](c.price)) return false;
      if (q && ![c.title, c.brand, c.specs, c.color, c.rto].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
    const sorters = { 'price-low': (a, b) => a.price - b.price, 'price-high': (a, b) => b.price - a.price, 'score-high': (a, b) => (b.inspectionScore || 0) - (a.inspectionScore || 0), 'year-new': (a, b) => Number(b.year) - Number(a.year) };
    return sorters[f.sort] ? [...list].sort(sorters[f.sort]) : list;
  }, [items, f]);

  // EMI calculator
  const [loan, setLoan] = useState({ price: 600000, down: 100000, years: 5, rate: 9.5 });
  const principal = Math.max(0, loan.price - loan.down);
  const r = loan.rate / 1200;
  const n = loan.years * 12;
  const emi = principal > 0 && r > 0 ? Math.round((principal * r * (1 + r) ** n) / ((1 + r) ** n - 1)) : 0;
  const interest = Math.max(0, emi * n - principal);

  // Valuation
  const [val, setVal] = useState({ brand: 'Maruti Suzuki', year: '2021', km: '35000' });
  const [estimate, setEstimate] = useState(null);
  const calcVal = (e) => {
    e.preventDefault();
    const base = VAL_BASE[val.brand] || 500000;
    const est = base + (Number(val.year) - 2018) * 45000 + Math.max(0, (60000 - Number(val.km || 30000)) * 2);
    setEstimate({ low: Math.round(est * 0.94 / 1000) * 1000, high: Math.round(est * 1.05 / 1000) * 1000 });
  };

  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const active = f.q || f.body !== 'All Types' || f.brand !== 'All Brands' || f.budget !== 'All Budgets' || f.fuel !== 'All' || f.trans !== 'All';

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/marketplace">Buy & sell</Link></li><li aria-current="page">WowCars</li></ol>
          <div className="vhero">
            <div>
              <img className="vhero__logo" src={`${BASE}img/wowcars-logo.webp`} alt="WowCars — pre-owned cars you can trust" width="560" height="315" />
              <SplitText as="h1" text="Pre-owned cars, checked 150 ways." />
            </div>
            <div>
              <p className="lede">Single-owner cars, inspected at our garage, with a 6-month engine & gearbox warranty. Test drive at your door; we handle the RC transfer.</p>
              <ul className="vperks" role="list"><li><Check size={15} /> 7-day money back</li><li><Check size={15} /> Free doorstep test drive</li><li><Check size={15} /> RC transfer included</li></ul>
            </div>
          </div>
        </div>
      </header>

      <div className="container v-section">
        <div className="fbar">
          <div className="fbar__row">
            <div className="fbar__search">
              <Search size={18} />
              <input className="input" type="search" placeholder="Model, colour or RTO — Creta, Nexon, KA-04…" value={f.q} onChange={set('q')} aria-label="Search cars" />
            </div>
            <select className="input fbar__select" value={f.brand} onChange={set('brand')} aria-label="Brand">{WOW_CARS_BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
            <select className="input fbar__select" value={f.budget} onChange={set('budget')} aria-label="Budget">{WOW_CARS_BUDGETS.map((b) => <option key={b}>{b}</option>)}</select>
            <select className="input fbar__select" value={f.sort} onChange={set('sort')} aria-label="Sort by">
              <option value="recommended">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="score-high">Inspection score</option><option value="year-new">Newest first</option>
            </select>
          </div>
          <div className="fbar__group"><span className="fbar__label">Body</span><Tabs scroll size="sm" label="Body type" value={f.body} onChange={set('body')} items={WOW_CARS_BODY_TYPES.map((b) => ({ id: b, label: b === 'All Types' ? 'All' : b }))} /></div>
          <div className="fbar__row">
            <div className="fbar__group"><span className="fbar__label">Fuel</span><Tabs size="sm" label="Fuel" value={f.fuel} onChange={set('fuel')} items={['All', 'Petrol', 'Diesel'].map((x) => ({ id: x, label: x }))} /></div>
            <div className="fbar__group"><span className="fbar__label">Gearbox</span><Tabs size="sm" label="Transmission" value={f.trans} onChange={set('trans')} items={['All', 'Manual', 'Automatic'].map((x) => ({ id: x, label: x }))} /></div>
          </div>
        </div>

        <div className="v-results-head">
          <SplitText as="h2" text="Cars in Bengaluru" />
          <span className="fbar__count" aria-live="polite">{loading ? 'Loading…' : `${shown.length} of ${items.length}`}</span>
        </div>
        {loading ? (
          <div className="pgrid">{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}</div>
        ) : shown.length ? (
          <div className="pgrid">
            {shown.map((c) => (
              <ProductCard
                key={c.id}
                product={c}
                seller={sellerOf(c)}
                priceFormat={inrCompact}
                actions={
                  <>
                    <button onClick={() => setDrive(c)}>Book test drive</button>
                    <button onClick={() => setReport(c)}>150-pt report ({c.inspectionScore}/100)</button>
                    {c.emi && <span className="muted">EMI from ₹{c.emi}/mo</span>}
                  </>
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Car size={28} />} title="No cars match these filters" action={active && <button className="btn btn--ghost" onClick={() => setF({ q: '', body: 'All Types', brand: 'All Brands', budget: 'All Budgets', fuel: 'All', trans: 'All', sort: f.sort })}>Clear filters</button>}>New cars are added every week — or tell us what you’re looking for on WhatsApp.</EmptyState>
        )}
      </div>

      <section className="section section--alt">
        <div className="container v-tools">
          <Reveal className="v-tool">
            <p className="eyebrow eyebrow--accent">Car loan</p>
            <SplitText as="h2" text="What will the EMI be?" />
            <div className="v-sliders">
              <Slider label="Car price" value={loan.price} min={100000} max={2500000} step={10000} format={inrCompact} onChange={(v) => setLoan({ ...loan, price: v, down: Math.min(loan.down, v) })} />
              <Slider label="Down payment" value={loan.down} min={0} max={loan.price} step={10000} format={inrCompact} onChange={(v) => setLoan({ ...loan, down: v })} />
              <Slider label="Interest rate" value={loan.rate} min={7} max={16} step={0.25} format={(v) => `${v}%`} onChange={(v) => setLoan({ ...loan, rate: v })} />
              <div className="field"><span className="field__label">Tenure</span><Tabs size="sm" label="Tenure" value={loan.years} onChange={(v) => setLoan({ ...loan, years: v })} items={[1, 2, 3, 4, 5, 6, 7].map((y) => ({ id: y, label: `${y} yr` }))} /></div>
            </div>
            <div className="v-result">
              <div><span>Monthly EMI</span><strong className="num">{inr(emi)}</strong></div>
              <div><span>Total interest</span><strong className="num">{inrCompact(interest)}</strong></div>
              <div><span>Loan amount</span><strong className="num">{inrCompact(principal)}</strong></div>
            </div>
            <p className="field__hint">Indicative only. Final rate depends on the lender and your credit profile.</p>
            <button className="btn btn--dark" onClick={() => setLead('finance')}>Talk to our finance desk <ArrowRight size={16} className="arrow" /></button>
          </Reveal>

          <Reveal className="v-tool" delay={0.08}>
            <p className="eyebrow eyebrow--accent">Selling your car?</p>
            <SplitText as="h2" text="Get an indicative price in 10 seconds." />
            <form className="form-grid" onSubmit={calcVal}>
              <div className="form-grid form-grid--2">
                <label className="field"><span className="field__label">Brand</span><select className="input" value={val.brand} onChange={(e) => setVal({ ...val, brand: e.target.value })}>{Object.keys(VAL_BASE).map((b) => <option key={b}>{b}</option>)}</select></label>
                <label className="field"><span className="field__label">Year</span><select className="input" value={val.year} onChange={(e) => setVal({ ...val, year: e.target.value })}>{['2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017', '2016'].map((y) => <option key={y}>{y}</option>)}</select></label>
              </div>
              <label className="field"><span className="field__label">Kilometres driven</span><input className="input" inputMode="numeric" value={val.km} onChange={(e) => setVal({ ...val, km: e.target.value.replace(/\D/g, '') })} /></label>
              <button className="btn btn--ghost" type="submit">Estimate</button>
            </form>
            {estimate && (
              <div className="v-result v-result--val" aria-live="polite">
                <div><span>Indicative range</span><strong className="num">{inrCompact(estimate.low)} – {inrCompact(estimate.high)}</strong></div>
                <p className="field__hint">Rough guide from brand, age and kilometres. A free doorstep inspection gives you a firm offer.</p>
                <button className="btn btn--primary" onClick={() => setLead('valuation')}>Get a firm offer</button>
              </div>
            )}
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div><p className="eyebrow eyebrow--accent">Why WowCars</p><SplitText as="h2" text="What every car comes with." /></div>
          </div>
          <dl className="promises">
            {[
              ['150-point inspection', 'Engine, gearbox, chassis, electricals, AC and paperwork — checked at our garage.'],
              ['6-month warranty', 'Engine and gearbox covered for 6 months, serviced by FixWow.'],
              ['7-day money back', 'Not what you expected? Return it within 7 days.'],
              ['Doorstep test drive', 'We bring the car to you, at a time you pick.'],
              ['RC transfer handled', 'Ownership and insurance transfer done for you.'],
              ['No hidden fees', 'The listed price is the price. Documentation included.'],
            ].map(([h, p], i) => (
              <div key={h} className="promise"><dt><span className="promise__n num">{String(i + 1).padStart(2, '0')}</span>{h}</dt><dd>{p}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <Modal open={Boolean(report)} onClose={() => setReport(null)} eyebrow="Certified inspection report" title={report ? report.title : ''} size="lg" footer={report && <button className="btn btn--primary" onClick={() => { const c = report; setReport(null); setDrive(c); }}>Book a test drive for this car</button>}>
        {report && (
          <div className="insp">
            <div className="insp__score">
              <span className="num">{report.inspectionScore}</span><small>/100</small>
              <div>
                <p><strong>Passed all mandatory safety checks</strong></p>
                <p className="muted">{report.owner} · {report.km} · {report.fuelType} {report.transmission} · {report.rto}</p>
                <p className="muted">Insurance: {report.insurance} · Mileage {report.mileage}</p>
              </div>
            </div>
            <div className="insp__grid">
              {[
                [Car, 'Engine & transmission', ['Compression & noise normal', 'No fluid leaks', 'Clutch & shifting smooth']],
                [ShieldCheck, 'Chassis & structure', ['No frame damage', 'Pillars, apron & floor intact', 'No flood damage']],
                [Gauge, 'Brakes, tyres & suspension', ['Brake pads > 80% life', 'Tyre tread healthy', 'Shocks & bushes OK']],
                [FileText, 'Electricals, AC & papers', ['AC cooling optimal', 'Clear title, owner verified', 'Valid insurance']],
              ].map(([Icon, h, list]) => (
                <div key={h} className="insp__cat">
                  <p className="insp__h"><Icon size={16} /> {h}</p>
                  <ul role="list">{list.map((x) => <li key={x}><Check size={14} /> {x}</li>)}</ul>
                </div>
              ))}
            </div>
            <p className="tag tag--demo">Sample report for demo listings</p>
          </div>
        )}
      </Modal>

      <LeadModal
        open={Boolean(drive)}
        onClose={() => setDrive(null)}
        type="test_drive"
        eyebrow="Free doorstep test drive"
        title={drive ? drive.title : ''}
        context={drive ? { listingId: drive.id, listing: drive.title } : {}}
        fields={[
          { name: 'name', label: 'Your name', required: true, half: true },
          { name: 'phone', label: 'Mobile number', type: 'tel', half: true },
          { name: 'date', label: 'Preferred date', type: 'date', required: true, half: true, min: TODAY },
          { name: 'slot', label: 'Time', type: 'select', options: ['Morning (9 AM – 12 PM)', 'Afternoon (12 – 3 PM)', 'Evening (3 – 6 PM)'], half: true },
          { name: 'area', label: 'Area / pincode', required: true, placeholder: 'Hebbal, 560024' },
        ]}
        submitLabel="Request test drive"
        successTitle="Test drive requested"
        successText="We’ll call to confirm the time and bring the car to you with all documents."
      />
      <LeadModal
        open={Boolean(lead)}
        onClose={() => setLead(null)}
        type={lead === 'finance' ? 'finance' : 'valuation'}
        eyebrow={lead === 'finance' ? 'Car finance' : 'Sell your car'}
        title={lead === 'finance' ? 'Talk to our finance desk' : 'Get a firm offer for your car'}
        context={lead === 'finance' ? { carPrice: loan.price, downPayment: loan.down, tenureYears: loan.years } : { brand: val.brand, year: val.year, km: val.km, estimate: estimate ? `${estimate.low}-${estimate.high}` : '' }}
        fields={[
          { name: 'name', label: 'Your name', required: true, half: true },
          { name: 'phone', label: 'Mobile number', type: 'tel', half: true },
          ...(lead === 'valuation' ? [{ name: 'model', label: 'Model & variant', placeholder: 'Swift VXI', half: true }, { name: 'pincode', label: 'Pincode', half: true }] : []),
        ]}
        submitLabel={lead === 'finance' ? 'Request a call' : 'Book free inspection'}
        successTitle="We’ll call you shortly"
        successText={lead === 'finance' ? 'Our finance desk will share loan options from partner banks.' : 'Our evaluator will call to schedule a free doorstep inspection.'}
      />
    </>
  );
}

function Slider({ label, value, min, max, step, format, onChange }) {
  const id = `sl-${label.replace(/\s/g, '')}`;
  return (
    <div className="field v-slider">
      <div className="v-slider__top"><label className="field__label" htmlFor={id}>{label}</label><output htmlFor={id} className="num">{format(value)}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ '--p': `${((value - min) / (max - min || 1)) * 100}%` }} />
    </div>
  );
}
