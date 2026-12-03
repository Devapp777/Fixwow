import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

function Word({ progress, range, children }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <span className="hl-word">
      <motion.span style={{ opacity }}>{children}</motion.span>{' '}
    </span>
  );
}

/**
 * Manifesto paragraph whose words light up from muted to full ink as it scrolls
 * through the viewport. Only opacity is animated. Plain text under reduced motion.
 */
export default function ScrollHighlight({ text, as: Tag = 'p', className }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });
  const words = text.split(/\s+/);
  if (reduce) return <Tag ref={ref} className={className}>{text}</Tag>;
  return (
    <Tag ref={ref} className={`hl ${className || ''}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => {
          const start = i / words.length;
          return (
            <Word key={i} progress={scrollYProgress} range={[start, Math.min(1, start + 2.5 / words.length)]}>
              {w}
            </Word>
          );
        })}
      </span>
    </Tag>
  );
}
