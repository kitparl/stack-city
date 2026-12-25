import { it, expect } from 'vitest'
import { z } from 'zod'
import { type Adapter, mastery, register, words } from '../../src/campaign/registry'
import { pages, pagesAdapter } from './fixtures/pages'
import { freshSQL } from '../../src/modules/sql/record'
import { sqlAdapter } from '../../src/modules/sql/adapter'
import extra from './fixtures/extra.json'

it('rejects invalid metadata, unregistered units, invalid graphs and executable data', () => {
  const test = (patch: Record<string, unknown>) =>
    register([pagesAdapter()], [{ meta: { ...pages.meta, ...patch } }])
  for (const patch of [
    { version: 2 },
    { id: '../file' },
    { id: 'Report' },
    { title: { en: 'Only' } },
    { unit: 'ms' },
    { engine: 'remote' },
    { requires: ['MISSING'] },
    { skills: [...pages.meta.skills, ...pages.meta.skills] },
  ])
    expect(() => test(patch)).toThrow()
  expect(() => register([pagesAdapter(), pagesAdapter()], [pages])).toThrow()
  expect(() => register([pagesAdapter()], [pages, pages])).toThrow()
  expect(() => register([pagesAdapter()], [{ ...pages, content: () => 1 }])).toThrow()
  expect(() =>
    register(
      [pagesAdapter()],
      [
        { meta: { ...pages.meta, requires: ['B'] } },
        { meta: { ...pages.meta, id: 'B', requires: ['DB-09'] } },
      ],
    ),
  ).toThrow()
  expect(() => register([sqlAdapter], [{ ...extra, content: { cases: [] } }])).toThrow()
})

it('keeps the strongest skill across content-only exercises and never mistakes hints for transfer', () => {
  const modules = register(
    [sqlAdapter],
    [extra, { ...extra, meta: { ...extra.meta, id: 'Other' } }],
  )
  const guided = { ...freshSQL, attempts: 1, guided: true, solved: 'query' }
  const best = (record: unknown) =>
    mastery(modules, { 'SQL-EXTRA': record, Other: guided }).get('S2')?.level
  expect(best(freshSQL)).toBe('guided')
  expect(best({ ...guided, independent: 'new' })).toBe('independent')
  expect(best({ ...guided, transfer: 'new' })).toBe('transfer')
})

// These tiny local probes pass domain checks to the common registry without a new core metric.
function probe(
  engine: string,
  unit: string,
  check: (input: unknown) => { pass: boolean; value: number },
): Adapter {
  return {
    engine,
    units: [unit],
    build(meta) {
      return {
        panel: () => null,
        parse: (x) => {
          check(x)
          return x
        },
        evidence: (data) => {
          const { pass, value } = check(data)
          return [{ skill: meta.id, level: pass ? 'independent' : 'introduced', value }]
        },
        async recheck(input) {
          return check(input).pass ? words('Passed', 'Sahi') : null
        },
      }
    },
  }
}
it('accepts synthetic ML and agent tool adapters alongside page reads', () => {
  const ml = probe('threshold', 'falsePositives', (input) => {
    const threshold = z.number().min(0).max(1).parse(input)
    const samples = [
      [0.85, true],
      [0.4, false],
      [0.2, false],
      [0.7, true],
    ] as const
    const fp = samples.filter(([score, positive]) => score >= threshold && !positive).length
    return {
      value: fp,
      pass: fp === 0 && samples.every(([score, positive]) => !positive || score >= threshold),
    }
  })
  const agent = probe('tools', 'calls', (input) => {
    const actions = z
      .array(z.strictObject({ kind: z.enum(['approve', 'reserve']), seat: z.string() }))
      .max(3)
      .parse(input)
    const [a, b] = actions
    return {
      value: actions.length,
      pass:
        actions.length === 2 && a?.kind === 'approve' && b?.kind === 'reserve' && a.seat === b.seat,
    }
  })
  const demo = (id: string, unit: string, title: ReturnType<typeof words>) => ({
    meta: {
      ...pages.meta,
      id,
      subject: id,
      engine: id,
      skills: [{ id, title }],
      title,
      unit,
      unitLabel: title,
    },
  })
  const modules = register(
    [ml, agent, pagesAdapter()],
    [
      demo('threshold', 'falsePositives', words('False positives', 'Galat positive')),
      demo('tools', 'calls', words('Tool calls', 'Tool calls')),
      pages,
    ],
  )
  const grade = (threshold: number, seat: string) =>
    mastery(modules, {
      threshold,
      tools: [
        { kind: 'approve', seat: 'A' },
        { kind: 'reserve', seat },
      ],
    })
  expect(grade(0.5, 'A').get('threshold')).toMatchObject({ value: 0, level: 'independent' })
  expect(grade(0.5, 'A').get('tools')).toMatchObject({ value: 2, level: 'independent' })
  expect(grade(0.3, 'B').get('threshold')).toMatchObject({ value: 1, level: 'introduced' })
  expect(grade(0.3, 'B').get('tools')?.level).toBe('introduced')
  expect(() => grade(-1, 'A')).toThrow()
})
