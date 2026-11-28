import { motion, useReducedMotion } from 'motion/react';

/** Hand-drawn line icons for the "How it works" steps. 48×48, 1.75 stroke. */
const ICONS = {
  book: ['M12 8h24a2 2 0 0 1 2 2v28a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z', 'M10 16h28', 'M17 4v8', 'M31 4v8', 'M17 27l5 5 9-10'],
  tech: ['M24 22a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M10 42c1.5-8 7-12 14-12s12.5 4 14 12', 'M31 33l3 3 6-7'],
  garage: ['M6 20L24 8l18 12', 'M10 18v22h28V18', 'M16 40V28h16v12', 'M16 33h16'],
  shield: ['M24 5l15 6v11c0 10-6.5 17-15 21C15.5 39 9 32 9 22V11z', 'M17 24l5 5 9-10'],
};

/** Strokes draw on when scrolled into view (pathLength). Static under reduced motion. */
export default function DrawIcon({ name, size = 48, className, delay = 0 }) {
  const reduce = useReducedMotion();
  const paths = ICONS[name] || [];
  return (
    <motion.svg
      className={`drawicon ${className || ''}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
    >
      {paths.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          variants={{
            hidden: { pathLength: 0, opacity: 0 },
            show: { pathLength: 1, opacity: 1, transition: { pathLength: { duration: 0.9, ease: [0.65, 0, 0.35, 1], delay: delay + i * 0.14 }, opacity: { duration: 0.01, delay: delay + i * 0.14 } } },
          }}
        />
      ))}
    </motion.svg>
  );
}
