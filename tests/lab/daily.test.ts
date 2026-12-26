import { expect, it } from 'vitest'
import { dayNumber, daysBefore, today } from '../../src/modules/daily/day'
import { daily } from '../../src/modules/daily/generate'
import { type Outcome, passed, settle } from '../../src/modules/lab/model'

const dates = Array.from({ length: 420 }, (_, i) => daysBefore('2027-12-31', i))

it('has a solvable puzzle for every day of more than a year', () => {
  for (const date of dates) {
    const level = daily(date)
    const run = (s: Record<string, unknown>) => level.run(s, false) as Outcome
    expect(passed(run(level.solution[0])), date).toBe(true)
    const start = run(settle(level.controls, {}, false))
    expect(passed(start), date).toBe(false)
    for (const c of start.checks) if (!c.ok) expect(start.frames[c.at ?? 0], date).toBeDefined()
  }
})

it('deals the same puzzle again, and another kind the day after', () => {
  const shape = (date: string) => Object.keys(daily(date).controls).join()
  for (const [i, date] of dates.slice(0, 30).entries()) {
    expect(JSON.stringify(daily(date))).toBe(JSON.stringify(daily(date)))
    expect(shape(date)).not.toBe(shape(dates[i + 1] ?? ''))
  }
  expect(new Set(dates.slice(0, 7).map(shape)).size).toBeGreaterThanOrEqual(5)
  expect(JSON.stringify(daily('2026-12-26'))).not.toBe(JSON.stringify(daily('2027-02-13')))
})

it('counts days by the calendar of the player', () => {
  expect(today(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01')
  expect(daysBefore('2027-01-01', 1)).toBe('2026-12-31')
  expect(dayNumber('2027-03-01') - dayNumber('2027-02-28')).toBe(1)
})
