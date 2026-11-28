import { initials } from '../../lib/format';

const tones = ['#0e2a47', '#24507c', '#7a3a00', '#1f5e46', '#4a3b6b', '#5b4636'];

/** Initials avatar (no stock faces). Uses an uploaded photo if the seller added one. */
export default function Avatar({ name, photo, size = 44 }) {
  const label = initials(name);
  const tone = tones[[...String(name || 'FW')].reduce((a, c) => a + c.charCodeAt(0), 0) % tones.length];
  if (photo) {
    return <img src={photo} alt="" width={size} height={size} className="avatar" style={{ width: size, height: size }} loading="lazy" />;
  }
  return (
    <span className="avatar avatar--initials" style={{ width: size, height: size, background: tone, fontSize: size * 0.38 }} aria-hidden="true">
      {label}
    </span>
  );
}
