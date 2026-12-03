import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { canonicalFor, fullTitle, localBusinessJsonLd, publicRoutes } from './src/lib/seo.js'

// GitHub Pages project site: https://devapp777.github.io/Fixwow/ (path is case-sensitive)
const BASE = '/Fixwow/'

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Swap the per-route head values in a copy of the built index.html. */
function withHead(html, { title, description, url, noindex }) {
  const meta = (attr, key, value) => {
    const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`)
    html = html.replace(re, `$1${esc(value)}$2`)
  }
  if (title) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    meta('property', 'og:title', title)
    meta('name', 'twitter:title', title)
  }
  if (description) {
    meta('name', 'description', description)
    meta('property', 'og:description', description)
    meta('name', 'twitter:description', description)
  }
  if (url) {
    meta('property', 'og:url', url)
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${esc(url)}$2`)
  }
  if (noindex) {
    meta('name', 'robots', 'noindex, nofollow')
    html = html.replace(/\s*<link rel="canonical"[^>]*>/, '').replace(/\s*<meta property="og:url"[^>]*>/, '')
  }
  return html
}

const stripHero = (html) => html.replace(/\s*<!-- Hero image.*?-->/s, '').replace(/\s*<link [^>]*data-hero-preload[^>]*>/g, '')

// JSON-LD LocalBusiness in every page head, built from companyInfo/cities.
function seoHead() {
  return {
    name: 'fixwow-seo-head',
    transformIndexHtml() {
      return [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify(localBusinessJsonLd()).replace(/</g, '\\u003c'), injectTo: 'head' }]
    },
  }
}

// Route path → the lazy page module it renders (src/App.jsx), for modulepreload.
function pageFor(path) {
  if (path.startsWith('/services')) return 'Services'
  if (path.startsWith('/in/')) return 'CityLanding'
  const map = { '/garage': 'Garage', '/marketplace': 'Marketplace', '/marketplace/cars': 'MarketCars', '/marketplace/bikes': 'MarketBikes', '/marketplace/electronics': 'MarketElectronics', '/partner': 'Partner', '/about': 'About', '/contact': 'Contact', '/privacy': 'Privacy', '/terms': 'Terms' }
  return map[path] || null
}

// GitHub Pages has no SPA rewrites. Each public route gets its own
// dist/<route>/index.html (200 status, route-specific title/description/OG for
// crawlers and link previews). Everything else (track links, seller pages, ops)
// falls through to 404.html, a noindex copy of index.html that boots the app,
// and React Router (with basename = BASE_URL) renders the right route.
// Each route page also gets modulepreload/preload hints for its lazy chunk and CSS,
// so the route's JS is fetched in parallel with the entry instead of after it.
function spaFallback(base) {
  const pages = new Map()
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    generateBundle(_, bundle) {
      for (const c of Object.values(bundle)) {
        const m = c.type === 'chunk' && c.isDynamicEntry && c.facadeModuleId?.match(/\/src\/pages\/(\w+)\.jsx$/)
        if (m) pages.set(m[1], { js: [c.fileName, ...c.imports], css: [...(c.viteMetadata?.importedCss || [])] })
      }
    },
    closeBundle() {
      const out = resolve(import.meta.dirname, 'dist')
      const html = readFileSync(resolve(out, 'index.html'), 'utf8')
      for (const r of publicRoutes()) {
        if (r.path === '/') continue
        const dir = resolve(out, r.path.replace(/^\//, ''))
        mkdirSync(dir, { recursive: true })
        let page = withHead(html, { title: fullTitle(r.title), description: r.description, url: canonicalFor(r.path) })
        if (!r.path.startsWith('/in/')) page = stripHero(page)
        const p = pages.get(pageFor(r.path))
        if (p) {
          const already = new Set([...page.matchAll(/(?:href|src)="([^"]+)"/g)].map((x) => x[1]))
          const hints = [
            ...p.js.map((f) => base + f).filter((u) => !already.has(u)).map((u) => `<link rel="modulepreload" crossorigin href="${u}">`),
            ...p.css.map((f) => base + f).filter((u) => !already.has(u)).map((u) => `<link rel="preload" as="style" href="${u}">`),
          ]
          page = page.replace('</head>', `  ${hints.join('\n    ')}\n  </head>`)
        }
        writeFileSync(resolve(dir, 'index.html'), page)
      }
      writeFileSync(resolve(out, '404.html'), stripHero(withHead(html, { noindex: true })))
    },
  }
}

// Demo builds: replace the Supabase adapter with an empty module so supabase-js
// is not even emitted into dist/ (the dynamic import sits in a dead branch).
function demoBackendStub(connected) {
  const STUB = '\0fixwow-supabase-stub'
  return {
    name: 'fixwow-demo-backend-stub',
    enforce: 'pre',
    resolveId(source) {
      if (!connected && /\/adapters\/supabase(\.js)?$/.test(source)) return STUB
    },
    load(id) {
      if (id === STUB) return 'export {}'
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')
  // Compile-time switch: without Supabase keys the backend adapter is dropped
  // from the build entirely (demo mode, localStorage only).
  const connected = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY)
  return {
  plugins: [demoBackendStub(connected), react(), seoHead(), spaFallback(BASE)],
  base: BASE,
  define: { __FW_CONNECTED__: JSON.stringify(connected) },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion') || id.includes('node_modules/motion-dom') || id.includes('node_modules/motion-utils')) return 'motion'
          if (id.includes('node_modules/@supabase')) return 'supabase'
          if (id.includes('node_modules/react-router')) return 'router'
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
        },
      },
    },
  },
}
})
