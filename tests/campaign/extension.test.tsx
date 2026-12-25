// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { it, expect, vi } from 'vitest'
import { Campaign } from '../../src/campaign/App'
import { campaignStore } from '../../src/campaign/profile'
import { mastery, register } from '../../src/campaign/registry'
import { adapters, catalog, ticketPacks } from '../../src/campaign/ticket'
import { parseSave } from '../../src/platform/save'
import { pages, pagesAdapter, loadList, restore } from './fixtures/pages'

it('installs a lazy ninth subject, grades both paths, switches locales and preserves absent progress', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  window.localStorage.clear()
  window.history.replaceState(null, '', '#DB-09')
  const load = vi.fn(loadList)
  const all = register([...adapters, pagesAdapter(load)], [...ticketPacks, pages])
  expect(load).not.toHaveBeenCalled()
  expect([...catalog.keys()]).toEqual(['TR-01', 'TR-02', 'TR-03'])
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  const store = campaignStore(all)
  const render = async (registry: typeof all, profile: typeof store, key: string) =>
    act(async () => {
      root.render(<Campaign key={key} registry={registry} store={profile} />)
    })
  const click = (label: string) =>
    act(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(
        (b) => b.textContent === label,
      )
      if (!btn) throw Error(label)
      btn.click()
    })
  try {
    await render(all, store, 'initial')
    await act(async () => {
      await load.mock.results[0]?.value
    })
    expect(load).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain('Find key 73')
    click('P1')
    expect(document.body.textContent).toContain('P0 → P1 · 2 page reads · Try again')
    click('Hinglish')
    expect(document.body.textContent).toContain('Page dhoondo')
    click('P2')
    expect(document.body.textContent).toContain('P0 → P2 · 2 pages padhe · 73 mila')
    const file = JSON.stringify(store.load().save)
    const imported = parseSave(file)
    if (!imported.ok) throw Error('failed export')
    expect(mastery(all, imported.save.packs).get('DB1')).toEqual({
      skill: 'DB1',
      level: 'independent',
      value: 2,
    })
    expect(restore({ version: 0, leaf: 'P2' })).toEqual(imported.save.packs['DB-09'])
    const removed = campaignStore(catalog)
    expect(removed.replace(imported.save)).toBe(true)
    await render(catalog, removed, 'removed')
    expect(document.body.textContent).toContain('Ye pack nahi mila')
    click('English')
    expect(document.body.textContent).toContain('This pack is missing')
    const restored = campaignStore(all)
    await render(all, restored, 'reinstalled')
    expect(document.body.textContent).toContain('2 page reads · Found 73')
    expect(restored.load().save?.packs).toEqual(imported.save.packs)
    expect(restored.replace({ ...imported.save, packs: { 'DB-09': { version: 2 } } })).toBe(false)
    expect(restored.load().save?.packs).toEqual(imported.save.packs)
  } finally {
    act(() => root.unmount())
    window.localStorage.clear()
  }
})
