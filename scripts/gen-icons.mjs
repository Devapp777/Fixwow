// Generates PWA icons in public/icons/ from the FixWow mark (same geometry as public/favicon.svg).
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const out = resolve(import.meta.dirname, '../public/icons');
mkdirSync(out, { recursive: true });

const MARK = '<path d="M20 15h25v8H29v6h13v8H29v12h-9z" fill="#f6f3ee"/><circle cx="45" cy="45" r="5" fill="#ff6b00"/>';
// "any" purpose: the rounded tile from the favicon.
const tile = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0e2a47"/>' + MARK + '</svg>';
// Maskable: full-bleed navy, mark scaled to sit inside the 80% safe zone.
const maskable = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0e2a47"/><g transform="translate(32 32) scale(0.72) translate(-32.5 -32)">' + MARK + '</g></svg>';

const jobs = [
  ['icon-192.png', tile, 192],
  ['icon-512.png', tile, 512],
  ['icon-maskable-512.png', maskable, 512],
];
for (const [name, svg, size] of jobs) {
  await sharp(Buffer.from(svg), { density: (72 * size) / 64 }).resize(size, size).png({ compressionLevel: 9 }).toFile(resolve(out, name));
  console.log('wrote', name);
}
