import init from '@sqlite.org/sqlite-wasm'
import { expect, it } from 'vitest'
import { missing, difference, expected, exerciseSchema } from '../../src/modules/sql/data'
import { execute } from '../../src/modules/sql/execute'
import extra from './fixtures/extra.json'
import { grade } from '../../src/modules/sql/record'

const api = await init()
const sets = [...missing.cases, missing.transfer]
const run = (sql: string) => execute(api, { sql, sets })
const good = `SELECT t.id, t.seat FROM tickets t WHERE t.status='confirmed'
AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.ticket_id=t.id AND n.result='sent') ORDER BY t.id`
it('checks the four designed results and transfer', () => {
  expect(sets.map(expected)).toEqual([
    [
      [103, 'B12'],
      [106, 'C02'],
    ],
    [[204, 'D02']],
    [
      [311, 'E02'],
      [313, 'E01'],
    ],
    [],
    [
      [502, 'G02'],
      [505, 'G05'],
      [508, 'G08'],
    ],
  ])
})
it.each([
  good,
  `select t.id,t.seat from tickets t left join notifications n on n.ticket_id=t.id and n.result='sent' where t.status='confirmed' and n.id is null order by 1`,
  `/* सीट ; */ ${good}; -- ;`,
])('accepts equivalent SQL %s', (sql) => {
  const res = run(sql)
  expect(res).toMatchObject({ ok: true })
  if (res.ok)
    expect(res.tables.map((t, i) => difference(sets[i] ?? missing.transfer, t))).toEqual(
      sets.map(() => null),
    )
})
it.each([
  'DROP TABLE tickets',
  'pragma user_version',
  'attach database ":memory:" as aux',
  'select * from sqlite_schema',
  'select load_extension(1)',
  'select randomblob(10)',
  'select * from pragma_table_info("tickets")',
  'update tickets set id=2 returning id',
  'begin',
  'select 1; select 2',
  "select 'स;'; /* ; */ select 2",
  '; ;',
  'SELECT 1\0DROP',
  'explain select 1',
  'select ?1',
  `select ${'x'.repeat(8200)}`,
  `select ${Array(17).fill(1).join(',')}`,
  'select * from tickets a,tickets b,tickets c,tickets d,tickets e',
  'select count(*) from tickets a,tickets b,tickets c,tickets d,tickets e,tickets f,tickets g',
])('refuses disallowed or excessive query %#', (sql) => {
  expect(run(sql).ok).toBe(false)
})
it('interrupts costly joins, limits rows and recovers', () => {
  for (const sql of [
    'select count(*) from tickets a,tickets b,tickets c,tickets d,tickets e,tickets f,tickets g',
    'select 1 from tickets a,tickets b,tickets c,tickets d',
  ]) {
    expect(run(sql)).toMatchObject({ ok: false, error: { code: 'limit' } })
  }
  expect(run("select 'a;b' as seat; -- unused")).toMatchObject({ ok: true })
  expect(run('select id,\nfrom tickets')).toMatchObject({ ok: false, error: { line: 2 } })
  expect(run(good).ok).toBe(true)
})
it.each([
  "select t.id,t.seat from tickets t join notifications n on n.ticket_id=t.id where result='failed'",
  "select 103 id,'B12' seat union all select 106,'C02'",
  'select null id,null seat',
  'select 103.0 id, "B12" seat',
  'select seat,id from tickets',
  `${good} desc`,
  good.replace('NOT EXISTS', 'EXISTS'),
  "select id,seat from tickets where status='confirmed' and id not in (select ticket_id from notifications where result='sent')",
])('finds a counterexample %#', (sql) => {
  const r = run(sql.replace('"B12"', "'B12'"))
  expect(r.ok).toBe(true)
  if (r.ok)
    expect(r.tables.some((t, i) => difference(sets[i] ?? missing.transfer, t) !== null)).toBe(true)
})

it('runs a separate JSON-only exercise with the unchanged SQLite evaluator', () => {
  const { cases, transfer } = exerciseSchema.parse(extra.content)
  const inputs = [...cases, transfer]
  const result = execute(api, { sets: inputs, sql: good })
  if (!result.ok) throw Error(result.error.code)
  expect(result.tables.map((t) => t.rows)).toEqual([[[42, 'E3']], [[7, 'X7']]])
  expect(grade(inputs, result.tables)).toBe(true)
})
it('bounds bytes independently of character count and row count', () => {
  expect(run(`select 1 /*${'अ'.repeat(3000)}*/`)).toMatchObject({
    ok: false,
    error: { code: 'limit' },
  })
  expect(run(`select '${'a'.repeat(2000)}' from tickets t, tickets u`)).toMatchObject({
    ok: false,
    error: { code: 'limit' },
  })
  expect(
    run(
      'with recursive cnt(x) as (values(1) union all select x+1 from cnt where x<3) select * from cnt',
    ),
  ).toMatchObject({ ok: false, error: { code: 'restricted' } })
  expect(run(good).ok).toBe(true)
})
it('diagnoses the failing ordered row including duplicates, types and the empty result', () => {
  const base = sets[0],
    empty = sets[3]
  if (!base || !empty) throw Error('missing scenarios')
  const columns = ['id', 'seat']
  const rows = expected(base).map(([id, seat]) => [id, seat])
  expect(difference(base, { columns, rows: [[103, 'B12'], ...rows] })).toEqual({
    kind: 'duplicate',
    index: 1,
  })
  expect(difference(base, { columns, rows: [...rows].reverse() })).toEqual({
    kind: 'order',
    index: 0,
  })
  expect(difference(base, { columns, rows: rows.slice(0, 1) })).toEqual({
    kind: 'missing',
    index: 1,
  })
  expect(difference(base, { columns, rows: [['103', 'B12']] })).toEqual({ kind: 'extra', index: 0 })
  expect(difference(empty, { columns: [], rows: [] })).toEqual({ kind: 'headers', index: 0 })
})
