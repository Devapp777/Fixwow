import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';

const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789#%&/+';
const DIGITS = '0123456789';

/**
 * Decode effect: characters cycle through glyphs and lock in left to right.
 * The final text sits underneath as an invisible sizer, so nothing reflows.
 * Plays once on scroll-in (or on hover when replayOnHover). Static under reduced motion.
 */
export default function Scramble({ text, as: Tag = 'span', className, duration = 900, replayOnHover = false, ...rest }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' });
  const reduce = useReducedMotion();
  const [out, setOut] = useState(text);
  const [run, setRun] = useState(0);
  const str = String(text);

  useEffect(() => {
    if (!inView || reduce) return;
    const pool = /^[\d₹,.\s+%×-]+$/.test(str) ? DIGITS : GLYPHS;
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const locked = Math.floor(p * str.length);
      let s = '';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (i < locked || /[\s₹,.·:–-]/.test(ch)) s += ch;
        else s += pool[(Math.random() * pool.length) | 0];
      }
      setOut(s);
      if (p < 1) raf = requestAnimationFrame(tick);
      else setOut(str);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, str, duration, run]);

  return (
    <Tag
      ref={ref}
      className={`scramble ${className || ''}`}
      onMouseEnter={replayOnHover ? () => setRun((r) => r + 1) : undefined}
      {...rest}
    >
      <span className="sr-only">{str}</span>
      <span className="scramble__sizer" aria-hidden="true">{str}</span>
      <span className="scramble__out" aria-hidden="true">{reduce ? str : out}</span>
    </Tag>
  );
}
