import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Check, Bike } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import ProductCard from '../components/market/ProductCard';
import LeadModal from '../components/market/LeadModal';
import SellBanner from '../components/market/SellBanner';
import EmptyState from '../components/ui/EmptyState';
import { CardSkeleton } from '../components/ui/Skeleton';
import usePageMeta from '../components/ui/usePageMeta';
import useMarket from '../lib/useMarket';
import { WOW_BIKES_BRANDS } from '../data/marketplaceData';
import './pages.css';
import './vertical.css';
import SplitText from '../components/motion/SplitText';

function bikeType(b) {
  const t = `${b.title} ${b.specs}`.toLowerCase();
  if (/electric|ather|ola/.test(t)) return 'Electric';
  if (/activa|jupiter|scooter/.test(t)) return 'Scooters';
  return 'Motorcycles';
}

const TODAY = new Date().toISOString().slice(0, 10);

export default function MarketBikes() {
  usePageMeta('WowBikes — certified pre-owned two-wheelers', '80-point inspected pre-owned motorcycles, scooters and EVs with a 3-month warranty and free doorstep test rides.');
  const { items, loading, sellerOf } = useMarket('wow-bikes');
  const [f, setF] = useState({ q: '', type: 'All', brand: 'All Brands', sort: 'recommended' });
  const [ride, setRide] = useState(null);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));

  const shown = useMemo(() => {
    const q = f.q.toLowerCase().trim();
    const list = items.filter((b) => (f.type === 'All' || bikeType(b) === f.type) && (f.brand === 'All Brands' || b.brand === f.brand) && (!q || [b.title, b.brand, b.specs].join(' ').toLowerCase().includes(q)));
    if (f.sort === 'price-low') return [...list].sort((a, b) => a.price - b.price);
    if (f.sort === 'price-high') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [items, f]);

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/marketplace">Buy & sell</Link></li><li aria-current="page">WowBikes</li></ol>
          <div className="vhero">
            <SplitText as="h1" text="Two-wheelers, inspected by mechanics." />
            <div>
              <p className="lede">Motorcycles, scooters and EVs that passed our 80-point check — with a 3-month warranty and a free test ride at your door.</p>
              <ul className="vperks" role="list"><li><Check size={15} /> 80-point inspection</li><li><Check size={15} /> 3-month warranty</li><li><Check size={15} /> Instant ownership transfer</li></ul>
            </div>
          </div>
        </div>
      </header>
      <div className="container v-section">
        <div className="fbar">
          <div className="fbar__row">
            <div className="fbar__search"><Search size={18} /><input className="input" type="search" placeholder="Classic 350, Activa, Ather…" value={f.q} onChange={set('q')} aria-label="Search bikes" /></div>
            <select className="input fbar__select" value={f.brand} onChange={set('brand')} aria-label="Brand">{WOW_BIKES_BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
            <select className="input fbar__select" value={f.sort} onChange={set('sort')} aria-label="Sort by"><option value="recommended">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
          </div>
          <Tabs label="Type" value={f.type} onChange={set('type')} items={['All', 'Motorcycles', 'Scooters', 'Electric'].map((x) => ({ id: x, label: x, count: x === 'All' ? items.length : items.filter((b) => bikeType(b) === x).length }))} />
        </div>
        <div className="v-results-head"><h2>{f.type === 'All' ? 'All two-wheelers' : f.type}</h2><span className="fbar__count" aria-live="polite">{loading ? 'Loading…' : `${shown.length} bikes`}</span></div>
        {loading ? (
          <div className="pgrid">{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}</div>
        ) : shown.length ? (
          <div className="pgrid">{shown.map((b) => <ProductCard key={b.id} product={b} seller={sellerOf(b)} actions={<><button onClick={() => setRide(b)}>Book test ride</button>{b.emi && <span className="muted">EMI from ₹{b.emi}/mo</span>}</>} />)}</div>
        ) : (
          <EmptyState icon={<Bike size={28} />} title="No bikes match these filters" action={<button className="btn btn--ghost" onClick={() => setF({ q: '', type: 'All', brand: 'All Brands', sort: f.sort })}>Clear filters</button>} />
        )}
        <SellBanner title="Sell your two-wheeler — inspected at your door." category="Cars & two-wheelers" />
      </div>
      <LeadModal
        open={Boolean(ride)}
        onClose={() => setRide(null)}
        type="test_drive"
        eyebrow="Free doorstep test ride"
        title={ride ? ride.title : ''}
        context={ride ? { listingId: ride.id, listing: ride.title } : {}}
        fields={[
          { name: 'name', label: 'Your name', required: true, half: true },
          { name: 'phone', label: 'Mobile number', type: 'tel', half: true },
          { name: 'date', label: 'Preferred date', type: 'date', required: true, half: true, min: TODAY },
          { name: 'slot', label: 'Time', type: 'select', options: ['Morning (9 AM – 12 PM)', 'Afternoon (12 – 3 PM)', 'Evening (3 – 6 PM)'], half: true },
          { name: 'area', label: 'Area / pincode', required: true },
        ]}
        submitLabel="Request test ride"
        successTitle="Test ride requested"
        successText="We’ll call to confirm and bring the bike to you. Carry your driving licence."
      />
    </>
  );
}
