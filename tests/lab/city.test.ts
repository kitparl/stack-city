// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { catalog } from '../../src/campaign/ticket'
import { mastery, validateSave } from '../../src/campaign/registry'
import {
  districts,
  dueReviews,
  lessonsIn,
  loose,
  modes,
  nextStep,
  path,
  starsOf,
} from '../../src/campaign/worlds'
import { cases } from '../../src/modules/interview/cases'
import { closeTo, freshInterview, freshRound, readNumber } from '../../src/modules/interview/record'
import { freshDaily, keepRecent } from '../../src/modules/daily/record'
import { findLevel } from '../../src/modules/lab/load'
import { freshLab, type LabRecord } from '../../src/modules/lab/model'
import { makeSave, parseSave } from '../../src/platform/save'

const prefs = { locale: 'en', still: true, view: 'map', quality: 'low' } as const
const save = (packs: Record<string, unknown> = {}, resume?: string) =>
  makeSave({ ...prefs, ...(resume && { resume }) }, packs)
const won: LabRecord = {
  ...freshLab,
  runs: 2,
  solved: {},
  transfer: {},
  answer: 1,
  explained: true,
  provedAt: '2026-01-01T00:00:00.000Z',
}

it('puts every installed level in one place on the map and can open each of them', async () => {
  const all = lessonsIn(catalog)
  expect(all).toHaveLength(48)
  expect(new Set(all).size).toBe(48)
  expect(loose(catalog)).toEqual([])
  expect(new Set([...all, ...modes])).toEqual(new Set(catalog.keys()))
  expect(new Set(districts.map((d) => d.spot.join())).size).toBe(districts.length)
  for (const [id, mod] of catalog)
    if (mod.meta.engine === 'lab') expect((await findLevel(id)).id).toBe(id)
  for (const d of districts) if (d.warmUp) expect(catalog.has(d.warmUp)).toBe(true)
  const walk = path(catalog)
  expect(walk.slice(2, 5)).toEqual(['TR-03', 'Report', 'LLD-01'])
  expect(walk.at(-1)).toBe('FIN-04')
})

it('counts stars, finds the next level and remembers reviews', () => {
  expect(nextStep(catalog, save())).toBe('TR-01')
  expect(nextStep(catalog, save({}, 'KAF-02'))).toBe('KAF-02')
  expect(nextStep(catalog, save({ 'KAF-02': won }, 'KAF-02'))).toBe('KAF-03')
  expect(nextStep(catalog, save({ 'FIN-04': won }, 'FIN-04'))).toBe('TR-01')
  expect(starsOf(catalog, { 'LLD-01': won }, 'LLD-01')).toBe(3)
  expect(starsOf(catalog, { 'LLD-01': { ...freshLab, runs: 4 } }, 'LLD-01')).toBe(0)
  expect(starsOf(catalog, {}, 'TR-01')).toBe(0)
  expect(dueReviews(catalog, { 'LLD-01': won, 'LLD-02': freshLab })).toEqual(['LLD-01'])
  expect(dueReviews(catalog, { 'LLD-01': won }, Date.parse('2026-01-01T12:00:00Z'))).toEqual([])
})

it('keeps helped work apart from work done alone', () => {
  const level = (r: LabRecord) => mastery(catalog, { 'DB-01': r }).get('DB-01.1')?.level
  expect(level({ ...freshLab, runs: 1 })).toBe('introduced')
  expect(level({ ...freshLab, runs: 1, solved: {}, helped: true })).toBe('guided')
  expect(level({ ...freshLab, runs: 1, solved: {} })).toBe('independent')
  expect(level(won)).toBe('transfer')
})

it('replays saved setups instead of trusting the file', async () => {
  const signal = new AbortController().signal
  const mod = catalog.get('ML-01')
  expect(
    await mod?.recheck({ ...won, transfer: { line: 60, data: 'valid' } }, signal),
  ).not.toBeNull()
  expect(await mod?.recheck({ ...won, transfer: { line: 90, data: 'valid' } }, signal)).toBeNull()
  expect(await mod?.recheck(won, signal)).toBeNull()
})

it('carries every new record through a save file and refuses broken ones', () => {
  const packs = {
    'LLD-01': won,
    'DAY-01': { ...freshDaily, days: { '2026-12-26': won } },
    'INT-01': { ...freshInterview, rounds: { tickets: { ...freshRound, design: 'Queue' } } },
    'BOX-01': freshLab,
    'XY-99': { kept: true },
  }
  const back = parseSave(JSON.stringify(save(packs)))
  if (!back.ok) throw Error(back.reason)
  expect(validateSave(catalog, back.save).packs).toEqual(packs)
  for (const bad of [
    { 'LLD-01': { ...won, stage: 'x' } },
    { 'LLD-01': { ...won, base: { rows: { deep: { deeper: 1 } } } } },
    { 'DAY-01': { version: 1, days: { soon: won } } },
    { 'INT-01': { version: 1, open: 'tickets', rounds: { tickets: { design: 4 } } } },
  ])
    expect(() => validateSave(catalog, save(bad))).toThrow()
})

it('stays far below the save limit with everything played', () => {
  const settings = Object.fromEntries(
    Array.from({ length: 6 }, (_, i) => [`control-${i}`, 'value-of-it']),
  )
  const full: LabRecord = {
    ...won,
    base: settings,
    twist: settings,
    solved: settings,
    transfer: settings,
  }
  const query = 'x'.repeat(1500)
  const days = Object.fromEntries(
    Array.from({ length: 60 }, (_, i) => [
      new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      full,
    ]),
  )
  expect(Object.keys(keepRecent(days))).toHaveLength(40)
  expect(Object.keys(keepRecent(days))[0]).toBe('2026-03-01')
  const packs = Object.fromEntries(
    lessonsIn(catalog)
      .filter((id) => !id.startsWith('TR'))
      .map((id) => [
        id,
        id.startsWith('SQL')
          ? { ...full, base: { query }, twist: { query }, solved: { query }, transfer: { query } }
          : full,
      ]),
  )
  const rounds = Object.fromEntries(
    cases.map((c) => [c.id, { ...freshRound, design: 'd'.repeat(5000), fault: 'f'.repeat(3000) }]),
  )
  const text = JSON.stringify(
    save({
      ...packs,
      'DAY-01': { version: 1, days: keepRecent(days) },
      'INT-01': { version: 1, open: 'tickets', rounds },
    }),
  )
  expect(text.length).toBeLessThan(250_000)
})

it('reads interview estimates by their size', () => {
  expect([
    readNumber('1,200'),
    readNumber('1.2k'),
    readNumber(' 2M '),
    readNumber('about 5'),
    readNumber(''),
  ]).toEqual([1200, 1200, 2e6, null, null])
  expect([closeTo(800, 1000), closeTo(500, 1000), closeTo(1300, 1000), closeTo(null, 5)]).toEqual([
    true,
    false,
    true,
    false,
  ])
  for (const c of cases) {
    expect(c.asks.filter((a) => a.good)).toHaveLength(3)
    expect(c.strong.length).toBeLessThanOrEqual(20)
  }
  const sum = (id: string, i: number) => cases.find((c) => c.id === id)?.sums[i]?.answer
  expect(sum('tickets', 0)).toBe((300_000 * 10) / 300)
  expect(sum('notify', 0)).toBe(Math.round((5_000_000 * 4) / 86_400))
  expect(sum('links', 0)).toBe(Math.round((1_000_000 * 100) / 86_400))
  expect(sum('score', 0)).toBe(12_000_000 / 6)
})
