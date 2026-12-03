import { useEffect, useRef, useState } from 'react';
import { animate, useInView, useReducedMotion } from 'motion/react';

/** Counts up to `to` once when scrolled into view. */
export default function Counter({ to, duration = 1.2, prefix = '', suffix = '', format = (n) => Math.round(n).toLocaleString('en-IN') }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -15% 0px' });
  const reduce = useReducedMotion();
  const [val, setVal] = useState(reduce ? to : 0);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, to, { duration, ease: [0.2, 0.8, 0.2, 1], onUpdate: setVal });
    return () => controls.stop();
  }, [inView, reduce, to, duration]);

  return (
    <span ref={ref}>
      <span className="sr-only">{`${prefix}${format(to)}${suffix}`}</span>
      <span aria-hidden="true">{prefix}{format(reduce ? to : val)}{suffix}</span>
    </span>
  );
}
