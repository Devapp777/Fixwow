import { Suspense, lazy, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigationType, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileBookBar from './MobileBookBar';
import QuickHelp from './QuickHelp';
import BookingModal from '../booking/BookingModal';
import CartDrawer from '../market/CartDrawer';
import SmoothScroll from '../motion/SmoothScroll';
import { jumpTo } from '../motion/motionState';
import Preloader from '../motion/Preloader';
import { useRichPointer } from '../motion/useMedia';
import { useI18n } from '../../i18n';
import ErrorBoundary from '../errors/ErrorBoundary';
import OfflineBanner from '../errors/OfflineBanner';
import './chrome.css';

// Desktop-only flourish: kept out of the main chunk.
const Cursor = lazy(() => import('../motion/Cursor'));

const EASE = [0.76, 0, 0.24, 1];

function PageFallback() {
  return (
    <div className="container" style={{ paddingBlock: '8rem' }} aria-busy="true" aria-live="polite">
      <span className="skeleton" style={{ display: 'block', height: 56, width: '60%', marginBottom: 16 }} />
      <span className="skeleton" style={{ display: 'block', height: 18, width: '40%' }} />
    </div>
  );
}

/**
 * Orange curtain between routes: on exit a panel rises from the bottom to cover
 * the old page; once the new page mounts underneath, a second panel lifts off the top.
 * Only transform (scaleY) animates. Not rendered under reduced motion.
 */
function Curtain() {
  // Portalled to <body> so position:fixed isn't trapped by <main>'s transform;
  // it still lives in main's React tree, so it inherits the presence variants.
  return createPortal(
    <>
      <motion.div
        className="curtain curtain--in"
        aria-hidden="true"
        variants={{ initial: { scaleY: 0 }, enter: { scaleY: 0 }, exit: { scaleY: 1, transition: { duration: 0.5, ease: EASE } } }}
      />
      <motion.div
        className="curtain curtain--out"
        aria-hidden="true"
        variants={{ initial: { scaleY: 1 }, enter: { scaleY: 0, transition: { duration: 0.6, ease: EASE, delay: 0.05 } }, exit: { scaleY: 0 } }}
      />
    </>,
    document.body
  );
}

export default function Layout() {
  const location = useLocation();
  const navType = useNavigationType();
  const outlet = useOutlet();
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const richPointer = useRichPointer();
  const positions = useRef(new Map());

  // Remember where each history entry was scrolled to, for back/forward.
  useLayoutEffect(() => {
    const key = location.key;
    const save = () => positions.current.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [location.key]);

  // Called once the old page has left (curtain fully down): reset or restore scroll.
  const onExitComplete = () => {
    if (location.hash) return;
    jumpTo(navType === 'POP' ? positions.current.get(location.key) ?? 0 : 0);
  };

  return (
    <>
      <a href="#main" className="skip-link">{t('nav.skip')}</a>
      <OfflineBanner />
      <SmoothScroll />
      <Navbar />
      <AnimatePresence mode="wait" initial={false} onExitComplete={onExitComplete}>
        <motion.main
          id="main"
          key={location.pathname}
          tabIndex={-1}
          initial="initial"
          animate="enter"
          exit="exit"
          variants={
            reduce
              ? { initial: { opacity: 0 }, enter: { opacity: 1, transition: { duration: 0.2 } }, exit: { opacity: 0, transition: { duration: 0.1 } } }
              : { initial: { opacity: 1, y: 24 }, enter: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] } }, exit: { opacity: 1, transition: { duration: 0.5 } } }
          }
          style={{ outline: 'none' }}
        >
          <ErrorBoundary resetKey={location.pathname} compact>
            <Suspense fallback={<PageFallback />}>{outlet}</Suspense>
          </ErrorBoundary>
          {!reduce && <Curtain />}
        </motion.main>
      </AnimatePresence>
      <Footer />
      <MobileBookBar />
      <QuickHelp />
      <BookingModal />
      <CartDrawer />
      <Preloader />
      {richPointer && (
        <Suspense fallback={null}>
          <Cursor />
        </Suspense>
      )}
      <div className="grain" aria-hidden="true" />
    </>
  );
}
