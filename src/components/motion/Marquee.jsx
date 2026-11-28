/** Infinite horizontal strip. CSS-only; stops under prefers-reduced-motion. */
export default function Marquee({ items, speed = 40, label }) {
  const row = (hidden) => (
    <ul className="marquee__row" aria-hidden={hidden || undefined} role="list">
      {items.map((it, i) => (
        <li key={i} className="marquee__item">{it}</li>
      ))}
    </ul>
  );
  return (
    <div className="marquee" style={{ '--marquee-duration': `${speed}s` }} role="region" aria-label={label}>
      <div className="marquee__track">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
