import { useId } from 'react';
import { motion } from 'motion/react';

/**
 * Pill tabs/filters with a shared-layout animated indicator.
 * items: [{ id, label, count? }]. Renders buttons with aria-pressed (filter semantics).
 */
export default function Tabs({ items, value, onChange, scroll = false, label, size }) {
  const group = useId();
  return (
    <div className={`chip-row ${scroll ? 'chip-row--scroll' : ''}`} role="group" aria-label={label}>
      {items.map((it) => {
        const active = it.id === value;
        return (
          <button key={it.id} type="button" className={`chip ${size === 'sm' ? 'chip--sm' : ''}`} aria-pressed={active} onClick={() => onChange(it.id)}>
            {active && <motion.span layoutId={`tabs-${group}`} className="chip__bg" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            {it.icon}
            <span>{it.label}</span>
            {it.count != null && <span className="chip__count">{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
