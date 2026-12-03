import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, LogOut, Upload, Trash2, ExternalLink, CircleAlert } from 'lucide-react';
import Tabs from '../components/ui/Tabs';
import Avatar from '../components/ui/Avatar';
import SellerBadge from '../components/ui/SellerBadge';
import EmptyState from '../components/ui/EmptyState';
import usePageMeta from '../components/ui/usePageMeta';
import useData from '../lib/useData';
import { getSeller, getSellerByPhone, createSeller, updateSeller, listListings, createListing, removeListing } from '../lib/api';
import { calculateSellerBadge } from '../data/marketplaceData';
import { formatIndianPhone } from '../lib/validation';
import PhoneOtpForm from '../components/auth/PhoneOtpForm';
import { signOut } from '../lib/auth';
import { inr } from '../lib/format';
import './pages.css';
import './seller.css';

const SESSION = 'fixwow:seller-session';

/**
 * Seller sign-in: phone OTP. Demo mode: no SMS, code 123456 (see lib/auth).
 * Connected: Supabase phone OTP; the seller row is tied to the auth user (RLS).
 */
function Login({ onDone }) {
  const signedIn = async (_session, phone) => {
    const seller = (await getSellerByPhone(phone)) || (await createSeller({ phone }));
    sessionStorage.setItem(SESSION, seller.id);
    onDone(seller.id);
  };
  return (
    <div className="container sl-login">
      <div className="sl-login__copy">
        <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/marketplace">Buy & sell</Link></li><li aria-current="page">Seller hub</li></ol>
        <h1 className="display">Sell on FixWow.</h1>
        <p className="lede">List cars, bikes, gadgets and appliances to buyers across Karnataka. Complete your profile to earn Verified and Trusted badges.</p>
      </div>
      <PhoneOtpForm className="sl-login__card" onSignedIn={signedIn} demoHint={<>Try <span className="mono">98451 22345</span> to open a sample seller, or any number to start a new profile.</>} />
    </div>
  );
}

const CAT_OPTIONS = [
  { id: 'appliances', name: 'Home Appliances', vertical: 'wow-tronics' },
  { id: 'mobiles', name: 'Mobiles', vertical: 'wow-tronics' },
  { id: 'laptops', name: 'Laptops', vertical: 'wow-tronics' },
  { id: 'desktops', name: 'Desktops', vertical: 'wow-tronics' },
  { id: 'tvs-acs', name: 'TVs & ACs', vertical: 'wow-tronics' },
  { id: 'cars', name: 'Cars', vertical: 'wow-cars' },
  { id: 'bikes', name: 'Bikes', vertical: 'wow-bikes' },
];

export default function SellerDashboard() {
  usePageMeta('Seller hub', 'Manage your FixWow seller profile and listings.', { noindex: true });
  const [sellerId, setSellerId] = useState(() => sessionStorage.getItem(SESSION));
  const { data: seller } = useData(() => (sellerId ? getSeller(sellerId) : Promise.resolve(null)), [sellerId], ['sellers']);
  const { data: listings } = useData(() => (sellerId ? listListings({ sellerId }) : Promise.resolve([])), [sellerId], ['listings']);
  const [tab, setTab] = useState('profile');

  if (!sellerId) return <Login onDone={setSellerId} />;
  if (!seller) return <div className="container" style={{ padding: '6rem 0' }}><span className="skeleton" style={{ display: 'block', height: 48, width: '50%' }} /></div>;

  const logout = () => { sessionStorage.removeItem(SESSION); signOut(); setSellerId(null); };

  return (
    <div className="container sl">
      <header className="sl__head">
        <div className="sl__who">
          <Avatar name={seller.name || seller.phone} photo={seller.photo} size={56} />
          <div>
            <h1>{seller.businessName || seller.name || 'Your seller profile'}</h1>
            <p className="muted">{formatIndianPhone(seller.phone)} · <SellerBadge badge={calculateSellerBadge(seller).badge} showLabel /></p>
          </div>
        </div>
        <div className="cta-row">
          <Link className="btn btn--ghost btn--sm" to={`/seller/${seller.id}`}><ExternalLink size={14} /> Public profile</Link>
          <button className="btn btn--ghost btn--sm" onClick={logout}><LogOut size={14} /> Sign out</button>
        </div>
      </header>
      <Tabs label="Seller sections" value={tab} onChange={setTab} items={[{ id: 'profile', label: 'Profile & badge' }, { id: 'listings', label: 'My listings', count: listings?.length ?? 0 }, { id: 'new', label: 'New listing' }]} />
      <div className="sl__body">
        {tab === 'profile' && <ProfileTab seller={seller} />}
        {tab === 'listings' && <ListingsTab listings={listings || []} sellerId={seller.id} onNew={() => setTab('new')} />}
        {tab === 'new' && <NewListingTab seller={seller} onDone={() => setTab('listings')} />}
      </div>
    </div>
  );
}

function ProfileTab({ seller }) {
  const [form, setForm] = useState({ name: seller.name, location: seller.location, businessName: seller.businessName, businessDesc: seller.businessDesc, photo: seller.photo });
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const live = calculateSellerBadge({ ...seller, ...form });

  const upload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400 * 1024) return setErr('Please choose an image under 400 KB');
    setErr('');
    const r = new FileReader();
    r.onloadend = () => setForm((f) => ({ ...f, photo: r.result }));
    r.readAsDataURL(file);
  };
  const save = async (e) => {
    e.preventDefault();
    await updateSeller(seller.id, form);
    setSaved(true);
  };
  const set = (k) => (e) => {
    setSaved(false);
    setForm((f) => ({ ...f, [k]: e.target.value }));
  };

  return (
    <div className="sl-profile">
      <aside className="sl-score">
        <p className="eyebrow">Profile completion</p>
        <p className="num sl-score__n">{live.percentage}%</p>
        <div className="sl-score__bar"><motion.span initial={false} animate={{ width: `${live.percentage}%` }} transition={{ type: 'spring', stiffness: 160, damping: 26 }} /></div>
        <p><SellerBadge badge={live.badge} showLabel size={16} /></p>
        <ul className="sl-check" role="list">
          {live.checklist.map((c) => <li key={c.label} className={c.completed ? 'is-done' : ''}><Check size={14} /> {c.label}</li>)}
        </ul>
        <p className="field__hint"><strong>Verified</strong>: name, OTP-verified phone and location. <strong>Trusted</strong>: verified plus registered business name and description.</p>
      </aside>
      <form className="form-grid sl-form" onSubmit={save}>
        <div className="sl-photo">
          <Avatar name={form.name || seller.phone} photo={form.photo} size={72} />
          <label className="btn btn--ghost btn--sm"><Upload size={14} /> {form.photo ? 'Change photo / logo' : 'Upload photo / logo'}<input type="file" accept="image/*" onChange={upload} className="sr-only" /></label>
          {form.photo && <button type="button" className="btn btn--ghost btn--sm" onClick={() => setForm((f) => ({ ...f, photo: '' }))}>Remove</button>}
        </div>
        {err && <p className="field__error">{err}</p>}
        <div className="form-grid form-grid--2">
          <label className="field"><span className="field__label">Display name</span><input className="input" value={form.name} onChange={set('name')} placeholder="Ramesh Kumar" /></label>
          <label className="field"><span className="field__label">City & area</span><input className="input" value={form.location} onChange={set('location')} placeholder="Chokkana Halli, Bengaluru" /></label>
        </div>
        <label className="field"><span className="field__label">Registered business name</span><input className="input" value={form.businessName} onChange={set('businessName')} placeholder="Ramesh Auto Care" /></label>
        <label className="field"><span className="field__label">About your business</span><textarea className="input" rows={4} value={form.businessDesc} onChange={set('businessDesc')} placeholder="What you sell, how long you’ve been in business, areas you serve." /></label>
        <div className="cta-row">
          <button className="btn btn--dark" type="submit">Save profile</button>
          {saved && <span className="notice notice--success" role="status"><Check size={15} /> Saved</span>}
        </div>
      </form>
    </div>
  );
}

function ListingsTab({ listings, sellerId, onNew }) {
  if (!listings.length) return <EmptyState title="No listings yet" action={<button className="btn btn--primary" onClick={onNew}>Post your first item</button>}>Items you list appear in the marketplace right away.</EmptyState>;
  return (
    <ul className="sl-listings" role="list">
      {listings.map((l) => (
        <li key={l.id} className="sl-listing">
          <img src={l.image} alt="" width="96" height="72" loading="lazy" />
          <div>
            <p className="sl-listing__t">{l.title}</p>
            <p className="muted">{l.categoryName} · {inr(l.price)} {l.demo && <span className="tag tag--demo">Sample</span>}</p>
          </div>
          <button className="icon-btn" onClick={() => removeListing(l.id, sellerId)} aria-label={`Remove ${l.title}`}><Trash2 size={16} /></button>
        </li>
      ))}
    </ul>
  );
}

function NewListingTab({ seller, onDone }) {
  const [f, setF] = useState({ title: '', cat: 'appliances', brand: '', price: '', originalPrice: '', condition: 'Like New (Minimal Usage)', image: '', specs: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (f.title.trim().length < 4) return setErr('Add a descriptive title');
    if (!(Number(f.price) > 0)) return setErr('Enter a selling price');
    if (f.image && !/^https:\/\//.test(f.image)) return setErr('Image URL must start with https://');
    const cat = CAT_OPTIONS.find((c) => c.id === f.cat);
    await createListing(seller.id, {
      title: f.title.trim(), brand: f.brand.trim(), categoryId: cat.id, categoryName: cat.name, vertical: cat.vertical,
      price: Number(f.price), originalPrice: Number(f.originalPrice) || undefined, condition: f.condition,
      image: f.image || 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?auto=format&fit=crop&w=700&q=70',
      specs: f.specs.trim(), tag: 'New listing',
    });
    onDone();
  };
  return (
    <form className="form-grid sl-form sl-new" onSubmit={submit} noValidate>
      {calculateSellerBadge(seller).badge === 'new' && <p className="notice notice--warn"><CircleAlert size={15} /> Buyers trust Verified sellers more. Complete your profile to earn the badge.</p>}
      <label className="field"><span className="field__label">Item title</span><input className="input" value={f.title} onChange={set('title')} placeholder="LG 7kg front load washer (2022)" /></label>
      <div className="form-grid form-grid--2">
        <label className="field"><span className="field__label">Category</span><select className="input" value={f.cat} onChange={set('cat')}>{CAT_OPTIONS.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span className="field__label">Brand</span><input className="input" value={f.brand} onChange={set('brand')} placeholder="LG" /></label>
        <label className="field"><span className="field__label">Selling price (₹)</span><input className="input" inputMode="numeric" value={f.price} onChange={set('price')} /></label>
        <label className="field"><span className="field__label">Price when new (₹, optional)</span><input className="input" inputMode="numeric" value={f.originalPrice} onChange={set('originalPrice')} /></label>
        <label className="field"><span className="field__label">Condition</span><select className="input" value={f.condition} onChange={set('condition')}>{['Like New (Minimal Usage)', 'Refurbished (Certified)', 'Good (Tested)', 'Fair'].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="field"><span className="field__label">Photo URL (https, optional)</span><input className="input" value={f.image} onChange={set('image')} placeholder="https://…" /></label>
      </div>
      <label className="field"><span className="field__label">Specs & condition notes</span><textarea className="input" rows={3} value={f.specs} onChange={set('specs')} placeholder="Inverter motor, 2 years old, no dents, bill available" /></label>
      {err && <p className="field__error" role="alert">{err}</p>}
      <div><button className="btn btn--primary" type="submit">Publish listing</button></div>
    </form>
  );
}
