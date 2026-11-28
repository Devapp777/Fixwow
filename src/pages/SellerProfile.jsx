import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Share2, Check, MapPin, Phone } from 'lucide-react';
import Avatar from '../components/ui/Avatar';
import SellerBadge from '../components/ui/SellerBadge';
import Tabs from '../components/ui/Tabs';
import ProductCard from '../components/market/ProductCard';
import EmptyState from '../components/ui/EmptyState';
import { CardSkeleton } from '../components/ui/Skeleton';
import usePageMeta from '../components/ui/usePageMeta';
import useData from '../lib/useData';
import { getSeller, listListings } from '../lib/api';
import { calculateSellerBadge } from '../data/marketplaceData';
import { formatIndianPhone } from '../lib/validation';
import NotFound from './NotFound';
import './pages.css';
import './seller.css';

export default function SellerProfile() {
  const { id } = useParams();
  const { data, loading } = useData(async () => {
    const [seller, items] = await Promise.all([getSeller(id), listListings({ sellerId: id })]);
    return { seller, items };
  }, [id], ['sellers', 'listings']);
  const [filter, setFilter] = useState('all');
  const [copied, setCopied] = useState(false);
  const seller = data?.seller;
  usePageMeta(seller ? `${seller.businessName || seller.name} — FixWow seller` : 'Seller', seller?.businessDesc || 'FixWow marketplace seller profile.');

  if (loading && !data) return <div className="container" style={{ padding: '5rem 0' }}><div className="pgrid">{[1, 2, 3].map((i) => <CardSkeleton key={i} />)}</div></div>;
  if (!seller) return <NotFound />;

  const { badge } = calculateSellerBadge(seller);
  const cats = ['all', ...new Set(data.items.map((p) => p.categoryName))];
  const items = data.items.filter((p) => filter === 'all' || p.categoryName === filter);
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* ignore */ }
  };

  return (
    <div className="container" style={{ paddingBottom: 'var(--section-y)' }}>
      <div className="sp-head">
        <Avatar name={seller.businessName || seller.name} photo={seller.photo} size={88} />
        <div>
          <ol className="crumbs" style={{ marginBottom: 8 }}><li><Link to="/marketplace">Buy & sell</Link></li><li aria-current="page">Seller</li></ol>
          <h1>{seller.businessName || seller.name || 'FixWow seller'}</h1>
          <div className="sp-meta">
            <SellerBadge badge={badge} showLabel size={15} />
            {seller.location && <span><MapPin size={13} /> {seller.location}</span>}
            {seller.memberSince && <span>Member since {seller.memberSince}</span>}
            {seller.totalSales > 0 && <span>{seller.totalSales} sales (sample data)</span>}
          </div>
          {seller.businessDesc && <p className="lede" style={{ marginTop: 12 }}>{seller.businessDesc}</p>}
        </div>
        <div className="cta-row">
          <button className="btn btn--ghost btn--sm" onClick={share}>{copied ? <Check size={14} /> : <Share2 size={14} />} {copied ? 'Link copied' : 'Share'}</button>
          {seller.phone && <a className="btn btn--dark btn--sm" href={`tel:${seller.phone.replace(/\s/g, '')}`}><Phone size={14} /> {formatIndianPhone(seller.phone)}</a>}
        </div>
      </div>
      <div style={{ padding: '24px 0' }}>
        <Tabs scroll label="Filter listings" value={filter} onChange={setFilter} items={cats.map((c) => ({ id: c, label: c === 'all' ? 'All listings' : c, count: c === 'all' ? data.items.length : data.items.filter((p) => p.categoryName === c).length }))} />
      </div>
      {items.length ? (
        <div className="pgrid">{items.map((p) => <ProductCard key={p.id} product={p} seller={seller} />)}</div>
      ) : (
        <EmptyState title="No active listings">This seller hasn’t listed anything right now.</EmptyState>
      )}
    </div>
  );
}
