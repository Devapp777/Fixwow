import { useRef } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useRichPointer } from './useMedia';

/**
 * Perspective tilt toward the pointer with a soft light glare that follows it.
 * Fine pointers with motion allowed only; elsewhere it renders a plain wrapper.
 */
export default function Tilt({ children, max = 6, className, glare = true, ...rest }) {
  const rich = useRichPointer();
  const ref = useRef(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const cfg = { stiffness: 220, damping: 22, mass: 0.5 };
  const rotateY = useSpring(useTransform(px, [0, 1], [-max, max]), cfg);
  const rotateX = useSpring(useTransform(py, [0, 1], [max, -max]), cfg);
  const gx = useTransform(px, (v) => `${v * 100}%`);
  const gy = useTransform(py, (v) => `${v * 100}%`);
  const glareOpacity = useSpring(0, { stiffness: 200, damping: 30 });
  const bg = useMotionTemplate`radial-gradient(520px circle at ${gx} ${gy}, rgba(255,255,255,0.22), rgba(255,255,255,0) 45%)`;

  if (!rich) {
    return (
      <div className={`tilt ${className || ''}`} {...rest}>
        {children}
      </div>
    );
  }

  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width);
    py.set((e.clientY - r.top) / r.height);
    glareOpacity.set(1);
  };
  const onLeave = () => {
    px.set(0.5);
    py.set(0.5);
    glareOpacity.set(0);
  };

  return (
    <div className={`tilt tilt--on ${className || ''}`} {...rest}>
      <motion.div ref={ref} className="tilt__inner" style={{ rotateX, rotateY }} onPointerMove={onMove} onPointerLeave={onLeave}>
        {children}
        {glare && <motion.span className="tilt__glare" aria-hidden="true" style={{ background: bg, opacity: glareOpacity }} />}
      </motion.div>
    </div>
  );
}
