// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { runScenario } from '../../src/engine'
import { createSaveStore } from '../../src/platform/save'
import { Workbench } from '../../src/ui'

let root: Root
const box = () => window.localStorage
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
const control = (selector: string) => {
  const el = document.querySelector<HTMLElement>(selector)
  if (!el) throw new Error(`Missing ${selector}`)
  return el
}
const click = (selector: string) => act(() => control(selector).click())
const tick = () => (control('input[type="range"]') as HTMLInputElement).value
const open = () => {
  root = createRoot(document.body.appendChild(document.createElement('main')))
  act(() => root.render(<Workbench runScenario={runScenario} store={createSaveStore(box)} />))
}
const close = () => {
  act(() => root.unmount())
  document.body.replaceChildren()
}
const reopen = () => {
  act(() => window.dispatchEvent(new Event('pagehide')))
  close()
  open()
}

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  box().clear()
  open()
})

afterEach(() => {
  close()
  vi.useRealTimers()
})

const buildCacheAndRun = () => {
  click('.briefing .actions button:last-child')
  click('[data-tool="cache"]')
  click('.placement .primary')
  click('.run')
}

it('returns to the same tick after a refresh in the middle of a run', () => {
  buildCacheAndRun()
  for (let i = 0; i < 20; i++) act(() => vi.advanceTimersByTime(100))
  const seen = tick()
  expect(Number(seen)).toBeGreaterThan(5)
  reopen()
  expect(document.querySelector('.briefing')).toBeNull()
  expect(control('.notice').dataset.kind).toBe('welcome')
  expect(tick()).toBe(seen)
  expect(control('[data-tool="cache"]').hasAttribute('data-installed')).toBe(true)
})

it('keeps language, evidence and notes, and shows a saved result again', () => {
  click('.briefing [lang="hi-Latn"]')
  click('.briefing .preferences > button')
  buildCacheAndRun()
  expect(control('.outcome').dataset.pass).toBe('true')
  reopen()
  expect(control('.sc').lang).toBe('hi-Latn')
  click('.top-actions button:nth-child(2)')
  expect(all('.shown li[data-met="true"]').length).toBeGreaterThanOrEqual(2)
  click('.shown li[data-met="true"] button')
  expect(document.querySelector('.notebook')).toBeNull()
  expect(control('.outcome').dataset.pass).toBe('true')
})

it('gives no evidence for reading the notebook', () => {
  click('.briefing .actions button:last-child')
  click('.top-actions button:nth-child(2)')
  expect(all('.shown li[data-met="true"]')).toHaveLength(0)
})

it('starts over only after asking, and can bring the old game back', () => {
  buildCacheAndRun()
  click('.top-actions button:nth-child(2)')
  const data = '.pages section:last-child .actions'
  click(`${data} button:last-of-type`)
  expect(control('[data-tool="cache"]').hasAttribute('data-installed')).toBe(true)
  click(`${data}:last-child button:first-child`)
  expect(document.querySelector('.briefing')).not.toBeNull()
  click('.briefing .actions button:last-child')
  expect(control('[data-tool="cache"]').hasAttribute('data-installed')).toBe(false)
  click('.top-actions button:nth-child(2)')
  click(`${data} button:last-of-type`)
  expect(control('[data-tool="cache"]').hasAttribute('data-installed')).toBe(true)
})
