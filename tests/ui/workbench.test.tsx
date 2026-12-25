// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copy } from '../../content/ui/messages'
import { mockRun } from '../../src/core/tr01/fixtures'
import { previewMessages } from '../../src/core/tr01/messages'
import { Workbench } from '../../src/ui'
import { sampleDesigns } from '../../src/ui/observe'

const en = copy.en
const hi = copy['hi-Latn']
let host: HTMLElement
let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(<Workbench runScenario={mockRun} samples={sampleDesigns(mockRun)} />))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const text = () => host.textContent ?? ''
const nameOf = (el: Element) => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
const controls = () => [...host.querySelectorAll<HTMLElement>('button, input, [role="tab"]')]
const find = (name: string) => {
  const found =
    controls().find((el) => nameOf(el) === name) ??
    controls().find((el) => nameOf(el).startsWith(name))
  if (!found) throw new Error(`No control named "${name}"`)
  return found as HTMLButtonElement
}
const click = (name: string) => act(() => find(name).click())
const key = (target: Element | null, value: string) =>
  act(() => {
    target?.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true }))
  })
const wait = () => act(() => vi.advanceTimersByTime(5000))
/** Timers chain through effects, so advance in separate act passes. */
const finish = () => {
  for (let i = 0; i < 4; i++) wait()
}
const install = (tool: 'api' | 'cache' | 'database') => {
  click(en.tools[tool].name)
  click(en.place.confirm)
}
const runTest = () => {
  click(en.run.test)
  finish()
}
const metric = (name: string) =>
  host.querySelector(`[data-metric="${name}"] [data-value]`)?.textContent

describe('first visit', () => {
  it('opens on the briefing with the trace action focused', () => {
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain(en.briefing.story)
    expect(document.activeElement?.textContent).toBe(en.briefing.trace)
  })

  it('closes with Escape and leaves focus on a usable control', () => {
    key(document.activeElement, 'Escape')
    expect(host.querySelector('[role="dialog"]')).toBeNull()
    expect(document.activeElement?.tagName).toBe('BUTTON')
  })

  it('labels the preview as simulated in each language', () => {
    expect(text()).toContain(previewMessages.en.notice(7))
    click('Hinglish')
    expect(text()).toContain(previewMessages['hi-Latn'].notice(7))
    expect(document.documentElement.lang).toBe('hi-Latn')
  })
})

describe('tracing', () => {
  it('reveals hops only as playback reaches them', () => {
    click(en.briefing.trace)
    expect(host.querySelectorAll('[data-hop]')).toHaveLength(3)
    expect(text()).not.toContain(en.trace.complete('database'))
    click(en.trace.stepOn)
    expect(host.querySelectorAll('[data-hop]')).toHaveLength(4)
    expect(text()).toContain(en.trace.waited(1))
  })

  it('says when a request has no observations', () => {
    click(en.briefing.trace)
    const input = host.querySelector<HTMLInputElement>('input[type="number"]')
    if (!input) throw new Error('No request input')
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '40')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(text()).toContain(en.trace.unsampled(40))
    expect(host.querySelectorAll('[data-hop]')).toHaveLength(0)
  })
})

describe('building and running', () => {
  beforeEach(() => click(en.briefing.explore))

  it('confirms a placement, runs the samples and reports an efficient pass', () => {
    install('cache')
    expect(metric('cost')).toBe('3')
    runTest()
    expect(metric('correct')).toBe('1,200')
    expect(metric('pending')).toBe('0')
    expect(text()).toContain(en.results.efficient)
    expect(text()).toContain(en.results.noCredit)
  })

  it('cancels a placement with Escape, spends nothing and restores focus', () => {
    click(en.tools.cache.name)
    key(document.activeElement, 'Escape')
    expect(metric('cost')).toBe('0')
    expect(nameOf(document.activeElement as Element)).toContain(en.tools.cache.name)
  })

  it('removes an installed tool and can undo that', () => {
    install('api')
    click(en.tools.api.installed)
    expect(metric('cost')).toBe('0')
    click(en.run.undo)
    expect(metric('cost')).toBe('2')
  })

  it('blocks overspend with a reason', () => {
    install('database')
    click(en.tools.api.name)
    expect(text()).toContain(previewMessages.en['design.overBudget'])
    expect(find(en.place.confirm).disabled).toBe(true)
  })

  it('requires the database for live checks, and never invents the unsafe preview', () => {
    click(en.tools.cache.name)
    click(en.place.liveRoute)
    expect(text()).toContain(previewMessages.en['design.liveRequiresDatabase'])
    expect(find(en.place.confirm).disabled).toBe(true)
    click(en.place.unsafe)
    click(en.place.confirm)
    runTest()
    expect(text()).toContain(previewMessages.en['fixture.unavailable'])
    expect(metric('correct')).toBe('–')
  })

  it('offers listed samples when a design has none', () => {
    click(en.traffic.changed)
    runTest()
    expect(text()).toContain(previewMessages.en['fixture.unavailable'])
    click(en.problem.sample('changed', ['cache']))
    runTest()
    expect(metric('pending')).toBe('300')
  })

  it('compares the same workload against the first run', () => {
    runTest()
    install('cache')
    runTest()
    click(en.tabs.results)
    const row = host.querySelector('[data-compare="pending"]')
    expect(row?.textContent).toContain('600')
    expect(row?.textContent).toContain('−600')
  })

  it('keeps the design, tick and results across a language switch', () => {
    install('cache')
    click(en.run.test)
    click(en.timeline.pause)
    click('Hinglish')
    expect(metric('cost')).toBe('3')
    expect(metric('correct')).toBe('12')
    expect(find(hi.timeline.play).disabled).toBe(false)
    expect(text()).toContain(hi.timeline.endOfTick(1))
  })

  it('jumps straight to the result when motion is reduced', () => {
    click(en.top.motion)
    click(en.run.test)
    expect(metric('pending')).toBe('600')
  })

  it('pauses when the tab is hidden', () => {
    click(en.run.test)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    finish()
    hidden.mockRestore()
    expect(text()).toContain(en.timeline.endOfTick(1))
  })

  it('locks edits while looking back until the player branches', () => {
    runTest()
    click(en.timeline.tick(2))
    expect(find(en.tools.cache.name).disabled).toBe(true)
    click(en.run.branch)
    expect(find(en.tools.cache.name).disabled).toBe(false)
  })

  it('reveals hints one at a time', () => {
    expect(text()).not.toContain(en.hints.list[0] ?? '')
    click(en.hints.next)
    expect(text()).toContain(en.hints.list[0])
    expect(text()).not.toContain(en.hints.list[1] ?? '')
  })

  it('moves between tabs with the arrow keys', () => {
    act(() => find(en.tabs.mission).focus())
    key(document.activeElement, 'ArrowRight')
    expect(document.activeElement?.textContent).toBe(en.tabs.inspect)
    expect(document.activeElement?.getAttribute('aria-selected')).toBe('true')
  })

  it('inspects a component chosen from the district', () => {
    click(en.scene.node('database'))
    expect(host.querySelector('[role="tabpanel"]')?.textContent).toContain(en.nodes.database.about)
    expect(hi.nodes.database.about).not.toBe(en.nodes.database.about)
  })
})

describe('focus stays usable for keyboard play', () => {
  /** A real keyboard press focuses the control before activating it. */
  const press = (name: string) =>
    act(() => {
      const control = find(name)
      control.focus()
      control.click()
    })
  const region = () => document.activeElement?.closest('[data-region]')?.getAttribute('data-region')

  it('lands in the trace panel after tracing from the briefing', () => {
    press(en.briefing.trace)
    expect(region()).toBe('panel')
  })

  it('stays in the panel when Step forward disappears', () => {
    press(en.briefing.trace)
    press(en.trace.stepOn)
    expect(document.activeElement?.isConnected).toBe(true)
    expect(region()).toBe('panel')
  })

  it('keeps focus on Run test while the run plays and after it ends', () => {
    press(en.briefing.explore)
    press(en.run.test)
    expect(document.activeElement?.textContent).toBe(en.run.test)
    finish()
    expect(document.activeElement?.textContent).toBe(en.run.test)
  })

  it('stays in the tray when Branch disappears', () => {
    press(en.briefing.explore)
    press(en.run.test)
    finish()
    press(en.timeline.tick(2))
    press(en.run.branch)
    expect(region()).toBe('tray')
  })

  it('stays in the district when a sample list closes', () => {
    press(en.briefing.explore)
    press(en.traffic.changed)
    press(en.run.test)
    press(en.problem.sample('changed', ['cache']))
    expect(region()).toBe('district')
  })

  it('returns to the Briefing button when a reopened briefing closes', () => {
    press(en.briefing.trace)
    press(en.top.briefing)
    key(document.activeElement, 'Escape')
    expect(document.activeElement?.textContent).toBe(en.top.briefing)
  })
})

const type = (value: string) => {
  const input = host.querySelector<HTMLInputElement>('input[type="number"]')
  if (!input) throw new Error('No request input')
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const currentHop = () => host.querySelector('[data-hop] [aria-current="step"]')?.textContent

describe('review findings', () => {
  it('keeps the request box in step with the request being traced', () => {
    click(en.briefing.trace)
    type('40')
    click(en.timeline.reset)
    click(en.trace.start)
    expect(host.querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('12')
  })

  it('follows the newest hop again once playback moves', () => {
    click(en.briefing.trace)
    click(en.trace.admit('gateway'))
    expect(currentHop()).toContain(en.trace.admit('gateway'))
    click(en.trace.stepOn)
    expect(currentHop()).toContain(en.trace.complete('database'))
  })

  it('locks again when the player looks back after branching', () => {
    click(en.briefing.explore)
    runTest()
    click(en.timeline.tick(2))
    click(en.run.branch)
    click(en.timeline.tick(1))
    expect(find(en.tools.cache.name).disabled).toBe(true)
  })

  it('labels the unsafe route as a preview', () => {
    click(en.briefing.explore)
    click(en.tools.cache.name)
    click(en.place.liveRoute)
    click(en.place.unsafe)
    click(en.place.confirm)
    expect(text()).toContain(en.preview.unsafe)
  })

  it('shows the traffic forecast back beside the surge result', () => {
    click(en.briefing.explore)
    install('cache')
    runTest()
    click(en.transfer.yes)
    click(en.transfer.go)
    runTest()
    expect(text()).toContain(en.transfer.recap(en.transfer.yes, '300'))
  })
})

/** Test double for the integrated engine: every tick, every request. Not a simulation. */
const everyTick: typeof mockRun = (spec) => {
  const base = mockRun(spec)
  const first = base.frames[0]
  if (!first) throw new Error('No frame')
  return {
    ...base,
    source: 'engine',
    frames: Array.from({ length: 100 }, (_, i) => ({ ...first, tick: i + 1 })),
  }
}

describe('ready for a complete engine', () => {
  beforeEach(() => {
    act(() => root.unmount())
    root = createRoot(host)
    act(() => root.render(<Workbench runScenario={everyTick} />))
    click(en.briefing.trace)
  })

  it('drops the sample labels and offers a slider over every tick', () => {
    expect(text()).not.toContain(previewMessages.en.notice(10))
    expect(text()).not.toContain(en.preview.tag)
    expect(host.querySelector('input[type="range"]')?.getAttribute('max')).toBe('100')
  })

  it('plays 100 ticks in about ten seconds', () => {
    click(en.timeline.play)
    for (let i = 0; i < 10; i++) act(() => vi.advanceTimersByTime(100))
    expect(text()).toContain(en.timeline.endOfTick(11))
  })

  it('says a later request has not arrived instead of calling it unsampled', () => {
    type('1000')
    expect(text()).toContain(en.trace.notArrived(1000, 1))
  })
})
