// Read-only questions about a recorded run. Nothing here creates or fills in observations.
import { gradeFrame, type Verdict } from '../core/tr01/assessment'
import {
  costOf,
  type Frame,
  RULES,
  type RunResult,
  type RunScenario,
  type RunSpec,
  specSchema,
  type TraceEvent,
  type Upgrade,
} from '../core/tr01/contract'

export const frameAt = (run: RunResult | null, tick: number): Frame | null =>
  run?.frames.find((frame) => frame.tick === tick) ?? null

/** Hops of one request that playback has reached. Later ones stay hidden. */
export const hopsFor = (run: RunResult | null, requestId: number, cursor: number): TraceEvent[] =>
  run?.trace.filter((hop) => hop.requestId === requestId && hop.tick <= cursor) ?? []

export type PerTick = { correct: number; cacheHits: number; databaseWork: number }

/** Work done in one tick. Null when the previous tick was not observed. */
export function perTick(run: RunResult | null, tick: number): PerTick | null {
  const frame = frameAt(run, tick)
  if (!frame) return null
  const previous = tick === 1 ? { correct: 0, cacheHits: 0, databaseWork: 0 } : null
  const base = previous ?? frameAt(run, tick - 1)
  if (!base) return null
  return {
    correct: frame.correct - base.correct,
    cacheHits: frame.cacheHits - base.cacheHits,
    databaseWork: frame.databaseWork - base.databaseWork,
  }
}

/** Null until playback has shown the final tick. */
export function verdict(run: RunResult, cursor: number): Verdict | null {
  const frame = cursor === RULES.ticks ? frameAt(run, cursor) : null
  return frame && gradeFrame(run.spec, frame)
}

/** First observed tick, up to the cursor, where the two runs disagree on outcomes. */
export function firstDifference(before: RunResult, after: RunResult, cursor: number) {
  const differs = before.frames.find((frame) => {
    const other = frameAt(after, frame.tick)
    return (
      frame.tick <= cursor &&
      other !== null &&
      (frame.correct !== other.correct ||
        frame.pending !== other.pending ||
        frame.incorrect !== other.incorrect)
    )
  })
  return differs?.tick ?? null
}

export function designFor(mix: RunSpec['mix'], upgrades: Upgrade[], seed = 1): RunSpec {
  return {
    version: RULES.version,
    missionId: RULES.missionId,
    seed,
    mix,
    upgrades,
    preview: false,
    routes: { event: upgrades.includes('cache') ? 'cache' : 'database', live: 'database' },
  }
}

const UPGRADE_SETS: Upgrade[][] = [
  [],
  ['api'],
  ['cache'],
  ['database'],
  ['api', 'cache'],
  ['api', 'database'],
  ['cache', 'database'],
]

/**
 * Affordable designs the injected adapter answers. With the fixture mock this is
 * the sample catalogue, so the UI never needs to import the fixtures.
 */
export function sampleDesigns(runScenario: RunScenario): RunSpec[] {
  return (['normal', 'changed'] as const).flatMap((mix) =>
    UPGRADE_SETS.filter((upgrades) => costOf(upgrades) <= RULES.budget)
      .map((upgrades) => designFor(mix, upgrades))
      .filter((spec) => {
        if (!specSchema.safeParse(spec).success) return false
        try {
          runScenario(spec)
          return true
        } catch {
          return false
        }
      }),
  )
}
