import { Suspense } from 'react';
import { ScrollRestoration, useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileBookBar from './MobileBookBar';
import QuickHelp from './QuickHelp';
import BookingModal from '../booking/BookingModal';
import CartDrawer from '../market/CartDrawer';
import { useI18n } from '../../i18n';
import './chrome.css';

function PageFallback() {
  return (
    <div className="container" style={{ paddingBlock: '8rem' }} aria-busy="true" aria-live="polite">
      <span className="skeleton" style={{ display: 'block', height: 56, width: '60%', marginBottom: 16 }} />
      <span className="skeleton" style={{ display: 'block', height: 18, width: '40%' }} />
    </div>
  );
}

export default function Layout() {
  const location = useLocation();
  const outlet = useOutlet();
  const { t } = useI18n();
  return (
    <>
      <a href="#main" className="skip-link">{t('nav.skip')}</a>
      <Navbar />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          id="main"
          key={location.pathname}
          tabIndex={-1}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          style={{ outline: 'none' }}
        >
          <Suspense fallback={<PageFallback />}>{outlet}</Suspense>
        </motion.main>
      </AnimatePresence>
      <Footer />
      <MobileBookBar />
      <QuickHelp />
      <BookingModal />
      <CartDrawer />
      <ScrollRestoration />
    </>
  );
}
