import { copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// GitHub Pages project site: https://devapp777.github.io/Fixwow/ (path is case-sensitive)
const BASE = '/Fixwow/'

// GitHub Pages has no SPA rewrites: serving index.html as 404.html lets deep
// links like /Fixwow/track/FW-261126-001 boot the app, and React Router (with
// basename = BASE_URL) renders the right route.
function spaFallback() {
  return {
    name: 'spa-404-fallback',
    apply: 'build',
    closeBundle() {
      const out = resolve(import.meta.dirname, 'dist')
      copyFileSync(resolve(out, 'index.html'), resolve(out, '404.html'))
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
  plugins: [demoBackendStub(connected), react(), spaFallback()],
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
