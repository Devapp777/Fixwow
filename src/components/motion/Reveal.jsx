import { motion, useReducedMotion } from 'motion/react';

const ease = [0.2, 0.8, 0.2, 1];

/** Fade + 20px rise when scrolled into view. Use RevealGroup + RevealItem for staggers. */
export function Reveal({ as = 'div', children, delay = 0, y = 20, className, ...rest }) {
  const reduce = useReducedMotion();
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.55, ease, delay }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

export function RevealGroup({ as = 'div', children, stagger = 0.07, className, ...rest }) {
  const reduce = useReducedMotion();
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={className}
      initial={reduce ? false : 'hidden'}
      whileInView="show"
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger } } }}
      {...rest}
    >
      {children}
    </Comp>
  );
}

export function RevealItem({ as = 'div', children, className, y = 18, ...rest }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={className}
      variants={{ hidden: { opacity: 0, y }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }}
      {...rest}
    >
      {children}
    </Comp>
  );
}
