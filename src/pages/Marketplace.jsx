import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search, Check, Plus } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import ProductCard from '../components/market/ProductCard';
import SellBanner from '../components/market/SellBanner';
import EmptyState from '../components/ui/EmptyState';
import { CardSkeleton } from '../components/ui/Skeleton';
import { RevealGroup, RevealItem } from '../components/motion/Reveal';
import usePageMeta from '../components/ui/usePageMeta';
import useMarket from '../lib/useMarket';
import { toolsAndSpares } from '../data/toolsAndSparesData';
import { inr } from '../lib/format';
import { useApp } from '../context/AppContext';
import SplitText from '../components/motion/SplitText';

const BASE = import.meta.env.BASE_URL;
const CATS = [
  { id: 'all', label: 'All' },
  { id: 'cars', label: 'Cars' },
  { id: 'bikes', label: 'Bikes' },
  { id: 'mobiles', label: 'Mobiles' },
  { id: 'laptops', label: 'Laptops' },
  { id: 'desktops', label: 'Desktops' },
  { id: 'appliances', label: 'Appliances' },
  { id: 'tvs-acs', label: 'TVs & ACs' },
];

export default function Marketplace() {
  usePageMeta('Buy & sell certified refurbished', 'Certified pre-owned cars (WowCars), two-wheelers (WowBikes), phones, laptops and appliances (WowTronics), plus genuine spares — inspected and sold with a FixWow warranty.');
  const { items, loading, sellerOf } = useMarket();
  const { addToCart } = useApp();
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');

  const counts = useMemo(() => Object.fromEntries(CATS.map((c) => [c.id, c.id === 'all' ? items.length : items.filter((p) => p.categoryId === c.id).length])), [items]);
  const shown = items.filter((p) => {
    if (cat !== 'all' && p.categoryId !== cat) return false;
    if (q.trim()) {
      const s = q.toLowerCase();
      return [p.title, p.brand, p.categoryName, p.specs].join(' ').toLowerCase().includes(s);
    }
    return true;
  });

  const verts = [
    { to: '/marketplace/cars', name: <>Wow<span>Cars</span></>, logo: `${BASE}img/wowcars-logo.webp`, d: '150-point checked cars with a 6-month engine & gearbox warranty, doorstep test drives and RC transfer handled.', n: items.filter((p) => p.vertical === 'wow-cars').length, unit: 'cars' },
    { to: '/marketplace/bikes', name: <>Wow<span>Bikes</span></>, d: '80-point inspected two-wheelers and EVs with a 3-month warranty and free doorstep test rides.', n: items.filter((p) => p.vertical === 'wow-bikes').length, unit: 'bikes' },
    { to: '/marketplace/electronics', name: <>Wow<span>Tronics</span></>, d: 'Phones, laptops, TVs and appliances after 40-point diagnostics, with 3–6 month warranty and 7-day returns.', n: items.filter((p) => p.vertical === 'wow-tronics').length, unit: 'devices' },
  ];

  return (
    <>
      <header className="page-head">
        <div className="container">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li aria-current="page">Buy & sell</li></ol>
          <div className="page-head__grid">
            <SplitText as="h1" text="Second-hand, first-rate." />
            <div>
              <p className="lede">Every item is inspected by FixWow technicians, priced below new, and sold with a written warranty. Delivery and installation are free above ₹999.</p>
              <ul className="vperks" role="list"><li><Check size={15} /> Quality checked</li><li><Check size={15} /> Warranty included</li><li><Check size={15} /> 7-day returns</li></ul>
            </div>
          </div>
          <RevealGroup className="mk-verts">
            {verts.map((v) => (
              <RevealItem key={v.to}>
                <Link to={v.to} className="mk-vert">
                  <div className="mk-vert__top"><span className="mk-vert__name">{v.name}</span><ArrowUpRight size={20} /></div>
                  <p>{v.d}</p>
                  <div className="mk-vert__foot"><span>{loading ? '—' : `${v.n} ${v.unit}`}</span><span className="link-u">Explore</span></div>
                </Link>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </header>

      <div className="container v-section">
        <div className="fbar">
          <div className="fbar__row">
            <div className="fbar__search">
              <Search size={18} />
              <input className="input" type="search" placeholder="Search by brand or model — Swift, iPhone 13, ThinkPad…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the marketplace" />
            </div>
          </div>
          <Tabs scroll label="Category" value={cat} onChange={setCat} items={CATS.map((c) => ({ ...c, count: counts[c.id] }))} />
        </div>

        <div className="v-results-head">
          <h2>{cat === 'all' ? 'Everything' : CATS.find((c) => c.id === cat).label}</h2>
          <span className="fbar__count" aria-live="polite">{loading ? 'Loading…' : `${shown.length} items`}</span>
        </div>

        {loading ? (
          <div className="pgrid">{Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}</div>
        ) : shown.length ? (
          <div className="pgrid">{shown.map((p) => <ProductCard key={p.id} product={p} seller={sellerOf(p)} />)}</div>
        ) : (
          <EmptyState icon={<Search size={28} />} title="Nothing matches that search" action={<button className="btn btn--ghost" onClick={() => { setQ(''); setCat('all'); }}>Clear filters</button>}>Try a brand name, or browse all categories.</EmptyState>
        )}

        <section className="spares" aria-labelledby="sp-h">
          <div className="section-head">
            <div>
              <p className="eyebrow eyebrow--accent">Genuine spares & tools</p>
              <SplitText as="h2" id="sp-h" text="The parts our technicians use." />
            </div>
            <p className="lede">OEM-grade spares and professional tools, at the prices we pay suppliers plus a small margin.</p>
          </div>
          <ul className="spares__list" role="list">
            {toolsAndSpares.map((s) => (
              <li key={s.id} className="spare">
                <div>
                  <p className="spare__name">{s.name}</p>
                  <p className="spare__meta">{s.category} · Fits: {s.compatibility}</p>
                </div>
                <p className="spare__price"><span className="num">{inr(s.price)}</span><s>{inr(s.originalPrice)}</s></p>
                <button className="btn btn--ghost btn--sm" onClick={() => addToCart({ id: s.id, name: s.name, price: s.price, type: s.type, category: s.category })} aria-label={`Add ${s.name} to cart`}><Plus size={14} /> Add</button>
              </li>
            ))}
          </ul>
        </section>

        <SellBanner />
      </div>
    </>
  );
}
