import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, MessageCircle } from 'lucide-react';
import Wordmark from './Wordmark';
import { companyInfo } from '../../data/companyInfo';
import { serviceCategories } from '../../data/servicesData';
import { ALL_CITIES } from '../../data/cities';
import { useI18n } from '../../i18n';
import { waLink } from '../../lib/whatsapp';
import './footer.css';

const YEAR = new Date().getFullYear();

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer section--inverse" aria-labelledby="footer-title">
      <h2 id="footer-title" className="sr-only">Site footer</h2>
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Wordmark size={30} />
            <p>{t('footer.tagline')}</p>
            <ul className="footer__contact" role="list">
              <li><Phone size={15} aria-hidden="true" /><a href={companyInfo.phoneHref} className="link-u">{companyInfo.phone}</a></li>
              <li><MessageCircle size={15} aria-hidden="true" /><a href={waLink('Hi FixWow, I need help with a repair.')} target="_blank" rel="noreferrer" className="link-u">WhatsApp {companyInfo.whatsapp}</a></li>
              <li><Mail size={15} aria-hidden="true" /><a href={`mailto:${companyInfo.email}`} className="link-u">{companyInfo.email}</a></li>
              <li><MapPin size={15} aria-hidden="true" /><span>{companyInfo.address.fullAddress}</span></li>
            </ul>
          </div>

          <nav className="footer__col" aria-label="Services">
            <h3>Services</h3>
            <ul role="list">
              {serviceCategories.map((c) => (
                <li key={c.id}><Link className="link-u" to={`/services/${c.id}`}>{c.shortName}</Link></li>
              ))}
            </ul>
          </nav>

          <nav className="footer__col" aria-label="Marketplace and company">
            <h3>Buy & sell</h3>
            <ul role="list">
              <li><Link className="link-u" to="/marketplace/cars">WowCars</Link></li>
              <li><Link className="link-u" to="/marketplace/bikes">WowBikes</Link></li>
              <li><Link className="link-u" to="/marketplace/electronics">WowTronics</Link></li>
              <li><Link className="link-u" to="/seller/dashboard">Seller hub</Link></li>
            </ul>
            <h3 className="footer__h3-gap">Company</h3>
            <ul role="list">
              <li><Link className="link-u" to="/about">About</Link></li>
              <li><Link className="link-u" to="/garage">Mega Garage</Link></li>
              <li><Link className="link-u" to="/partner">Partner with us</Link></li>
              <li><Link className="link-u" to="/contact">Contact</Link></li>
              <li><Link className="link-u" to="/track">Track a booking</Link></li>
              <li><Link className="link-u" to="/account">My bookings</Link></li>
            </ul>
          </nav>

          <nav className="footer__col" aria-label="Cities">
            <h3>Karnataka</h3>
            <ul role="list" className="footer__cities">
              {ALL_CITIES.map((c) => (
                <li key={c.slug}>
                  <Link className="link-u" to={`/in/${c.slug}`}>{c.name}</Link>
                  {c.status === 'live' ? <span className="footer__live">Live</span> : null}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer__bottom">
          <p>© {YEAR} FixWow. Hours: {companyInfo.operatingHours}.</p>
          <ul role="list" className="footer__legal">
            <li><Link className="link-u" to="/privacy">Privacy</Link></li>
            <li><Link className="link-u" to="/terms">Terms</Link></li>
            <li><a className="link-u" href={companyInfo.socials.instagram} target="_blank" rel="noreferrer">Instagram</a></li>
            <li><a className="link-u" href={companyInfo.socials.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
            <li><Link className="link-u" to="/ops">Ops</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
