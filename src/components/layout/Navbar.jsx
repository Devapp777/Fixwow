import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Moon, ShoppingBag, Sun, ArrowRight, Phone } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import Wordmark from './Wordmark';
import CityPicker from './CityPicker';
import LangToggle from './LangToggle';
import Drawer from '../ui/Drawer';
import Magnetic from '../motion/Magnetic';
import { useApp } from '../../context/AppContext';
import { useI18n } from '../../i18n';
import { companyInfo } from '../../data/companyInfo';
import './navbar.css';

const LINKS = [
  { to: '/services', key: 'nav.services' },
  { to: '/garage', key: 'nav.garage' },
  { to: '/marketplace', key: 'nav.marketplace' },
  { to: '/partner', key: 'nav.partner' },
  { to: '/about', key: 'nav.about' },
];

export default function Navbar() {
  const { theme, toggleTheme, cartCount, setCartOpen, openBooking } = useApp();
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close the mobile menu on navigation (state adjustment during render, no effect needed).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container nav__inner">
        <Link to="/" className="nav__brand" aria-label="FixWow home">
          <Wordmark />
        </Link>

        <nav className="nav__links" aria-label="Primary">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="nav__link link-u">
              {t(l.key)}
            </NavLink>
          ))}
        </nav>

        <div className="nav__actions">
          <div className="nav__desktop-only">
            <CityPicker />
          </div>
          <div className="nav__desktop-only">
            <LangToggle />
          </div>
          <button className="icon-btn nav__desktop-only" onClick={toggleTheme} aria-label={t('nav.theme')}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="icon-btn" onClick={() => setCartOpen(true)} aria-label={`${t('nav.cart')} (${cartCount})`}>
            <ShoppingBag size={19} />
            <AnimatePresence>
              {cartCount > 0 && (
                <motion.span key={cartCount} className="nav__count" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 24 }}>
                  {cartCount}
                </motion.span>
              )}
            </AnimatePresence>
          </button>
          <Magnetic className="nav__desktop-only">
            <button className="btn btn--primary btn--sm nav__cta" onClick={() => openBooking()}>
              {t('cta.book')}
              <ArrowRight size={16} className="arrow" />
            </button>
          </Magnetic>
          <button className="icon-btn nav__burger" onClick={() => setMenuOpen(true)} aria-label={t('nav.menu')} aria-expanded={menuOpen}>
            <Menu size={22} />
          </button>
        </div>
      </div>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} title={t('nav.menu')} width={380}>
        <nav aria-label="Mobile" className="mnav">
          <NavLink to="/" end className="mnav__link">{t('nav.home')}</NavLink>
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} className="mnav__link">{t(l.key)}</NavLink>
          ))}
          <NavLink to="/contact" className="mnav__link">{t('nav.contact')}</NavLink>
          <NavLink to="/track" className="mnav__link">{t('nav.track')}</NavLink>
        </nav>
        <div className="mnav__prefs">
          <CityPicker onPicked={() => setMenuOpen(false)} />
          <LangToggle />
          <button className="icon-btn" onClick={toggleTheme} aria-label={t('nav.theme')}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
        <div className="mnav__cta">
          <button className="btn btn--primary btn--block btn--lg" onClick={() => { setMenuOpen(false); openBooking(); }}>
            {t('cta.book')}
            <ArrowRight size={18} className="arrow" />
          </button>
          <a className="btn btn--ghost btn--block" href={companyInfo.phoneHref}>
            <Phone size={16} /> {companyInfo.phone}
          </a>
        </div>
      </Drawer>
    </header>
  );
}
