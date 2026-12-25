import { z } from 'zod'

export const RULES = {
  version: 1,
  missionId: 'TR-01',
  ticks: 100,
  tickMs: 100,
  budget: 5,
  ashaId: 12,
  gateway: 12,
  api: 12,
  extraApi: 24,
  database: 6,
  upgradedDatabase: 12,
  costs: { api: 2, cache: 3, database: 5 },
  mixes: { normal: { event: 9, live: 3 }, changed: { event: 3, live: 9 } },
} as const

const count = z.int().nonnegative()
const tick = z.int().min(1).max(RULES.ticks)
const requestId = z.int().min(1).max(1200)
const upgrade = z.enum(['api', 'cache', 'database'])
const route = z.enum(['cache', 'database'])
export type Upgrade = z.infer<typeof upgrade>

export function costOf(upgrades: readonly Upgrade[]): number {
  return upgrades.reduce((sum, item) => sum + RULES.costs[item], 0)
}

export const specSchema = z
  .strictObject({
    version: z.literal(RULES.version),
    missionId: z.literal(RULES.missionId),
    seed: count,
    mix: z.enum(['normal', 'changed']),
    upgrades: z.array(upgrade).max(3),
    routes: z.strictObject({ event: route, live: route }),
    preview: z.boolean(),
  })
  .superRefine(({ upgrades, routes, preview }, ctx) => {
    const reject = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (new Set(upgrades).size !== upgrades.length) reject('design.duplicate')
    if (costOf(upgrades) > RULES.budget) reject('design.overBudget')
    const usesCache = routes.event === 'cache' || routes.live === 'cache'
    if (usesCache !== upgrades.includes('cache')) reject('design.cacheConnection')
    if (routes.live === 'cache' && !preview) reject('design.liveRequiresDatabase')
  })
export type RunSpec = z.infer<typeof specSchema>

export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('configure'), spec: specSchema }),
  z.strictObject({ type: z.enum(['run', 'pause', 'step', 'reset', 'undo', 'redo', 'branch']) }),
  z.strictObject({ type: z.literal('seek'), tick: z.int().min(0).max(RULES.ticks) }),
  z.strictObject({ type: z.literal('speed'), value: z.literal([0.5, 1, 2]) }),
  z.strictObject({ type: z.literal('pin'), requestId }),
])
export type ControlCommand = z.infer<typeof commandSchema>

const hop = {
  seq: z.int().positive(),
  causeSeq: z.int().positive().optional(),
  tick,
  requestId,
  kind: z.enum(['event', 'live']),
}
export const traceSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...hop, type: z.literal('admit'), node: z.enum(['gateway', 'api']) }),
  z.strictObject({ ...hop, type: z.literal('enqueue'), node: z.literal('database') }),
  z.strictObject({
    ...hop,
    type: z.literal('complete'),
    node: route,
    waitTicks: count,
    freshness: z.enum(['fresh', 'reused', 'stale']),
  }),
])
export type TraceEvent = z.infer<typeof traceSchema>

export const frameSchema = z
  .strictObject({
    tick,
    arrivals: count,
    correct: count,
    incorrect: count,
    pending: count,
    admitted: z.strictObject({ gateway: count, api: count, cache: count, database: count }),
    cacheHits: count,
    databaseWork: count,
    cost: count.max(RULES.budget),
    freshnessViolations: count,
    firstInvalidId: requestId.nullable(),
  })
  .superRefine((f, ctx) => {
    const reject = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (f.arrivals !== f.tick * 12 || f.correct + f.incorrect + f.pending !== f.arrivals)
      reject('metrics.conservation')
    if (
      f.admitted.gateway !== f.arrivals ||
      f.admitted.api !== f.arrivals ||
      f.admitted.cache !== f.cacheHits ||
      f.admitted.database !== f.databaseWork + f.pending ||
      f.databaseWork + f.cacheHits !== f.correct + f.incorrect
    )
      reject('metrics.nodeTotals')
    if (
      f.incorrect !== f.freshnessViolations ||
      (f.firstInvalidId === null) !== (f.incorrect === 0)
    )
      reject('metrics.freshness')
  })
export type Frame = z.infer<typeof frameSchema>

export const runSchema = z
  .strictObject({
    source: z.enum(['fixture', 'engine']),
    spec: specSchema,
    frames: z.array(frameSchema).min(1).max(RULES.ticks),
    trace: z.array(traceSchema).max(4800),
  })
  .superRefine(({ source, spec, frames, trace }, ctx) => {
    const reject = (message: string) => ctx.addIssue({ code: 'custom', message })
    const final = frames.at(-1)
    if (final?.tick !== RULES.ticks || (source === 'engine' && frames.length !== RULES.ticks))
      reject('run.incomplete')
    let lastTick = 0
    const mix = RULES.mixes[spec.mix]
    const stale = spec.routes.live === 'cache'
    for (const frame of frames) {
      if (frame.tick <= lastTick || frame.cost !== costOf(spec.upgrades)) reject('run.frame')
      if (
        frame.firstInvalidId !== (stale ? mix.event + 1 : null) ||
        frame.incorrect !== (stale ? frame.tick * mix.live : 0)
      )
        reject('run.freshness')
      lastTick = frame.tick
    }
    const seen = new Map<number, number>()
    const completed = new Set<number>()
    let lastSeq = 0
    lastTick = 0
    for (const event of trace) {
      if (
        event.seq <= lastSeq ||
        event.tick < lastTick ||
        (event.causeSeq !== undefined && seen.get(event.causeSeq) !== event.requestId)
      )
        reject('trace.order')
      seen.set(event.seq, event.requestId)
      lastSeq = event.seq
      lastTick = event.tick
      const kind = (event.requestId - 1) % 12 < mix.event ? 'event' : 'live'
      if (
        event.kind !== kind ||
        event.requestId > event.tick * 12 ||
        completed.has(event.requestId)
      )
        reject('trace.request')
      if (event.type === 'complete') {
        completed.add(event.requestId)
        const expected =
          event.node === 'database' ? 'fresh' : event.kind === 'live' ? 'stale' : 'reused'
        if (
          event.node !== spec.routes[event.kind] ||
          event.freshness !== expected ||
          event.waitTicks !== event.tick - Math.ceil(event.requestId / 12)
        )
          reject('trace.completion')
      }
    }
    if (!completed.has(RULES.ashaId)) reject('trace.asha')
    if (source === 'engine' && final && completed.size !== final.arrivals - final.pending)
      reject('trace.completionCount')
  })
export type RunResult = z.infer<typeof runSchema>
export type RunScenario = (spec: RunSpec) => RunResult
export type WorkbenchProps = { runScenario: RunScenario }
