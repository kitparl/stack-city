import { z } from 'zod'
import {
  commandSchema,
  RULES,
  runSchema,
  specSchema,
  type Frame,
  type RunScenario,
  type RunSpec,
  type TraceEvent,
  type Upgrade,
} from './contract'

export const fixtureSchema = z
  .strictObject({
    fixtureVersion: z.literal(1),
    id: z.string().min(1),
    commands: z.array(commandSchema).min(1),
    expected: z.enum(['retry', 'pass', 'efficient']),
    run: runSchema,
  })
  .refine((f) => f.run.source === 'fixture' && !f.run.spec.preview, 'fixture.source')
export type Fixture = z.infer<typeof fixtureSchema>

// Static observation samples only. Each row supplies its own expected totals.
type Sample = [tick: number, correct: number, pending: number, hits: number, databaseWork: number]
function sample(cost: number, [tick, correct, pending, cacheHits, databaseWork]: Sample): Frame {
  const arrivals = tick * 12
  return {
    tick,
    arrivals,
    correct,
    incorrect: 0,
    pending,
    cacheHits,
    databaseWork,
    cost,
    admitted: {
      gateway: arrivals,
      api: arrivals,
      cache: cacheHits,
      database: databaseWork + pending,
    },
    freshnessViolations: 0,
    firstInvalidId: null,
  }
}

function asha(completion: 1 | 2): TraceEvent[] {
  const request = { requestId: RULES.ashaId, kind: 'live', tick: 1 } as const
  return [
    { ...request, seq: 1, type: 'admit', node: 'gateway' },
    { ...request, seq: 2, causeSeq: 1, type: 'admit', node: 'api' },
    { ...request, seq: 3, causeSeq: 2, type: 'enqueue', node: 'database' },
    {
      ...request,
      seq: 4,
      causeSeq: 3,
      type: 'complete',
      node: 'database',
      tick: completion,
      waitTicks: completion - 1,
      freshness: 'fresh',
    },
  ]
}

function fixture(
  id: string,
  mix: RunSpec['mix'],
  upgrades: Upgrade[],
  cost: number,
  expected: Fixture['expected'],
  completion: 1 | 2,
  samples: Sample[],
): Fixture {
  const spec: RunSpec = {
    version: 1,
    missionId: 'TR-01',
    seed: 1,
    mix,
    upgrades,
    preview: false,
    routes: { event: upgrades.includes('cache') ? 'cache' : 'database', live: 'database' },
  }
  return fixtureSchema.parse({
    fixtureVersion: 1,
    id,
    expected,
    commands: [
      { type: 'configure', spec },
      { type: 'pin', requestId: RULES.ashaId },
      { type: 'speed', value: 1 },
      { type: 'run' },
      { type: 'pause' },
      { type: 'step' },
      { type: 'seek', tick: 100 },
    ],
    run: {
      source: 'fixture',
      spec,
      frames: samples.map((row) => sample(cost, row)),
      trace: asha(completion),
    },
  })
}

const jam: Sample[] = [
  [1, 6, 6, 0, 6],
  [2, 12, 12, 0, 12],
  [100, 600, 600, 0, 600],
]
const warm: Sample[] = [
  [1, 12, 0, 9, 3],
  [2, 24, 0, 18, 6],
  [100, 1200, 0, 900, 300],
]
const upgraded: Sample[] = [
  [1, 12, 0, 0, 12],
  [2, 24, 0, 0, 24],
  [100, 1200, 0, 0, 1200],
]
const changed: Sample[] = [
  [1, 9, 3, 3, 6],
  [2, 18, 6, 6, 12],
  [100, 900, 300, 300, 600],
]

export const fixtures: readonly Fixture[] = [
  fixture('baseline', 'normal', [], 0, 'retry', 2, jam),
  fixture('api', 'normal', ['api'], 2, 'retry', 2, jam),
  fixture('warm', 'normal', ['cache'], 3, 'efficient', 1, warm),
  fixture('database', 'normal', ['database'], 5, 'pass', 1, upgraded),
  fixture('api-warm', 'normal', ['api', 'cache'], 5, 'pass', 1, warm),
  fixture('changed-warm', 'changed', ['cache'], 3, 'retry', 2, changed),
  fixture('changed-database', 'changed', ['database'], 5, 'pass', 1, upgraded),
]

export const mockRun: RunScenario = (input) => {
  const spec = specSchema.parse(input)
  const match = fixtures.find(({ run }) => {
    const ref = run.spec
    return (
      !spec.preview &&
      spec.seed === ref.seed &&
      spec.mix === ref.mix &&
      spec.routes.event === ref.routes.event &&
      spec.routes.live === ref.routes.live &&
      spec.upgrades.length === ref.upgrades.length &&
      spec.upgrades.every((u) => ref.upgrades.includes(u))
    )
  })
  if (!match) throw new RangeError('fixture.unavailable')
  return structuredClone(match.run)
}
