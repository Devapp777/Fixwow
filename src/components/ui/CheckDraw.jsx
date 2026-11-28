import { motion, useReducedMotion } from 'motion/react';

const EASE = [0.2, 0.8, 0.2, 1];

/** Success check that draws itself, then sends out a single soft ring. */
export default function CheckDraw({ size = 72 }) {
  const reduce = useReducedMotion();
  return (
    <span className="checkdraw-wrap" style={{ width: size, height: size }}>
      {!reduce && (
        <motion.span
          className="checkdraw-ring"
          aria-hidden="true"
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: [0.9, 1.7], opacity: [0.45, 0] }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.55 }}
        />
      )}
      <svg width={size} height={size} viewBox="0 0 72 72" className="checkdraw" aria-hidden="true">
        <motion.circle cx="36" cy="36" r="33" fill="none" stroke="var(--success)" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: EASE }} />
        <motion.path d="M22 37.5l9.5 9.5L51 27.5" fill="none" stroke="var(--success)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.42, ease: EASE }} />
      </svg>
    </span>
  );
}
