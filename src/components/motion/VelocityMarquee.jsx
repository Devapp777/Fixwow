import { useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  wrap,
} from 'motion/react';

/**
 * Oversized type strip that drifts on its own and speeds up / skews with scroll velocity.
 * Alternates filled and outlined words. Only transform is animated; it idles off-screen
 * and renders as a static line under reduced motion.
 */
export default function VelocityMarquee({ items, baseVelocity = -2.2, label }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { margin: '20% 0px' });
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smooth = useSpring(velocity, { damping: 50, stiffness: 300 });
  const factor = useTransform(smooth, [-2000, 0, 2000], [-4, 0, 4], { clamp: false });
  const skew = useTransform(smooth, [-2500, 0, 2500], [7, 0, -7]);
  const x = useTransform(baseX, (v) => `${wrap(-50, 0, v)}%`);
  const dir = useRef(1);

  useAnimationFrame((_, delta) => {
    if (reduce || !inView) return;
    const f = factor.get();
    if (f < 0) dir.current = -1;
    else if (f > 0) dir.current = 1;
    const move = dir.current * baseVelocity * (delta / 1000) * (1 + Math.abs(f));
    baseX.set(baseX.get() + move);
  });

  const row = (hidden) => (
    <span className="vmq__row" aria-hidden={hidden || undefined}>
      {items.map((it, i) => (
        <span key={i} className={`vmq__item ${i % 2 ? 'vmq__item--outline' : ''}`}>
          {it}
          <span className="vmq__sep" aria-hidden="true" />
        </span>
      ))}
    </span>
  );

  return (
    <div className="vmq" ref={ref} role="region" aria-label={label}>
      <motion.div className="vmq__track" style={reduce ? undefined : { x, skewX: skew }}>
        {row(false)}
        {row(true)}
      </motion.div>
    </div>
  );
}
