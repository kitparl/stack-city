// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'

it('mounts the lead entry with a fixture-only notice before U1', async () => {
  document.body.innerHTML = '<main id="root"></main>'
  await import('../../src/main')
  await vi.waitFor(() => expect(document.querySelector('#root')?.textContent?.trim()).toBeTruthy())
  if (!Object.keys(import.meta.glob('../../src/ui/index.tsx')).length) {
    expect(document.body.textContent).toContain('7 simulated fixtures. No live simulation.')
    expect(document.querySelector('[lang="hi-Latn"]')?.textContent).toContain(
      '7 simulated samples hain',
    )
  }
})
