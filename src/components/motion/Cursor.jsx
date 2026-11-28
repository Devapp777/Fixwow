import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';

const INTERACTIVE = 'a, button, [role="button"], label, summary, select, [data-cursor]';
const TEXT_FIELDS = 'input, textarea, [contenteditable="true"]';

/**
 * Dot + trailing ring cursor. The ring grows over links/buttons and becomes a
 * labelled disc ("Book", "View") over elements carrying data-cursor.
 * Mounted only for fine pointers with motion allowed (see Layout); hidden over
 * text fields so the native I-beam shows.
 */
export default function Cursor() {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const rx = useSpring(x, { stiffness: 420, damping: 36, mass: 0.6 });
  const ry = useSpring(y, { stiffness: 420, damping: 36, mass: 0.6 });
  const [state, setState] = useState({ mode: 'idle', label: '' });
  const [visible, setVisible] = useState(false);
  const [down, setDown] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('has-cursor');
    let last = '';
    const onMove = (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      const t = e.target instanceof Element ? e.target : null;
      let next = { mode: 'idle', label: '' };
      if (t?.closest(TEXT_FIELDS)) next = { mode: 'text', label: '' };
      else {
        const labelled = t?.closest('[data-cursor]');
        if (labelled) next = { mode: 'label', label: labelled.getAttribute('data-cursor') };
        else if (t?.closest(INTERACTIVE)) next = { mode: 'hover', label: '' };
      }
      const key = next.mode + next.label;
      if (key !== last) {
        last = key;
        setState(next);
      }
    };
    const onLeave = () => setVisible(false);
    const onDown = () => setDown(true);
    const onUp = () => setDown(false);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    return () => {
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, [x, y]);

  const { mode, label } = state;
  const ringScale = mode === 'label' ? 2.4 : mode === 'hover' ? 1.55 : mode === 'text' ? 0 : 1;
  const show = visible && mode !== 'text';

  return (
    <div className="cursor" aria-hidden="true">
      <motion.div className="cursor__ring-pos" style={{ x: rx, y: ry }}>
        <motion.div
          className={`cursor__ring cursor__ring--${mode}`}
          animate={{ scale: down ? ringScale * 0.86 : ringScale, opacity: show ? 1 : 0 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
        />
        <AnimatePresence>
          {mode === 'label' && show && (
            <motion.span
              key={label}
              className="cursor__label"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
      <motion.div className="cursor__dot-pos" style={{ x, y }}>
        <motion.div className="cursor__dot" animate={{ scale: show && mode === 'idle' ? 1 : 0 }} transition={{ duration: 0.18 }} />
      </motion.div>
    </div>
  );
}
