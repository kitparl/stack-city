import { assert, expect, it } from 'vitest'
import type { RunSpec, TraceEvent } from '../../src/core/tr01/contract'
import { fixtures } from '../../src/core/tr01/fixtures'
import { runScenario } from '../../src/engine'

const designs = fixtures.map(({ id, run }) => ({ id, spec: run.spec }))
for (const mix of ['normal', 'changed'] as const) {
  for (const event of ['database', 'cache'] as const) {
    designs.push({
      id: `${mix} preview with ${event} event reads`,
      spec: {
        version: 1,
        missionId: 'TR-01',
        seed: 17,
        mix,
        upgrades: ['cache'],
        preview: true,
        routes: { event, live: 'cache' },
      },
    })
  }
}

// With constant demand and service, the nth database request finishes in
// its arrival tick or at ceil(n / capacity), whichever comes later.
it.each(designs)('checks every frame and causal path for $id', ({ spec }) => {
  const { frames, trace } = runScenario(spec)
  const eventReads = spec.mix === 'normal' ? 9 : 3
  const stale = spec.routes.live === 'cache' ? 12 - eventReads : 0
  const hits = (spec.routes.event === 'cache' ? eventReads : 0) + stale
  const dbIn = 12 - hits
  const capacity = spec.upgrades.includes('database') ? 12 : 6
  const served = Math.min(dbIn, capacity)
  const paths = new Map<number, TraceEvent[]>()
  const dbOrder: number[] = []
  let lastPhase = 0

  for (const [index, e] of trace.entries()) {
    assert.equal(e.seq, index + 1)
    const path = paths.get(e.requestId) ?? []
    assert.equal(e.causeSeq, path.at(-1)?.seq)
    path.push(e)
    paths.set(e.requestId, path)

    // Admissions precede hits, then enqueues, then service within each tick.
    const phase = e.type === 'admit' ? 0 : e.node === 'cache' ? 1 : e.type === 'enqueue' ? 2 : 3
    const order = 4 * e.tick + phase
    assert.isAtLeast(order, lastPhase)
    lastPhase = order
    if (e.type === 'complete' && e.node === 'database') dbOrder.push(e.requestId)
  }

  for (let tick = 1; tick <= 100; tick++) {
    const f = frames[tick - 1]
    assert.isDefined(f)
    expect(f).toMatchObject({
      tick,
      arrivals: 12 * tick,
      cacheHits: hits * tick,
      databaseWork: served * tick,
      admitted: { gateway: 12 * tick, api: 12 * tick, cache: hits * tick, database: dbIn * tick },
      correct: (served + hits - stale) * tick,
      incorrect: stale * tick,
      freshnessViolations: stale * tick,
      firstInvalidId: stale ? eventReads + 1 : null,
      pending: (dbIn - served) * tick,
    })
    assert.equal(f.arrivals, f.correct + f.incorrect + f.pending)
  }

  const queued: number[] = []
  expect(paths.size).toBe(1200)
  const ids = Array.from({ length: 1200 }, (_, i) => i + 1)
  expect([...paths.keys()]).toEqual(ids)
  for (const id of ids) {
    const path = paths.get(id)
    assert.isDefined(path)
    const start = Math.ceil(id / 12)
    const kind = (id - 1) % 12 < eventReads ? 'event' : 'live'
    const node = spec.routes[kind]
    const cached = node === 'cache'
    if (!cached) queued.push(id)
    const finish = cached ? start : Math.max(start, Math.ceil(queued.length / capacity))
    const expected = ['admit/gateway', 'admit/api']
    if (!cached) expected.push('enqueue/database')
    if (finish <= 100) expected.push(`complete/${node}`)
    assert.deepEqual(
      path.map((e) => `${e.type}/${e.node}`),
      expected,
    )
    for (const hop of path) {
      assert.equal(hop.kind, kind)
      if (hop.type === 'complete') {
        assert.equal(hop.tick, finish)
        assert.equal(hop.waitTicks, finish - start)
        assert.equal(hop.freshness, cached ? (kind === 'event' ? 'reused' : 'stale') : 'fresh')
      } else assert.equal(hop.tick, start)
    }
  }
  expect(dbOrder).toEqual(queued.slice(0, 100 * capacity))
})

it('isolates the first changed hop and queue divergence from API spending', () => {
  const base: RunSpec = {
    version: 1,
    missionId: 'TR-01',
    seed: 31,
    mix: 'normal',
    upgrades: [],
    routes: { event: 'database', live: 'database' },
    preview: false,
  }
  const baseline = runScenario(base)
  const api = runScenario({ ...base, upgrades: ['api'] })
  const warm = runScenario({
    ...base,
    upgrades: ['cache'],
    routes: { ...base.routes, event: 'cache' },
  })
  const changed = runScenario({ ...warm.spec, mix: 'changed' })
  expect(api.trace).toEqual(baseline.trace)
  expect(api.frames).toEqual(baseline.frames.map((f) => ({ ...f, cost: 2 })))
  const first = baseline.trace.findIndex((hop, i) => hop.node !== warm.trace[i]?.node)
  expect(baseline.trace[first]).toMatchObject({ tick: 1, requestId: 1, type: 'enqueue' })
  expect(warm.trace[first]).toMatchObject({
    tick: 1,
    requestId: 1,
    type: 'complete',
    node: 'cache',
  })
  expect(baseline.frames.find((f, i) => f.pending !== warm.frames[i]?.pending)).toMatchObject({
    tick: 1,
    pending: 6,
  })
  expect(changed.frames.find((f) => f.pending > 0)).toMatchObject({
    tick: 1,
    pending: 3,
    databaseWork: 6,
    admitted: { database: 9 },
  })
})
