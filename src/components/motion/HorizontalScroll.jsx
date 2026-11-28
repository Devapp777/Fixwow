import { useLayoutEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { DESKTOP, REDUCED, useMedia } from './useMedia';

/**
 * Pins its track while vertical scroll drives it sideways (desktop, motion allowed).
 * On mobile or reduced motion the children render as a normal vertical stack.
 * The section's height is derived from the track width, so scroll distance maps 1:1.
 */
export default function HorizontalScroll({ children, className, head, label }) {
  const desktop = useMedia(DESKTOP);
  const reduce = useMedia(REDUCED);
  const on = desktop && !reduce;
  const outer = useRef(null);
  const track = useRef(null);
  const [dist, setDist] = useState(0);

  useLayoutEffect(() => {
    if (!on) return;
    const measure = () => {
      const t = track.current;
      if (!t) return;
      setDist(Math.max(0, t.scrollWidth - window.innerWidth));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(track.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [on]);

  const { scrollYProgress } = useScroll({ target: outer, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  if (!on) {
    return (
      <div className={`hscroll hscroll--stack ${className || ''}`} aria-label={label} role="group">
        {head}
        <div className="hscroll__stack">{children}</div>
      </div>
    );
  }

  return (
    <div ref={outer} className={`hscroll ${className || ''}`} style={{ height: `calc(100vh + ${dist}px)` }} role="group" aria-label={label}>
      <div className="hscroll__sticky">
        {head}
        <motion.div ref={track} className="hscroll__track" style={{ x }}>
          {children}
        </motion.div>
        <div className="hscroll__progress" aria-hidden="true">
          <motion.span style={{ scaleX: progress }} />
        </div>
      </div>
    </div>
  );
}
