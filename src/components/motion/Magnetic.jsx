import { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useRichPointer } from './useMedia';

/**
 * Pulls its child toward the pointer, with the inner content travelling a little
 * further than the shell for a sense of depth. Springs back on leave.
 * Fine pointers with motion allowed only.
 */
export default function Magnetic({ children, strength = 0.3, className }) {
  const ref = useRef(null);
  const rich = useRichPointer();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const cfg = { stiffness: 200, damping: 16, mass: 0.5 };
  const sx = useSpring(x, cfg);
  const sy = useSpring(y, cfg);
  const ix = useTransform(sx, (v) => v * 0.35);
  const iy = useTransform(sy, (v) => v * 0.35);

  if (!rich) return <span className={`magnetic ${className || ''}`}>{children}</span>;

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.span ref={ref} className={`magnetic ${className || ''}`} style={{ x: sx, y: sy }} onPointerMove={onMove} onPointerLeave={reset}>
      <motion.span className="magnetic__inner" style={{ x: ix, y: iy }}>
        {children}
      </motion.span>
    </motion.span>
  );
}
