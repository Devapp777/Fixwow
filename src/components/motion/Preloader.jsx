import { useEffect, useState } from 'react';
import { AnimatePresence, animate, motion } from 'motion/react';
import { shouldShowIntro } from './motionState';

const DURATION = 1.05; // seconds of counting; exit adds ~0.6s of wipe while the page is already live
const EASE = [0.76, 0, 0.24, 1];

/**
 * Once-per-session intro: the mark draws itself, the wordmark rises, a counter
 * runs to 100, then the panel wipes upward to reveal the page.
 * Any click, tap or key skips it. Never shown under reduced motion.
 */
export default function Preloader() {
  const [show, setShow] = useState(shouldShowIntro);
  const [n, setN] = useState(0);

  useEffect(() => {
    if (!show) return;
    const c = animate(0, 100, { duration: DURATION, ease: [0.3, 0, 0.2, 1], onUpdate: (v) => setN(Math.round(v)), onComplete: () => setShow(false) });
    const skip = () => setShow(false);
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      c.stop();
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [show]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="intro"
          aria-hidden="true"
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          exit={{ clipPath: 'inset(0% 0% 100% 0%)', transition: { duration: 0.65, ease: EASE } }}
        >
          <div className="intro__center">
            <svg className="intro__mark" viewBox="0 0 64 64" width="64" height="64">
              <motion.rect x="1.5" y="1.5" width="61" height="61" rx="14" fill="none" stroke="#f6f3ee" strokeWidth="2" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: EASE }} />
              <motion.path d="M20 15h25v8H29v6h13v8H29v12h-9z" fill="#f6f3ee" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.45, ease: EASE }} />
              <motion.circle cx="45" cy="45" r="5" fill="#ff6b00" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.35, delay: 0.7, ease: [0.34, 1.56, 0.64, 1] }} style={{ transformOrigin: '45px 45px' }} />
            </svg>
            <span className="intro__word">
              <motion.span initial={{ y: '110%' }} animate={{ y: '0%' }} transition={{ duration: 0.7, delay: 0.25, ease: EASE }}>
                Fix<span className="intro__wow">Wow</span>
              </motion.span>
            </span>
          </div>
          <div className="intro__foot">
            <span>Doorstep repairs · Karnataka</span>
            <span className="intro__count num">{String(n).padStart(3, '0')}</span>
          </div>
          <motion.span className="intro__bar" style={{ scaleX: n / 100 }} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

