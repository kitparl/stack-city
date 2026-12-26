// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Campaign } from '../../src/campaign/App'
import { campaignStore } from '../../src/campaign/profile'
import { catalog } from '../../src/campaign/ticket'
import { dailyRecord } from '../../src/modules/daily/record'
import { labRecord } from '../../src/modules/lab/model'
import { makeSave } from '../../src/platform/save'

let root: ReturnType<typeof createRoot>
const text = () => document.body.textContent ?? ''
const find = (label: string | RegExp) =>
  Array.from(document.querySelectorAll('button')).find((b) =>
    typeof label === 'string' ? b.textContent?.trim() === label : label.test(b.textContent ?? ''),
  )
const press = async (label: string | RegExp) => {
  const button = find(label)
  if (!button) throw Error(`no button ${label} in ${text().slice(0, 400)}`)
  await act(async () => button.click())
}
async function open(hash: string) {
  window.history.replaceState(null, '', hash ? `#${hash}` : '#')
  const store = campaignStore(catalog)
  if (!store.load().save)
    store.write(makeSave({ locale: 'en', still: true, view: 'map', quality: 'low' }, {}))
  await act(async () => root.render(<Campaign key={hash} registry={catalog} store={store} />))
  // The level is its own download, so the page first shows a waiting line.
  for (let i = 0; i < 200 && text().includes('Opening mission'); i++)
    await act(() => new Promise((done) => setTimeout(done, 20)))
  expect(text().includes('Opening mission')).toBe(false)
  return store
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.localStorage.clear()
  window.localStorage.setItem('stack-city/guide-seen', '1')
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

it('walks one level from the first failed run to three stars on the map', async () => {
  const store = await open('OPS-01')
  const record = () => labRecord.parse(store.load().save?.packs['OPS-01'])
  await press('Run it')
  expect(text()).toContain('1 of 3 checks passed')
  expect(record()).toMatchObject({ runs: 1, solved: null })
  await press(/^Show a hint/)
  await press(/^(Next hint|Show another|.*2 \/ 2)/)
  await press('Fill in a working setup')
  await press('Run it')
  expect(record().helped).toBe(true)
  expect(record().solved).not.toBeNull()
  await press('Now break it')
  await press('Run it')
  // The first repair is brought along, and the changed case breaks it.
  expect(record().transfer).toBeNull()
  const wait = document.querySelectorAll<HTMLInputElement>('.dial input')[1]
  if (!wait) throw Error('no slider')
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(wait, '10')
    wait.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(text()).toContain('You changed the setup')
  await press('Run it')
  expect(text()).toContain('It still holds')
  await press(/^It is a target to reach/)
  expect(text()).toContain('Not quite')
  await press(/^It tells you how much risk/)
  expect(text()).toContain('What to keep')
  expect(record()).toMatchObject({ explained: true, reviews: 0 })
  expect(find(/^Next: One processor/)).toBeDefined()

  await open('')
  expect(document.querySelector('h1')?.textContent).toContain('3 of 144 lights')
  expect(find(/^Signal Works/)?.textContent).toContain('3 of 9 stars')
  expect(document.querySelector('.go')?.textContent).toContain('One processor, many orders')
})

it('opens on the map, in both languages, without touching where the player stopped', async () => {
  const store = await open('')
  expect(document.querySelector('h1')?.textContent).toContain('The city is dark')
  await press(/^Event Station/)
  expect(text()).toContain('Deploy night')
  await press('Hinglish')
  expect(text()).toContain('Deploy ki raat')
  expect(store.load().save?.preferences.resume).toBeUndefined()
})

it('plays and keeps a daily problem', async () => {
  const store = await open('DAY-01')
  await press('Run it')
  const { days } = dailyRecord.parse(store.load().save?.packs['DAY-01'])
  expect(Object.keys(days)).toHaveLength(1)
  expect(text()).not.toContain('Explain it')
})

it('checks interview numbers but never grades the free text', async () => {
  const store = await open('INT-01')
  expect(find('Show what a strong answer covers')?.disabled).toBe(true)
  const type = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
  const [first, second] = document.querySelectorAll<HTMLInputElement>('.sum input')
  if (!first || !second) throw Error('no inputs')
  await type(first, '10k')
  await type(second, '1')
  await press('Check my numbers')
  expect(text()).toContain('Close enough')
  expect(text()).toContain('Too small')
  for (const area of document.querySelectorAll('textarea'))
    await type(area, 'A waiting room. '.repeat(8))
  await press('Show what a strong answer covers')
  expect(text()).toContain('0 of 8 covered')
  const mod = catalog.get('INT-01')
  expect(mod?.evidence(store.load().save?.packs['INT-01'])[0]?.level).toBe('introduced')
})
