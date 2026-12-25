import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  root: path('src'),
  // One build works at the domain root and under a directory with a trailing slash.
  base: './',
  envDir: false,
  publicDir: false,
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  worker: { format: 'es' },
  server: {
    host: '127.0.0.1',
    fs: {
      strict: true,
      allow: ['src', 'content/ui', 'node_modules'].map(path),
      deny: [
        '**/.env*',
        '**/.git/**',
        '**/.npmrc',
        '**/*.{pem,key,p12,pfx}',
        '**/*.[pP][dD][fF]',
        '**/private-books/**',
        '**/.private-research/**',
      ],
    },
  },
  build: {
    outDir: path('dist'),
    emptyOutDir: true,
    // Three.js is one lazy chunk of about 650 kB, 170 kB compressed.
    chunkSizeWarningLimit: 700,
  },
})
