import { assert, expect, it } from 'vitest'
import { RULES, type RunSpec, type TraceEvent } from '../../src/core/tr01/contract'
import { fixtures } from '../../src/core/tr01/fixtures'
import { runScenario } from '../../src/engine'
import { evaluate } from '../../src/engine/evaluate'

function ashaPath(trace: TraceEvent[]) {
  return trace.filter((e) => e.requestId === RULES.ashaId).map(({ seq, causeSeq, ...hop }) => hop)
}

it.each(fixtures)('reproduces $id samples and grades the full run', ({ run, expected }) => {
  const actual = runScenario(run.spec)
  expect(actual.source).toBe('engine')
  expect(actual.spec).toEqual(run.spec)
  expect(actual.frames).toHaveLength(100)
  expect(run.frames.map((f) => actual.frames[f.tick - 1])).toEqual(run.frames)
  expect(ashaPath(actual.trace)).toEqual(ashaPath(run.trace))
  expect(evaluate(actual)).toBe(expected)
  expect(evaluate(run)).toBe('retry')
})

const warm: RunSpec = {
  version: 1,
  missionId: 'TR-01',
  seed: 0,
  mix: 'normal',
  upgrades: ['cache'],
  routes: { event: 'cache', live: 'database' },
  preview: false,
}

it('never awards credit for a safe preview or an interrupted run', () => {
  const result = runScenario({ ...warm, preview: true })
  expect(result.frames.at(-1)?.correct).toBe(1200)
  expect(evaluate(result)).toBe('retry')
  const graded = runScenario(warm)
  expect(evaluate({ ...graded, frames: graded.frames.slice(0, 99) })).toBe('retry')
})

it.each([
  { mix: 'normal', first: 10, correct: 900, incorrect: 300 },
  { mix: 'changed', first: 4, correct: 300, incorrect: 900 },
] as const)(
  'flags every stale live hit in the $mix all-cache preview',
  ({ mix, first, correct, incorrect }) => {
    const result = runScenario({
      ...warm,
      mix,
      preview: true,
      routes: { event: 'cache', live: 'cache' },
    })
    expect(result.frames.at(-1)).toMatchObject({
      correct,
      incorrect,
      pending: 0,
      cacheHits: 1200,
      databaseWork: 0,
      freshnessViolations: incorrect,
      firstInvalidId: first,
    })
    const stale = result.trace.filter((e) => e.type === 'complete' && e.freshness === 'stale')
    expect(stale).toHaveLength(incorrect)
    expect(stale[0]?.requestId).toBe(first)
    expect(evaluate(result)).toBe('retry')
  },
)

it('routes only live requests to cache when explicitly previewing that design', () => {
  const result = runScenario({
    ...warm,
    preview: true,
    routes: { event: 'database', live: 'cache' },
  })
  expect(result.frames.at(-1)).toMatchObject({
    correct: 600,
    incorrect: 300,
    pending: 300,
    cacheHits: 300,
    databaseWork: 600,
    firstInvalidId: 10,
  })
  expect(evaluate(result)).toBe('retry')
})

it('rejects invalid purchases, routes and malformed inputs before simulation', () => {
  for (const [patch, message] of [
    [{ upgrades: ['cache', 'cache'] }, 'design.duplicate'],
    [{ upgrades: ['database', 'cache'], preview: true }, 'design.overBudget'],
    [{ upgrades: [] }, 'design.cacheConnection'],
    [{ routes: { event: 'database', live: 'database' } }, 'design.cacheConnection'],
    [{ routes: { event: 'cache', live: 'cache' } }, 'design.liveRequiresDatabase'],
  ] as const) {
    expect(() => runScenario({ ...warm, ...patch } as RunSpec)).toThrow(message)
  }
  for (const patch of [
    { routes: { event: 'cache' } },
    { routes: { event: 'api', live: 'database' } },
    { routes: { ...warm.routes, api: 'gateway' } },
    { seed: -1 },
    { speed: 2 },
    { preview: 'yes' },
  ]) {
    expect(() => runScenario({ ...warm, ...patch } as RunSpec)).toThrow()
  }
  assert.equal(evaluate(runScenario(warm)), 'efficient')
})
