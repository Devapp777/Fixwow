import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import useFocusTrap from './useFocusTrap';
import './overlay.css';

const spring = { type: 'spring', stiffness: 380, damping: 34, mass: 0.8 };

/** Accessible dialog: focus trap, Esc to close, click backdrop to close, spring entrance. */
/** Header used by Modal, exported for `bare` modals that render their own header/body/footer. */
export function ModalHeader({ id, eyebrow, title, onClose }) {
  return (
    <header className="modal__head">
      <div>
        {eyebrow && <p className="eyebrow eyebrow--accent">{eyebrow}</p>}
        {title && <h2 id={id} className="modal__title">{title}</h2>}
      </div>
      <button className="icon-btn" onClick={onClose} aria-label="Close dialog">
        <X size={20} />
      </button>
    </header>
  );
}

/**
 * `bare`: children render the header/body/footer themselves (used when they hold
 * state that should reset each time the modal opens — children unmount on close).
 */
export default function Modal({ open, onClose, title, eyebrow, children, size = 'md', footer, labelledBy, bare = false }) {
  const ref = useRef(null);
  const id = useId();
  useFocusTrap(ref, open, onClose);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy || `${id}-title`}
            tabIndex={-1}
            className={`modal modal--${size}`}
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98, transition: { duration: 0.18 } }}
            transition={spring}
          >
            {bare ? (
              children
            ) : (
              <>
                <ModalHeader id={`${id}-title`} eyebrow={eyebrow} title={title} onClose={onClose} />
                <div className="modal__body">{children}</div>
                {footer && <footer className="modal__foot">{footer}</footer>}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
