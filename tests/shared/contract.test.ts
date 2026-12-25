import { assert, expect, it } from 'vitest'
import {
  commandSchema,
  costOf,
  RULES,
  runSchema,
  specSchema,
  type RunSpec,
} from '../../src/core/tr01/contract'
import { fixtures, fixtureSchema, mockRun } from '../../src/core/tr01/fixtures'

const expected = [
  ['baseline', 'normal', 600, 600, 0, 0, 'retry', 1],
  ['api', 'normal', 600, 600, 0, 2, 'retry', 1],
  ['warm', 'normal', 1200, 0, 900, 3, 'efficient', 0],
  ['database', 'normal', 1200, 0, 0, 5, 'pass', 0],
  ['api-warm', 'normal', 1200, 0, 900, 5, 'pass', 0],
  ['changed-warm', 'changed', 900, 300, 300, 3, 'retry', 1],
  ['changed-database', 'changed', 1200, 0, 0, 5, 'pass', 0],
]

it('matches every TR-01 oracle and preserves the pinned live request', () => {
  const rows = fixtures.map((raw) => {
    const f = fixtureSchema.parse(JSON.parse(JSON.stringify(raw)))
    const { spec } = f.run
    expect(f.commands[0]).toEqual({ type: 'configure', spec })
    const run = mockRun(spec)
    expect(run).toEqual(f.run)
    expect(run.frames.map((frame) => frame.tick)).toEqual([1, 2, 100])
    const final = run.frames.at(-1)
    assert.isDefined(final)
    expect(final).toMatchObject({
      arrivals: 1200,
      incorrect: 0,
      firstInvalidId: null,
      freshnessViolations: 0,
      cost: costOf(spec.upgrades),
    })
    const last = run.trace.at(-1)
    assert.isDefined(last)
    expect(last).toMatchObject({
      type: 'complete',
      node: 'database',
      kind: 'live',
      requestId: 12,
      freshness: 'fresh',
    })
    return [
      f.id,
      spec.mix,
      final.correct,
      final.pending,
      final.cacheHits,
      final.cost,
      f.expected,
      last.type === 'complete' && last.waitTicks,
    ]
  })
  expect(rows).toEqual(expected)
})

const baseline = fixtures.find((f) => f.id === 'baseline')
assert.isDefined(baseline)
const base = baseline.run.spec
const stale: RunSpec = {
  ...base,
  upgrades: ['cache'],
  routes: { event: 'cache', live: 'cache' },
  preview: true,
}

it('keeps fixture playback repeatable and samples aligned with the pinned request', () => {
  const ids = new Set(fixtures.map((f) => f.id))
  expect(ids.size).toBe(7)
  for (const { run, commands } of fixtures) {
    const replay = mockRun({ ...run.spec, upgrades: [...run.spec.upgrades].reverse() })
    expect(replay).toEqual(run)
    expect(replay.frames).not.toBe(run.frames)
    expect(commands.map((command) => command.type)).toEqual([
      'configure',
      'pin',
      'speed',
      'run',
      'pause',
      'step',
      'seek',
    ])
    expect(run.trace.map((e) => [e.requestId, e.node, e.type, e.causeSeq])).toEqual([
      [12, 'gateway', 'admit', undefined],
      [12, 'api', 'admit', 1],
      [12, 'database', 'enqueue', 2],
      [12, 'database', 'complete', 3],
    ])
    const final = run.frames.at(-1)
    assert.isDefined(final)
    // The supplied scenarios have constant demand and no change in service rate.
    for (const frame of run.frames) {
      for (const metric of ['correct', 'pending', 'cacheHits', 'databaseWork'] as const) {
        expect(frame[metric] * RULES.ticks).toBe(final[metric] * frame.tick)
      }
    }
  }
})

it('rejects invalid designs and keeps unsafe routes preview-only', () => {
  for (const patch of [
    { version: 2 },
    { mix: 'unknown' },
    { upgrades: ['api', 'api'] },
    { upgrades: ['api', 'database'] },
    { upgrades: ['cache'] },
    { routes: { event: 'database' } },
    { routes: { event: 'cache', live: 'database' } },
    { ...stale, preview: false },
  ])
    expect(specSchema.safeParse({ ...base, ...patch }).success).toBe(false)
  expect(specSchema.parse(stale)).toEqual(stale)
  expect(() => mockRun(stale)).toThrow('fixture.unavailable')
  expect(() => mockRun({ ...base, mix: 'changed' })).toThrow('fixture.unavailable')
})

it('limits controls and keeps messages serializable', () => {
  for (const value of [0.5, 1, 2])
    expect(commandSchema.parse({ type: 'speed', value })).toBeDefined()
  for (const command of [
    { type: 'speed', value: 3 },
    { type: 'seek', tick: 101 },
    { type: 'pin', requestId: 0 },
    { type: 'configure', spec: { ...base, seed: -1 } },
    { type: 'run', callback: () => 0 },
  ])
    expect(commandSchema.safeParse(command).success).toBe(false)
})

it('rejects inconsistent metrics, cost, chronology and fabricated full runs', () => {
  const run = mockRun(base)
  for (const change of [
    { pending: 0 },
    { freshnessViolations: 1 },
    { databaseWork: 42 },
    { cost: 5 },
  ]) {
    const frames = run.frames.map((frame) => ({ ...frame, ...change }))
    expect(runSchema.safeParse({ ...run, frames }).success).toBe(false)
  }
  expect(runSchema.safeParse({ ...run, source: 'engine' }).success).toBe(false)
  const secondHop = run.trace[1]
  assert.isDefined(secondHop)
  secondHop.causeSeq = 4
  expect(runSchema.safeParse(run).success).toBe(false)
  expect(mockRun(base).trace[1]?.causeSeq).toBe(1)
  expect(RULES.mixes.changed).toEqual({ event: 3, live: 9 })
})

it('requires freshness evidence and a unique completion for the pinned request', () => {
  const run = mockRun(base)
  expect(runSchema.safeParse({ ...run, source: 'engine', frames: [] }).success).toBe(false)
  expect(runSchema.safeParse({ ...run, trace: [] }).success).toBe(false)
  expect(
    runSchema.safeParse({ ...run, trace: [...run.trace, { ...run.trace.at(-1), seq: 5 }] }).success,
  ).toBe(false)
  const example = {
    source: 'fixture',
    spec: stale,
    frames: [
      {
        tick: 100,
        arrivals: 1200,
        correct: 900,
        incorrect: 300,
        pending: 0,
        cacheHits: 1200,
        databaseWork: 0,
        cost: 3,
        firstInvalidId: 10,
        freshnessViolations: 300,
        admitted: { gateway: 1200, api: 1200, cache: 1200, database: 0 },
      },
    ],
    trace: [10, 12].map((requestId, index) => ({
      seq: index + 1,
      tick: 1,
      type: 'complete',
      kind: 'live',
      node: 'cache',
      requestId,
      waitTicks: 0,
      freshness: 'stale',
    })),
  }
  expect(runSchema.safeParse(example).success).toBe(true)
  const first = example.frames[0]
  assert.isDefined(first)
  first.firstInvalidId = 12
  expect(runSchema.safeParse(example).success).toBe(false)
})
