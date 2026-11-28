import { useId, useState } from 'react';
import { Plus } from 'lucide-react';

/**
 * Accessible disclosure list. Panels open with a CSS grid-rows transition
 * (0fr → 1fr) so height animates smoothly without measuring; content fades/rises in.
 * Reduced motion: instant via the global reduced-motion rule.
 */
export default function Accordion({ items, className }) {
  const [open, setOpen] = useState(0);
  const uid = useId();
  return (
    <div className={`acc ${className || ''}`}>
      {items.map(([q, a], i) => {
        const isOpen = open === i;
        const bid = `${uid}-b${i}`;
        const pid = `${uid}-p${i}`;
        return (
          <div className={`acc__item ${isOpen ? 'is-open' : ''}`} key={q}>
            <h3 className="acc__h">
              <button id={bid} className="acc__btn" aria-expanded={isOpen} aria-controls={pid} onClick={() => setOpen(isOpen ? -1 : i)}>
                <span className="acc__q">{q}</span>
                <span className="acc__icon" aria-hidden="true"><Plus size={18} /></span>
              </button>
            </h3>
            <div id={pid} role="region" aria-labelledby={bid} className="acc__panel" inert={!isOpen || undefined}>
              <div className="acc__clip">
                <p className="acc__a">{a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
