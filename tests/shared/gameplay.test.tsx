// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { copy } from '../../content/ui/messages'
import { fixtures } from '../../src/core/tr01/fixtures'
import { runScenario } from '../../src/engine'
import { Workbench } from '../../src/ui'

let root: Root
const simulate = vi.fn(runScenario)
const control = (selector: string) => {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) throw new Error(`Missing ${selector}`)
  return el
}
const click = (selector: string) => act(() => control(selector).click())
const metric = (id: string) => control(`[data-metric="${id}"] [data-value]`).textContent
const tick = () => (control('input[type="range"]') as HTMLInputElement).value
const install = (tool: string) => {
  click(`[data-tool="${tool}"]`)
  click('.placement .primary')
}

beforeEach(() => {
  vi.useFakeTimers()
  simulate.mockClear()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  root = createRoot(document.body.appendChild(document.createElement('main')))
  act(() => root.render(<Workbench runScenario={simulate} />))
  expect(simulate).not.toHaveBeenCalled()
  click('.briefing .actions button:last-child')
})

afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
})

it.each(fixtures)(
  'plays $id through the build tray and grades the actual engine run',
  ({ run, expected }) => {
    click('.top-actions .toggle')
    if (run.spec.mix === 'changed') click('.traffic button:last-of-type')
    for (const tool of run.spec.upgrades) install(tool)
    click('.run')
    expect(simulate).toHaveBeenCalledExactlyOnceWith(run.spec)
    expect(tick()).toBe('100')
    const final = run.frames.at(-1)
    for (const key of ['correct', 'pending', 'incorrect', 'cost'] as const) {
      expect(metric(key)).toBe(final?.[key].toLocaleString('en-US'))
    }
    expect(control('.outcome strong').textContent).toBe(copy.en.results[expected])
    expect(document.querySelector('.queue-count.open') !== null).toBe(expected !== 'retry')
    click('.top-actions [lang="hi-Latn"]')
    expect(control('.outcome strong').textContent).toBe(copy['hi-Latn'].results[expected])
    expect(tick()).toBe('100')
    expect(simulate).toHaveBeenCalledTimes(1)
  },
)

it('traces another request and replays the same recorded surge without a sample or rerun', () => {
  click('.traffic button:last-of-type')
  click('.first-action')
  const input = control('.request input')
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '40')
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(control('.tabpanel').textContent).toContain(copy.en.trace.notArrived(40, 1))
  click('.top-actions [lang="hi-Latn"]')
  click('.play')
  for (let i = 0; i < 6; i++) act(() => vi.advanceTimersByTime(100))
  click('.play')
  expect(tick()).toBe('7')
  expect(metric('pending')).toBe('42')
  expect(control('.asha text').textContent).toBe('#40')
  expect(control('[data-hop="complete"]').textContent).toContain(copy['hi-Latn'].trace.waited(3))
  click('.top-actions .toggle')
  click('.run')
  expect(metric('pending')).toBe('600')
  click('.play')
  expect(tick()).toBe('1')
  expect(metric('pending')).toBe('6')
  expect(simulate).toHaveBeenCalledTimes(1)
})

it('distinguishes a stale preview from a safe cache even when both drain the queue', () => {
  click('.top-actions .toggle')
  install('cache')
  click('.run')
  click('[data-tool="cache"]')
  click('[data-tool="cache"]')
  click('.routes label:nth-child(2) input')
  expect(control('.placement .primary').matches(':disabled')).toBe(true)
  click('.routes label:last-child input')
  click('.placement .primary')
  click('.run')
  expect(metric('pending')).toBe('0')
  expect(metric('incorrect')).toBe('300')
  expect(control('.outcome').textContent).toContain(copy.en.results.stale(300, 10))
  expect(control('.outcome').dataset.pass).toBe('false')
  click('#tab-results')
  expect(control('[data-compare="incorrect"]').textContent).toContain('+300')
  expect(document.querySelector('.queue-count.open')).toBeNull()
})

it('pauses for a briefing with the current mix and keeps the design on return', () => {
  click('.traffic button:last-of-type')
  install('cache')
  click('.run')
  click('.top-actions button:first-child')
  act(() => vi.advanceTimersByTime(500))
  expect(control('.briefing').textContent).toContain(copy.en.traffic.detail(3, 9))
  click('.briefing .actions button:last-child')
  expect(tick()).toBe('1')
  expect(metric('pending')).toBe('3')
  expect(control('.play').textContent).toBe(copy.en.timeline.play)
  expect(simulate).toHaveBeenCalledTimes(1)
})
