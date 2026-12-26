// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { copy } from '../../content/ui/messages'

it('mounts the playable entry and traces a real baseline beyond the fixture samples', async () => {
  window.location.hash = 'TR-01'
  document.body.innerHTML = '<main id="root"></main>'
  await import('../../src/main')
  const button = (selector: string) => {
    const control = document.querySelector<HTMLButtonElement>(selector)
    if (!control) throw new Error(`Missing ${selector}`)
    return control
  }
  await vi.waitFor(() =>
    expect(button('.briefing .primary').textContent).toBe(copy.en.briefing.trace),
  )
  expect(document.querySelector('.ribbon')).toBeNull()
  button('.briefing .primary').click()
  const tick = () => document.querySelector<HTMLInputElement>('input[type="range"]')?.value
  await vi.waitFor(() => expect(tick()).toBe('1'))
  for (const next of ['2', '3']) {
    button('.transport button:nth-child(2)').click()
    await vi.waitFor(() => expect(tick()).toBe(next))
  }
  expect(document.querySelector('[data-metric="pending"] [data-value]')?.textContent).toBe('18')
  expect(document.querySelector('[data-hop="complete"]')?.textContent).toContain(
    copy.en.trace.waited(1),
  )
})
