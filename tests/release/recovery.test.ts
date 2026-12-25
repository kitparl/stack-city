import { expect, it } from 'vitest'
import { campaignStore } from '../../src/campaign/profile'
import { catalog } from '../../src/campaign/ticket'
import { createSaveStore, makeSave, parseSave } from '../../src/platform/save'
import { freshBooking } from '../../src/modules/booking/record'
import { freshSQL } from '../../src/modules/sql/record'
import { createSession } from '../../src/ui/session'
import { emptyJournal, toRecord } from '../../src/ui/progress'

const prefs = { locale: 'hi-Latn', still: true, view: 'map', quality: 'auto' } as const
const legacy = makeSave(prefs, {
  'TR-01': toRecord(createSession(), { ...emptyJournal(), note: 'gate' }),
  future: { foo: ['saved'] },
})
const slot = 'stack-city/save'
function fixture(text: string) {
  const db = new Map([[slot, text]])
  let fail = false
  const open = () =>
    campaignStore(
      catalog,
      createSaveStore(() => ({
        getItem: (k) => db.get(k) ?? null,
        setItem: (k, v) => {
          if (fail && k === slot) throw Error('quota')
          db.set(k, v)
        },
        removeItem: (k) => db.delete(k),
      })),
    )
  return {
    open,
    db,
    blocked: (b: boolean) => {
      fail = b
    },
  }
}
it('upgrades a pre-campaign record without resume and keeps other subjects', () => {
  const f = fixture(JSON.stringify(legacy))
  const store = f.open()
  expect(store.load().save).toEqual(legacy)
  const changed = makeSave({ ...prefs, resume: 'TR-02' }, { ...legacy.packs, 'TR-02': freshSQL })
  expect(store.write(changed)).toBe(true)
  expect(f.open().load().save).toEqual(changed)
  expect(store.replace(legacy)).toBe(true)
  expect(store.previous()).toEqual(changed)
})
it('normalizes older campaign records without mutating the imported object', () => {
  const partial: Partial<typeof freshBooking> = { ...freshBooking }
  delete partial.visited
  delete partial.tried
  const old = makeSave(prefs, { 'TR-03': partial })
  const f = fixture(JSON.stringify(legacy)),
    store = f.open()
  expect(store.replace(old)).toBe(true)
  expect(old.packs['TR-03']).not.toHaveProperty('tried')
  expect(f.open().load().save?.packs['TR-03']).toEqual(freshBooking)
  expect(f.open().previous()).toEqual(legacy)
})
it('preserves a newer envelope on write, import and reset', () => {
  const text = JSON.stringify({ ...legacy, version: 2 })
  const { db, open } = fixture(text)
  const store = open()
  expect(store.load().problem).toBe('newer')
  expect(store.write(legacy)).toBe(false)
  expect(store.replace(legacy)).toBe(false)
  expect(store.reset()).toBe(false)
  expect(db.get(slot)).toBe(text)
})
it('keeps a good disk copy on quota failure and saves the next edit on recovery', () => {
  const f = fixture(JSON.stringify(legacy)),
    s = f.open()
  f.blocked(true)
  const newer = makeSave(prefs, { 'TR-02': freshSQL })
  expect(s.replace(newer)).toBe(false)
  expect(s.load().save).toEqual(legacy)
  expect(s.write(newer)).toBe(false)
  expect(s.load().save).toEqual(newer)
  expect(f.open().load().save).toEqual(legacy)
  f.blocked(false)
  expect(s.write(newer)).toBe(true)
  expect(f.open().load().save).toEqual(newer)
})
it('rejects oversized, non-finite and deeply nested data even in missing modules', () => {
  for (const x of [
    '1e500',
    JSON.stringify('a'.repeat(500000)),
    `${'['.repeat(20000)}0${']'.repeat(20000)}`,
    '{"__proto__":{}}',
  ]) {
    const json = JSON.stringify(legacy).replace('["saved"]', x)
    expect(parseSave(json)).toEqual({ ok: false, reason: 'damaged' })
  }
})
it('refuses stale writes, import and reset after another tab changed the disk copy', () => {
  const { db, open } = fixture(JSON.stringify(legacy))
  const stale = open()
  const changed = makeSave(prefs, { ...legacy.packs, 'TR-02': freshSQL })
  expect(open().write(changed)).toBe(true)
  expect(stale.write(legacy)).toBe(false)
  expect(stale.replace(legacy)).toBe(false)
  expect(stale.reset()).toBe(false)
  expect(open().load().save).toEqual(changed)
  const beforeUpgrade = open()
  const next = JSON.stringify({ ...changed, version: 2 })
  db.set(slot, next)
  expect(beforeUpgrade.write(legacy)).toBe(false)
  expect(db.get(slot)).toBe(next)
})
