import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/** Vertical slot-machine word swap. Pauses on hover/focus and when the tab is hidden. */
export default function RotatingWord({ words, interval = 2400, onChange, className }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (paused || reduce) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      setIndex((i) => (i + 1) % words.length);
    }, interval);
    return () => clearInterval(id);
  }, [paused, reduce, interval, words.length]);

  useEffect(() => {
    onChange?.(index);
  }, [index, onChange]);

  const longest = words.reduce((a, w) => (w.length > a.length ? w : a), '');
  return (
    <span
      className={`rotator ${className || ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-live="off"
    >
      <span className="rotator__sizer" aria-hidden="true">{longest}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={words[index]}
          className="rotator__word"
          initial={{ y: '130%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-130%', opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        >
          {words[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
