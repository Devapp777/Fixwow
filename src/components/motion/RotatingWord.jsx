import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const EASE = [0.65, 0, 0.35, 1];
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (w) => (seg ? Array.from(seg.segment(w), (s) => s.segment) : Array.from(w));

/**
 * Kinetic word swap: the outgoing word's letters roll up and out of a mask while
 * the incoming word's letters roll in behind them, staggered left to right.
 * A thin accent rule underneath re-draws on each change.
 * Pauses on hover/focus, when the tab is hidden, and never runs under reduced motion.
 */
export default function RotatingWord({ words, interval = 2600, onChange, className }) {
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
  const word = words[index];
  const chars = graphemes(word);
  return (
    <span
      className={`rotator ${className || ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-live="off"
    >
      <span className="rotator__sizer" aria-hidden="true">{longest}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={word} className="rotator__word" initial="enter" animate="center" exit="exit">
          {chars.map((c, i) => (
            <motion.span
              key={i}
              className="rotator__char"
              variants={{
                enter: { y: '105%' },
                center: { y: '0%', transition: { duration: 0.6, ease: EASE, delay: i * 0.028 } },
                exit: { y: '-105%', transition: { duration: 0.45, ease: EASE, delay: i * 0.018 } },
              }}
            >
              {c}
            </motion.span>
          ))}
          {!reduce && (
            <motion.span
              className="rotator__rule"
              aria-hidden="true"
              variants={{
                enter: { scaleX: 0, originX: 0 },
                center: { scaleX: 1, originX: 0, transition: { duration: 0.8, ease: EASE, delay: 0.2 } },
                exit: { scaleX: 0, originX: 1, transition: { duration: 0.35, ease: EASE } },
              }}
            />
          )}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
