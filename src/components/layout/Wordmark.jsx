/** Typographic wordmark — crisp at any size and in both themes (the raster logo has a white box). */
export default function Wordmark({ size = 26 }) {
  return (
    <span className="wordmark" style={{ fontSize: size }}>
      <svg className="wordmark__mark" viewBox="0 0 64 64" width={size * 1.05} height={size * 1.05} aria-hidden="true">
        <rect width="64" height="64" rx="14" fill="var(--navy-900)" />
        <path d="M20 15h25v8H29v6h13v8H29v12h-9z" fill="#f6f3ee" />
        <circle cx="45" cy="45" r="5" fill="#ff6b00" />
      </svg>
      <span className="wordmark__text">
        Fix<span className="wordmark__wow">Wow</span>
      </span>
    </span>
  );
}
