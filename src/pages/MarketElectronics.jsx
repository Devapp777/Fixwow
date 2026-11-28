import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Check, Laptop } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import ProductCard from '../components/market/ProductCard';
import SellBanner from '../components/market/SellBanner';
import EmptyState from '../components/ui/EmptyState';
import { CardSkeleton } from '../components/ui/Skeleton';
import usePageMeta from '../components/ui/usePageMeta';
import useMarket from '../lib/useMarket';
import { WOW_TRONICS_BRANDS } from '../data/marketplaceData';
import './pages.css';
import './vertical.css';
import SplitText from '../components/motion/SplitText';

const SUBS = ['All', 'Mobiles', 'Laptops', 'Desktops', 'Home Appliances', 'TVs & ACs'];

export default function MarketElectronics() {
  usePageMeta('WowTronics — refurbished phones, laptops & appliances', 'Refurbished phones, laptops, desktops, TVs, ACs and home appliances after 40-point diagnostics, with a FixWow warranty and 7-day returns.');
  const { items, loading, sellerOf } = useMarket('wow-tronics');
  const [f, setF] = useState({ q: '', cat: 'All', brand: 'All Brands', sort: 'recommended' });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v?.target ? v.target.value : v }));
  const shown = useMemo(() => {
    const q = f.q.toLowerCase().trim();
    const list = items.filter((p) => (f.cat === 'All' || p.categoryName === f.cat) && (f.brand === 'All Brands' || p.brand === f.brand) && (!q || [p.title, p.brand, p.specs, p.categoryName].join(' ').toLowerCase().includes(q)));
    if (f.sort === 'price-low') return [...list].sort((a, b) => a.price - b.price);
    if (f.sort === 'price-high') return [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [items, f]);

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/marketplace">Buy & sell</Link></li><li aria-current="page">WowTronics</li></ol>
          <div className="vhero">
            <SplitText as="h1" text="Refurbished tech that’s been on our bench." />
            <div>
              <p className="lede">Phones, laptops, TVs and appliances after 40-point diagnostics in our electronics lab. Warranty on every item, 7-day returns.</p>
              <ul className="vperks" role="list"><li><Check size={15} /> 40-point diagnostics</li><li><Check size={15} /> 3–6 month warranty</li><li><Check size={15} /> Free installation</li></ul>
            </div>
          </div>
        </div>
      </header>
      <div className="container v-section">
        <div className="fbar">
          <div className="fbar__row">
            <div className="fbar__search"><Search size={18} /><input className="input" type="search" placeholder="iPhone, MacBook, Bravia, inverter AC…" value={f.q} onChange={set('q')} aria-label="Search electronics" /></div>
            <select className="input fbar__select" value={f.brand} onChange={set('brand')} aria-label="Brand">{WOW_TRONICS_BRANDS.map((b) => <option key={b}>{b}</option>)}</select>
            <select className="input fbar__select" value={f.sort} onChange={set('sort')} aria-label="Sort by"><option value="recommended">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
          </div>
          <Tabs scroll label="Category" value={f.cat} onChange={set('cat')} items={SUBS.map((x) => ({ id: x, label: x, count: x === 'All' ? items.length : items.filter((p) => p.categoryName === x).length }))} />
        </div>
        <div className="v-results-head"><h2>{f.cat === 'All' ? 'All devices' : f.cat}</h2><span className="fbar__count" aria-live="polite">{loading ? 'Loading…' : `${shown.length} items`}</span></div>
        {loading ? (
          <div className="pgrid">{Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}</div>
        ) : shown.length ? (
          <div className="pgrid">{shown.map((p) => <ProductCard key={p.id} product={p} seller={sellerOf(p)} />)}</div>
        ) : (
          <EmptyState icon={<Laptop size={28} />} title="Nothing here yet" action={<button className="btn btn--ghost" onClick={() => setF({ q: '', cat: 'All', brand: 'All Brands', sort: f.sort })}>Clear filters</button>} />
        )}
        <SellBanner title="Sell your old laptop, phone or appliance." category="Mobiles & laptops" />
      </div>
    </>
  );
}
