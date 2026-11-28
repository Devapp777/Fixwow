import { motion, useReducedMotion } from 'motion/react';

const EASE = [0.76, 0, 0.24, 1];

/**
 * Clip-path wipe on scroll-in: the frame opens left to right while the image
 * settles from a slight zoom. Only clip-path and transform animate.
 */
export default function ImageReveal({ children, className, direction = 'left', delay = 0, ...rest }) {
  const reduce = useReducedMotion();
  const from = { left: 'inset(0% 100% 0% 0%)', up: 'inset(100% 0% 0% 0%)', right: 'inset(0% 0% 0% 100%)' }[direction];
  if (reduce) return <div className={`imgrev ${className || ''}`} {...rest}>{children}</div>;
  return (
    <motion.div
      className={`imgrev ${className || ''}`}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -15% 0px' }}
      variants={{ hidden: { clipPath: from }, show: { clipPath: 'inset(0% 0% 0% 0%)', transition: { duration: 1.1, ease: EASE, delay } } }}
      {...rest}
    >
      <motion.div
        className="imgrev__inner"
        variants={{ hidden: { scale: 1.18 }, show: { scale: 1, transition: { duration: 1.5, ease: [0.2, 0.8, 0.2, 1], delay } } }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
