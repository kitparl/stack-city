import init from '@sqlite.org/sqlite-wasm'
import { describe, expect, it, vi } from 'vitest'
import levels from '../../src/modules/lab/levels/sql'
import { type Outcome, passed, settle } from '../../src/modules/lab/model'
import type { Source } from '../../src/modules/sql/data'
import { execute } from '../../src/modules/sql/execute'

const api = await init()
// Same SQLite and same limits as the game. Only the worker around it is skipped.
vi.mock('../../src/modules/sql/client', () => ({
  submit: async (sql: string, sets: Source[]) => execute(api, { sql, sets }),
}))
const run = (id: string, query: string, twist = false) => {
  const level = levels.find((l) => l.id === id)
  if (!level) throw Error(id)
  return level.run({ query }, twist) as Promise<Outcome>
}

describe.each(levels.map((l) => [l.id, l] as const))('%s', (_, level) => {
  it('starts broken and accepts its worked answers', async () => {
    const start = settle(level.controls, {}, false)
    expect(passed((await level.run(start, false)) as Outcome)).toBe(false)
    for (const [i, answer] of level.solution.entries()) {
      const out = (await level.run(answer ?? {}, i === 1)) as Outcome
      expect(out.checks.filter((c) => !c.ok)).toEqual([])
    }
    expect(passed((await level.run(level.solution[0], true)) as Outcome)).toBe(false)
    expect(level.preview?.(true).length).toBeGreaterThan(0)
  })
})

it('accepts other correct spellings', async () => {
  const nulls = `select id, name from fans where coalesce(city, '') <> 'Mumbai' order by coalesce(age, 999), id`
  expect(passed(await run('SQL-01', nulls))).toBe(true)
  const revenue = `select s.name stand,
    (select count(*) from tickets t where t.stand_id = s.id and t.status = 'confirmed') sold,
    (select ifnull(sum(p.amount), 0) from payments p join tickets t on t.id = p.ticket_id
      where t.stand_id = s.id and t.status = 'confirmed') revenue
    from stands s order by 3 desc, 1`
  expect(passed(await run('SQL-03', revenue))).toBe(true)
  const top = `select stand, buyer, price from sales a where
    (select count(distinct price) from sales b where b.stand = a.stand and b.price > a.price) < 2
    order by stand, price desc, buyer`
  expect(passed(await run('SQL-04', top))).toBe(true)
})

it('names the mistake for plausible wrong answers', async () => {
  const said = async (id: string, query: string, twist = false) =>
    JSON.stringify((await run(id, query, twist)).checks.filter((c) => !c.ok))
  expect(
    await said('SQL-01', "select id, name from fans where city <> 'Mumbai' order by age, id"),
  ).toContain('Missing')
  const loose =
    "select id, name from fans where city <> 'Mumbai' or city is null and age < 18 or age is null order by id"
  expect(await said('SQL-01', loose, true)).toContain('Should not be there')
  expect(
    await said(
      'SQL-04',
      'select stand, buyer, price from (select *, row_number() over (partition by stand order by price desc) n from sales) where n <= 2 order by 1, 3 desc, 2',
    ),
  ).toContain('Missing')
  expect(await said('SQL-04', 'select * from sqlite_schema')).toContain('prohibited')
  expect(await said('SQL-04', 'delete from sales')).toContain('The query runs')
})
