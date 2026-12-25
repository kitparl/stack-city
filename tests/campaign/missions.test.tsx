// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Campaign } from '../../src/campaign/App'
import { blank, campaignStore } from '../../src/campaign/profile'
import { catalog } from '../../src/campaign/ticket'
import { basic } from '../../src/modules/booking/model'
import { freshBooking } from '../../src/modules/booking/record'
import type { Answer, Dataset } from '../../src/modules/sql/data'
import { expected } from '../../src/modules/sql/data'
import { freshSQL } from '../../src/modules/sql/record'
import { makeSave } from '../../src/platform/save'

// The real SQLite path has its own tests. Here a query word picks the rows.
vi.mock('../../src/modules/sql/client', () => ({
  submit: async (sql: string, sets: Dataset[]): Promise<Answer> => ({
    ok: true,
    version: 'test',
    tables: sets.map((set) => {
      const all = set.tickets
        .filter((ticket) => ticket[2] === 'confirmed')
        .map(([id, seat]) => [id, seat])
      const right = expected(set).map((row) => [...row])
      const rows = sql.includes('right') ? right : sql.includes('short') ? right.slice(1) : all
      return { columns: ['id', 'seat'], rows }
    }),
  }),
}))

let root: Root
let store: ReturnType<typeof campaignStore>
const page = () => document.body.textContent ?? ''
const button = (label: string | RegExp) => {
  const found = [...document.querySelectorAll('button')].find((item) =>
    typeof label === 'string' ? item.textContent === label : label.test(item.textContent ?? ''),
  )
  if (!found) throw Error(`no button ${label}`)
  return found
}
const press = (label: string | RegExp) => act(async () => button(label).click())
const type = (text: string) =>
  act(async () => {
    const area = document.querySelector<HTMLTextAreaElement>('#sql')
    if (!area) throw Error('no editor')
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(area, text)
    area.dispatchEvent(new Event('input', { bubbles: true }))
  })
async function open(id: string, packs: Record<string, unknown> = {}) {
  window.history.replaceState(null, '', `#${id}`)
  store = campaignStore(catalog)
  store.write(makeSave({ ...blank().preferences, still: true }, packs as never))
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root.render(<Campaign registry={catalog} store={store} />))
  await vi.waitFor(() => {
    if (document.querySelector('[role=status]')?.textContent?.includes('Opening')) throw Error()
  })
  await act(async () => {})
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.localStorage.clear()
})
afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

it('tells a wrong seat from a right one and from a missing one', async () => {
  await open('TR-02')
  const tones = () =>
    [...document.querySelectorAll<HTMLElement>('.stand-tag')].map(
      (tag) => `${tag.textContent?.slice(0, 3)} ${tag.dataset.tone}`,
    )
  expect(tones().every((tone) => tone.endsWith('idle'))).toBe(true)
  await press('Run query')
  expect(tones()).toEqual(['A01 wrong', 'A02 idle', 'B12 lit', 'B13 wrong', 'C01 idle', 'C02 lit'])
  expect(page()).toContain('A01 (#101) should not be in your answer.')
  expect(document.querySelector('.ticket h3')?.textContent).toContain('A01')
  await type('short')
  await press('Run query')
  expect(tones()).toContain('B12 gap')
  expect(page()).toContain('B12 (#103) is missing from your answer.')
})

it('keeps hints free, and marks help only when the answer is shown', async () => {
  await open('TR-02', { 'TR-02': { ...freshSQL, attempts: 1 } })
  for (let i = 1; i <= 3; i++) await press(/hint/)
  const record = () => store.load().save?.packs['TR-02'] as typeof freshSQL
  expect(record().guided).toBe(false)
  await press('Show a worked answer')
  expect(record().guided).toBe(true)
  expect(page()).toContain('NOT EXISTS')
})

it('offers the challenge after the lists and the next mission after the challenge', async () => {
  await open('TR-02')
  expect(() => button(/Start the challenge/)).toThrow()
  await type('right')
  await press('Run query')
  await press('Start the challenge')
  expect(document.activeElement?.className).toBe('story')
  await type('right')
  await press('Run query')
  await press('Next: The last seat →')
  expect(window.location.hash).toBe('#TR-03')
})

it('plays any of the five situations without losing the test results', async () => {
  await open('TR-03')
  await press('Test all 5 situations')
  expect(page()).toContain('0 / 5 passed')
  await press(/^×Changed seat/)
  expect(page()).toContain('0 / 5 passed')
  expect(page()).toContain('C03')
  await press(/Write only if free/)
  await press(/Result saved with the booking/)
  await press('Test all 5 situations')
  expect(page()).toContain('5 / 5 passed')
  await press('Start the challenge')
  const record = store.load().save?.packs['TR-03']
  expect(record).toMatchObject({ policy: freshBooking.policy, plan: basic, challenge: true })
})

it('opens a debrief question once its mission is solved and explains a wrong answer', async () => {
  const policy = { claim: 'atomic', memory: 'durable' } as const
  await open('Report', {
    'TR-03': { ...freshBooking, tried: [policy], solved: policy, transfer: policy },
  })
  expect(document.querySelectorAll('.options')).toHaveLength(1)
  expect(page()).toContain('Pass the challenge in “The missing confirmations”')
  await press('Keep results in server memory')
  expect(page()).toContain('× Not quite. It answers repeats only until the server restarts.')
  await press(/^Write only if free/)
  expect(page()).toContain('✓ Yes.')
  expect(page()).not.toContain('Answer the question for')
})
