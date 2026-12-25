import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url))

export default defineConfig({
  root: path('src'),
  publicDir: false,
  server: {
    host: '127.0.0.1',
    fs: {
      strict: true,
      allow: ['src', 'content/ui', 'node_modules'].map(path),
      deny: ['**/.env*', '**/.git/**', '**/*.{pem,key}', '**/*.[pP][dD][fF]',
        '**/private-books/**', '**/.private-research/**'],
    },
  },
  build: { outDir: path('dist'), emptyOutDir: true },
})
