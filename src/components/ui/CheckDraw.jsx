import { motion } from 'motion/react';

/** Success check that draws itself. */
export default function CheckDraw({ size = 72 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" className="checkdraw" aria-hidden="true">
      <motion.circle cx="36" cy="36" r="33" fill="none" stroke="var(--success)" strokeWidth="3" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }} />
      <motion.path d="M22 37.5l9.5 9.5L51 27.5" fill="none" stroke="var(--success)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35, delay: 0.42, ease: [0.2, 0.8, 0.2, 1] }} />
    </svg>
  );
}
