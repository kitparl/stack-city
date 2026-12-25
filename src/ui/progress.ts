// The TR-01 record inside a save, and what a player has shown so far. Evidence comes only from
// finished engine observations, so opening the notebook or a hint never counts as a result.
import { z } from 'zod'
import {
  RULES,
  type RunResult,
  type RunScenario,
  type RunSpec,
  specSchema,
} from '../core/tr01/contract'
import { frameAt, hopsFor, verdict } from './observe'
import { createSession, designKey, type Session } from './session'

export const PACK = 'TR-01'
export const NOTE_LIMIT = 4000
export const MOMENT_LIMIT = 40

export const milestones = ['traced', 'api', 'stale', 'repair', 'efficient', 'transfer'] as const
export type Milestone = (typeof milestones)[number]

const tick = z.int().min(0).max(RULES.ticks)
const proof = z.object({ spec: specSchema, tick, at: z.iso.datetime() })
const moment = z.object({
  id: z.int().positive(),
  spec: specSchema,
  tick,
  text: z.string().max(400),
})
export type Proof = z.infer<typeof proof>
export type Moment = z.infer<typeof moment>

export const recordSchema = z.object({
  rules: z.literal(RULES.version),
  design: specSchema,
  past: z.array(specSchema).max(60),
  future: z.array(specSchema).max(60),
  cursor: tick,
  reached: tick,
  pin: z.int().min(1).max(1200),
  speed: z.literal([0.5, 1, 2]),
  attempts: z.array(specSchema).max(60),
  finished: z.array(z.string().max(200)).max(60),
  beforeKey: z.string().max(200).nullable(),
  guess: z.enum(['shorter', 'same', 'longer']).nullable(),
  forecast: z.enum(['yes', 'no']).nullable(),
  hints: z.int().min(0).max(20),
  shown: z.partialRecord(z.enum(milestones), proof),
  note: z.string().max(NOTE_LIMIT),
  moments: z.array(moment).max(MOMENT_LIMIT),
})
export type MissionRecord = z.infer<typeof recordSchema>

/** Everything worth keeping that is not part of the playback session. */
export type Journal = Pick<
  MissionRecord,
  'guess' | 'forecast' | 'hints' | 'shown' | 'note' | 'moments'
>

export const emptyJournal = (): Journal => ({
  guess: null,
  forecast: null,
  hints: 0,
  shown: {},
  note: '',
  moments: [],
})

export function toRecord(session: Session, journal: Journal): MissionRecord {
  return {
    rules: RULES.version,
    design: session.design,
    past: session.past.slice(-60),
    future: session.future.slice(0, 60),
    cursor: session.cursor,
    reached: session.reached,
    pin: session.pin,
    speed: session.speed,
    attempts: session.attempts.map((run) => run.spec).slice(-60),
    finished: session.finished.slice(-60),
    beforeKey: session.beforeKey,
    ...journal,
  }
}

/** Rebuilds runs from their designs. The same rules always give the same frames. */
export function fromRecord(
  data: unknown,
  runScenario: RunScenario,
): { session: Session; journal: Journal } | null {
  const parsed = recordSchema.safeParse(data)
  if (!parsed.success) return null
  const saved = parsed.data
  try {
    const attempts = saved.attempts.map((spec) => runScenario(spec))
    const key = designKey(saved.design)
    const run =
      saved.cursor > 0
        ? (attempts.find((attempt) => designKey(attempt.spec) === key) ?? runScenario(saved.design))
        : null
    const { guess, forecast, hints, shown, note, moments } = saved
    return {
      session: {
        ...createSession(),
        design: saved.design,
        past: saved.past,
        future: saved.future,
        run,
        cursor: saved.cursor,
        reached: Math.max(saved.reached, saved.cursor),
        pin: saved.pin,
        speed: saved.speed,
        attempts,
        finished: saved.finished,
        beforeKey: saved.beforeKey,
      },
      journal: { guess, forecast, hints, shown, note, moments },
    }
  } catch {
    return null
  }
}

/** What the shown tick proves. A fixture or an unfinished run proves nothing. */
export function provenBy(run: RunResult | null, cursor: number, pin: number): Milestone[] {
  if (run?.source !== 'engine') return []
  const found: Milestone[] = []
  if (hopsFor(run, pin, cursor).some((hop) => hop.type === 'complete' && hop.waitTicks > 0))
    found.push('traced')
  const result = verdict(run, cursor)
  const frame = frameAt(run, cursor)
  if (!result || !frame) return found
  const { upgrades, mix } = run.spec
  if (upgrades.length === 1 && upgrades[0] === 'api' && frame.pending > 0) found.push('api')
  if (run.spec.preview && frame.incorrect > 0) found.push('stale')
  if (result.pass && mix === 'normal') found.push('repair')
  if (result.efficient && mix === 'normal') found.push('efficient')
  if (result.pass && mix === 'changed') found.push('transfer')
  return found
}

export function withProof(
  journal: Journal,
  found: Milestone[],
  spec: RunSpec,
  at: number,
): Journal {
  const fresh = found.filter((name) => !journal.shown[name])
  if (!fresh.length) return journal
  const entry: Proof = { spec, tick: at, at: new Date().toISOString() }
  return {
    ...journal,
    shown: { ...journal.shown, ...Object.fromEntries(fresh.map((n) => [n, entry])) },
  }
}
