import { it, expect } from 'vitest'
import { campaignStore } from '../../src/campaign/profile'
import { catalog } from '../../src/campaign/ticket'
import { mastery } from '../../src/campaign/registry'
import { makeSave, createSaveStore, parseSave } from '../../src/platform/save'
import { freshSQL } from '../../src/modules/sql/record'
import { freshBooking } from '../../src/modules/booking/record'
import { emptyJournal, withProof, toRecord } from '../../src/ui/progress'
import { createSession } from '../../src/ui/session'
import { designFor } from '../../src/ui/observe'
import { reviewDate } from '../../src/campaign/Review'

const prefs = {
  locale: 'hi-Latn',
  still: true,
  view: 'map',
  quality: 'low',
  resume: 'TR-02',
} as const
const rows = {
  'TR-02': { ...freshSQL, draft: 'select 42', note: 'remember' },
  unknown: { anything: [1, 2] },
}
const save = makeSave(prefs, rows)
function memory() {
  const db = new Map<string, string>()
  const open = () =>
    campaignStore(
      catalog,
      createSaveStore(() => ({
        getItem: (k) => db.get(k) ?? null,
        setItem: (k, v) => db.set(k, v),
        removeItem: (k) => db.delete(k),
      })),
    )
  return { open, db }
}
it('round trips local work and rejects malformed known packs before touching the last good save', () => {
  const { open } = memory()
  const store = open()
  expect(store.write(save)).toBe(true)
  const parsed = parseSave(JSON.stringify(store.load().save))
  if (!parsed.ok) throw Error('export failed')
  expect(parsed.save).toEqual(save)
  for (const packs of [
    { 'TR-02': { ...freshSQL, draft: 'x'.repeat(8193) } },
    { 'TR-03': { ...freshBooking, cursor: -1 } },
    { Report: { answers: [1, 1] } },
  ]) {
    expect(store.replace(makeSave(prefs, packs))).toBe(false)
    expect(open().load().save).toEqual(save)
  }
  const race = makeSave(prefs, { ...rows, 'TR-03': freshBooking })
  expect(store.replace(race)).toBe(true)
  expect(open().previous()).toEqual(save)
  expect(store.reset()).toBe(true)
  expect(store.previous()).toEqual(race)
  expect(open().load().save).toBeNull()
})
it('preserves damaged disk records and keeps unsaved progress usable in memory', () => {
  const { db, open } = memory()
  const damaged = JSON.stringify(makeSave(prefs, { 'TR-03': { version: 999 } }))
  db.set('stack-city/save', damaged)
  const store = open()
  expect(store.load().problem).toBe('damaged')
  expect(store.write(save)).toBe(false)
  expect(store.load().save).toEqual(save)
  expect(db.get('stack-city/save')).toBe(damaged)
  const blocked = campaignStore(
    catalog,
    createSaveStore(() => {
      throw Error('unavailable')
    }),
  )
  expect(blocked.write(save)).toBe(false)
  expect(blocked.load()).toEqual({ save, problem: 'blocked' })
})
it('checks both actual queue designs and refuses inaccurate milestone claims', async () => {
  const mod = catalog.get('TR-01')
  const journal = withProof(emptyJournal(), ['repair'], designFor('normal', ['database']), 100)
  const check = async (mix: 'normal' | 'changed', tick: number, upgraded: boolean) => {
    const record = toRecord(
      createSession(),
      withProof(journal, ['transfer'], designFor(mix, upgraded ? ['database'] : []), tick),
    )
    return mod?.recheck(record, new AbortController().signal)
  }
  expect(await check('normal', 100, true)).toBeNull()
  expect(await check('changed', 99, true)).toBeNull()
  expect(await check('changed', 100, false)).toBeNull()
  expect((await check('changed', 100, true))?.en).toContain('1,200')
})
it('retains earlier skill evidence on later failures and replays both booking solutions', async () => {
  const claim = { claim: 'atomic', memory: 'none' } as const
  const safe = { ...claim, memory: 'durable' } as const
  const retry = { ...freshBooking, tried: [claim, freshBooking.policy] }
  const partial = mastery(catalog, { 'TR-03': retry })
  expect(partial.get('B1')?.level).toEqual('independent')
  expect(partial.get('B2')?.level).toEqual('introduced')
  const check = (solved: typeof claim | typeof safe) =>
    catalog
      .get('TR-03')
      ?.recheck({ ...retry, solved, transfer: safe }, new AbortController().signal)
  expect(await check(claim)).toBeNull()
  expect((await check(safe))?.en).toContain('Kabir')
})

it('schedules optional practice by local calendar date across month boundaries', () => {
  const today = new Date(2026, 11, 25, 10)
  expect(new Date(reviewDate(7, today))).toEqual(new Date(2027, 0, 1, 10))
  expect(today.getDate()).toBe(25)
})
