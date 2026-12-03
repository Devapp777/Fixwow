import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useRef, useState } from 'react';
import Counter from './Counter';
import { DESKTOP, useMedia } from './useMedia';

function ScrubNumber({ progress, range, to, prefix = '', suffix = '' }) {
  const v = useTransform(progress, range, [0, to], { clamp: true });
  const [n, setN] = useState(0);
  useMotionValueEvent(v, 'change', (latest) => setN(Math.round(latest)));
  return (
    <span>
      <span className="sr-only">{`${prefix}${to.toLocaleString('en-IN')}${suffix}`}</span>
      <span aria-hidden="true">{prefix}{n.toLocaleString('en-IN')}{suffix}</span>
    </span>
  );
}

function Stat({ progress, i, total, item }) {
  const a = i / (total + 0.5);
  const b = a + 0.9 / total;
  // Offsets must stay within [0, 1]: motion may hand these to a native ScrollTimeline.
  const s0 = Math.max(0, a - 0.05);
  const opacity = useTransform(progress, [s0, a + 0.08], [0.15, 1]);
  const y = useTransform(progress, [s0, a + 0.12], [40, 0]);
  const rule = useTransform(progress, [a, b], [0, 1]);
  return (
    <motion.div className="pstats__item" style={{ opacity, y }}>
      <motion.span className="pstats__rule" style={{ scaleX: rule }} aria-hidden="true" />
      <dt className="pstats__label">{item.label}</dt>
      <dd className="pstats__num num">
        <ScrubNumber progress={progress} range={[a, b]} to={item.to} prefix={item.prefix} suffix={item.suffix} />
      </dd>
    </motion.div>
  );
}

/**
 * "By the numbers" band. On desktop the band pins while scroll scrubs each figure
 * from zero and draws its rule; elsewhere it's a normal grid with in-view count-ups.
 */
export default function PinnedStats({ items, eyebrow, title }) {
  const desktop = useMedia(DESKTOP);
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const pinned = desktop && !reduce;

  const head = (
    <div className="pstats__head">
      <p className="eyebrow eyebrow--accent">{eyebrow}</p>
      {title}
    </div>
  );

  if (!pinned) {
    return (
      <div className="pstats pstats--flat" ref={ref}>
        <div className="container">
          {head}
          <dl className="pstats__grid">
            {items.map((it) => (
              <div className="pstats__item" key={it.label}>
                <span className="pstats__rule" aria-hidden="true" />
                <dt className="pstats__label">{it.label}</dt>
                <dd className="pstats__num num"><Counter to={it.to} prefix={it.prefix} suffix={it.suffix} /></dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    );
  }

  return (
    <div className="pstats" ref={ref}>
      <div className="pstats__sticky">
        <div className="container">
          {head}
          <dl className="pstats__grid">
            {items.map((it, i) => (
              <Stat key={it.label} progress={scrollYProgress} i={i} total={items.length} item={it} />
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
