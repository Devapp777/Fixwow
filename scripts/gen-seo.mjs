// Writes public/sitemap.xml from src/lib/seo.js publicRoutes(). `--check` fails if it is stale.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { canonicalFor, publicRoutes } from '../src/lib/seo.js';

const file = resolve(import.meta.dirname, '../public/sitemap.xml');
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicRoutes().map((r) => `  <url><loc>${canonicalFor(r.path)}</loc><priority>${r.priority}</priority></url>`).join('\n')}
</urlset>
`;
if (process.argv.includes('--check')) {
  let cur = '';
  try { cur = readFileSync(file, 'utf8'); } catch { /* missing */ }
  if (cur !== xml) { console.error('public/sitemap.xml is stale: run npm run seo:sitemap'); process.exit(1); }
  console.log('sitemap.xml up to date');
} else {
  writeFileSync(file, xml);
  console.log(`wrote ${file}`);
}
