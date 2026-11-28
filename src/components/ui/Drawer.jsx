import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import useFocusTrap from './useFocusTrap';
import './overlay.css';

/** Side drawer (right by default) with focus trap and Esc to close. */
export default function Drawer({ open, onClose, title, children, footer, side = 'right', width = 440 }) {
  const ref = useRef(null);
  const id = useId();
  useFocusTrap(ref, open, onClose);
  const from = side === 'right' ? '100%' : '-100%';
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="overlay overlay--drawer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
          <motion.aside
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-t`}
            tabIndex={-1}
            className={`drawer drawer--${side}`}
            style={{ '--drawer-w': `${width}px` }}
            initial={{ x: from }}
            animate={{ x: 0 }}
            exit={{ x: from, transition: { duration: 0.22, ease: [0.65, 0, 0.35, 1] } }}
            transition={{ type: 'spring', stiffness: 340, damping: 36 }}
          >
            <header className="drawer__head">
              <h2 id={`${id}-t`} className="drawer__title">{title}</h2>
              <button className="icon-btn" onClick={onClose} aria-label="Close">
                <X size={20} />
              </button>
            </header>
            <div className="drawer__body">{children}</div>
            {footer && <footer className="drawer__foot">{footer}</footer>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
