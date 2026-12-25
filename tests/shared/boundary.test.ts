import { resolve } from 'node:path'
import { isFileServingAllowed, resolveConfig } from 'vite'
import { expect, it } from 'vitest'

it('limits Vite file serving to the application and dependencies', async () => {
  const config = await resolveConfig({ configFile: resolve('vite.config.ts') }, 'serve')
  expect(config.publicDir).toBeFalsy()
  expect(config.envDir).toBe(false)
  const allowed = (file: string) => isFileServingAllowed(config, resolve(file))
  expect(allowed('src/main.tsx')).toBe(true)
  expect(allowed('content/ui/en.json')).toBe(true)
  for (const file of [
    'private-books/example.pdf',
    '.private-research/example.json',
    'docs/HANDOFF.md',
    '.git/config',
    '.env',
    'src/.env.local',
    'src/example.PdF',
    'src/.npmrc',
    'src/site.p12',
    'src/secret.key',
    'src/.private-research/a.json',
  ]) {
    expect(allowed(file)).toBe(false)
  }
})
