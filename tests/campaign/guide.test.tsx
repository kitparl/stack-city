// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Campaign } from '../../src/campaign/App'
import { blank, campaignStore } from '../../src/campaign/profile'
import { catalog } from '../../src/campaign/ticket'
import { createSaveStore, makeSave, type SaveStore } from '../../src/platform/save'

let root: Root | null = null
const dialog = () => document.querySelector('.guide[role="dialog"]')
const badge = () => document.querySelector<HTMLButtonElement>('.save-badge')
const button = (label: string | RegExp) => {
  const found = [...document.querySelectorAll('button')].find((item) =>
    typeof label === 'string' ? item.textContent === label : label.test(item.textContent ?? ''),
  )
  if (!found) throw Error(`no button ${label}`)
  return found
}
const press = (label: string | RegExp) => act(async () => button(label).click())

async function open(id: string, store: SaveStore) {
  window.history.replaceState(null, '', `#${id}`)
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root?.render(<Campaign registry={catalog} store={store} />))
  await vi.waitFor(() => {
    if (document.querySelector('[role=status]')?.textContent?.includes('Opening')) throw Error()
  })
  await act(async () => {})
}
const close = () => {
  act(() => root?.unmount())
  root = null
  document.body.replaceChildren()
}
const played = () => {
  const store = campaignStore(catalog)
  store.write(makeSave({ ...blank().preferences, still: true }, {}))
  return store
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.localStorage.clear()
})
afterEach(close)

it('opens the guide on a first visit and remembers that it was closed', async () => {
  await open('TR-02', campaignStore(catalog))
  expect(dialog()).not.toBeNull()
  expect(document.querySelector('.sc.campaign')?.hasAttribute('inert')).toBe(true)
  for (const heading of ['What is Stack City?', 'Districts and extras', 'Your progress is saved'])
    expect(dialog()?.textContent).toContain(heading)
  await press('Start playing')
  expect(dialog()).toBeNull()
  expect(document.querySelector('.sc.campaign')?.hasAttribute('inert')).toBe(false)
  close()
  await open('TR-02', campaignStore(catalog))
  expect(dialog()).toBeNull()
})

it('stays closed for a returning player until asked for', async () => {
  await open('TR-03', played())
  expect(dialog()).toBeNull()
  // A real click focuses the button first.
  button('How to play').focus()
  await press('How to play')
  expect(dialog()).not.toBeNull()
  await act(async () =>
    dialog()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
  )
  expect(dialog()).toBeNull()
  expect(document.activeElement?.textContent).toBe('How to play')
})

it('switches the guide to Hinglish without changing the game language', async () => {
  const store = played()
  await open('TR-02', store)
  await press('How to play')
  await act(async () => dialog()?.querySelector<HTMLButtonElement>('[lang="hi-Latn"]')?.click())
  expect(dialog()?.textContent).toContain('Stack City kaise khelein')
  expect(store.load().save?.preferences.locale).toBe('en')
})

it('shows that progress is saved and opens the saving section from the badge', async () => {
  const store = played()
  await open('Report', store)
  expect(badge()?.textContent).toContain('Saved on this device')
  expect(badge()?.dataset.state).toBe('saved')
  await act(async () => badge()?.click())
  expect(document.activeElement?.textContent).toBe('Your progress is saved')
  expect(dialog()?.querySelector('.guide-status')?.textContent).toContain('Saved on this device')
  expect(button('Download save file')).toBeTruthy()
})

it('puts the guide and save badge in the TR-01 top bar and pauses nothing it cannot see', async () => {
  await open('TR-01', played())
  const top = document.querySelector('.topbar .top-actions')
  expect(top?.querySelector('.save-badge')).not.toBeNull()
  await press('How to play')
  expect(dialog()).not.toBeNull()
  expect(document.querySelector('.guide-behind')?.hasAttribute('inert')).toBe(true)
  await press('Close')
  expect(dialog()).toBeNull()
})

it('reports saving, autosave before anything is kept, and a browser that refuses', () => {
  const fresh = campaignStore(catalog)
  const first = fresh.status?.()
  expect(first).toEqual({ state: 'idle', at: null })
  expect(fresh.status?.()).toBe(first)
  const heard = vi.fn()
  fresh.watch?.(heard)
  const save = makeSave(blank().preferences, {})
  fresh.write(save)
  expect(fresh.status?.()).toEqual({ state: 'saved', at: save.savedAt })
  expect(heard).toHaveBeenCalledTimes(1)
  fresh.write(save)
  expect(heard).toHaveBeenCalledTimes(1)
  fresh.reset()
  expect(fresh.status?.().state).toBe('idle')

  const refused = campaignStore(
    catalog,
    createSaveStore(() => ({
      getItem: () => null,
      setItem: () => {
        throw Error('quota')
      },
      removeItem: () => {},
    })),
  )
  refused.write(save)
  expect(refused.status?.().state).toBe('off')
})
