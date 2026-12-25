// Player state: design history, playback cursor and recorded attempts.
// Mirrors ControlCommand from the shared contract. The adapter supplies every observation.
import {
  type ControlCommand,
  RULES,
  type RunResult,
  type RunScenario,
  type RunSpec,
  specSchema,
} from '../core/tr01/contract'
import { designFor } from './observe'

export type Problem =
  | 'design.duplicate'
  | 'design.overBudget'
  | 'design.cacheConnection'
  | 'design.liveRequiresDatabase'
  | 'fixture.unavailable'
  | 'run.failed'

export type Session = {
  design: RunSpec
  past: RunSpec[]
  future: RunSpec[]
  run: RunResult | null
  /** Shown tick. Zero is the empty starting state. */
  cursor: number
  reached: number
  playing: boolean
  speed: 0.5 | 1 | 2
  pin: number
  attempts: RunResult[]
  /** Designs whose replay has reached the last tick. */
  finished: string[]
  beforeKey: string | null
  branched: boolean
  problem: Problem | null
}

export type SessionAction =
  | ControlCommand
  | { type: 'advance' }
  | { type: 'trace' }
  | { type: 'compare'; key: string }
  | { type: 'dismiss' }
  /** Show a saved design at a saved tick, as one undoable change. */
  | { type: 'open'; spec: RunSpec; tick: number }

export const createSession = (): Session => ({
  design: designFor('normal', []),
  past: [],
  future: [],
  run: null,
  cursor: 0,
  reached: 0,
  playing: false,
  speed: 1,
  pin: RULES.ashaId,
  attempts: [],
  finished: [],
  beforeKey: null,
  branched: false,
  problem: null,
})

export const designKey = (spec: RunSpec): string =>
  [
    spec.mix,
    [...spec.upgrades].sort().join('+'),
    spec.routes.event,
    spec.routes.live,
    spec.preview,
    spec.seed,
  ].join('|')

/** Looking back at earlier ticks locks the design until the player branches. */
export const isLocked = (s: Session): boolean =>
  s.run !== null && s.cursor < s.reached && !s.branched

export const canEdit = (s: Session): boolean => !s.playing && !isLocked(s)

const noteFinish = (s: Session, tick: number): string[] => {
  if (!s.run || tick !== s.run.frames.at(-1)?.tick) return s.finished
  const key = designKey(s.run.spec)
  return s.finished.includes(key) ? s.finished : [...s.finished, key]
}

const show = (s: Session, tick: number, playing: boolean): Session => ({
  ...s,
  finished: noteFinish(s, tick),
  cursor: tick,
  reached: Math.max(s.reached, tick),
  playing: playing && tick < (s.run?.frames.at(-1)?.tick ?? 0),
  problem: null,
})

const nextTick = (run: RunResult, cursor: number): number =>
  run.frames.find((frame) => frame.tick > cursor)?.tick ?? cursor

const redesign = (s: Session, design: RunSpec): Session => ({
  ...s,
  design,
  run: null,
  cursor: 0,
  reached: 0,
  playing: false,
  branched: false,
  problem: null,
})

export function sessionReducer(runScenario: RunScenario) {
  const observe = (s: Session): Session => {
    if (s.run) return s
    let run: RunResult
    try {
      run = runScenario(s.design)
    } catch (error) {
      const missing = error instanceof RangeError && error.message === 'fixture.unavailable'
      return { ...s, playing: false, problem: missing ? 'fixture.unavailable' : 'run.failed' }
    }
    const key = designKey(run.spec)
    const known = s.attempts.some((attempt) => designKey(attempt.spec) === key)
    return { ...s, run, attempts: known ? s.attempts : [...s.attempts, run], problem: null }
  }

  /** Obtain the observation if needed and show the sample after the cursor. */
  const forward = (s: Session, playing: boolean): Session => {
    const ready = observe(s)
    if (!ready.run) return ready
    return show(ready, nextTick(ready.run, ready.cursor), playing)
  }

  return function reduce(s: Session, action: SessionAction): Session {
    switch (action.type) {
      case 'configure': {
        if (!canEdit(s)) return s
        const parsed = specSchema.safeParse(action.spec)
        if (!parsed.success) {
          const message = parsed.error.issues[0]?.message ?? ''
          const problem = message.startsWith('design.') ? (message as Problem) : 'run.failed'
          return { ...s, problem }
        }
        if (designKey(parsed.data) === designKey(s.design)) return s
        return { ...redesign(s, parsed.data), past: [...s.past, s.design], future: [] }
      }
      case 'undo': {
        const design = s.past.at(-1)
        if (!design || !canEdit(s)) return s
        return {
          ...redesign(s, design),
          past: s.past.slice(0, -1),
          future: [s.design, ...s.future],
        }
      }
      case 'redo': {
        const [design, ...future] = s.future
        if (!design || !canEdit(s)) return s
        return { ...redesign(s, design), past: [...s.past, s.design], future }
      }
      case 'run': {
        const atEnd = s.run !== null && s.cursor === s.run.frames.at(-1)?.tick
        const from = { ...s, branched: false, cursor: atEnd ? 0 : s.cursor }
        // Resuming mid-run continues from the shown sample instead of skipping one.
        if (from.run && from.cursor > 0) return show(from, from.cursor, true)
        return forward(from, true)
      }
      case 'advance':
        return s.playing ? forward(s, true) : s
      case 'step':
        return s.playing ? s : forward(s, false)
      case 'trace': {
        const paused = { ...s, pin: RULES.ashaId, playing: false }
        return paused.run && paused.cursor > 0 ? paused : forward(paused, false)
      }
      case 'pause':
        return { ...s, playing: false }
      case 'reset':
        return redesign(s, s.design)
      case 'seek': {
        if (!s.run) return s
        const recorded = action.tick === 0 || s.run.frames.some((f) => f.tick === action.tick)
        return recorded ? show({ ...s, branched: false }, action.tick, false) : s
      }
      case 'branch':
        return { ...s, branched: true, playing: false }
      case 'speed':
        return { ...s, speed: action.value }
      case 'pin':
        return { ...s, pin: action.requestId }
      case 'compare':
        return { ...s, beforeKey: action.key }
      case 'open': {
        const parsed = specSchema.safeParse(action.spec)
        if (!parsed.success) return s
        const same = designKey(parsed.data) === designKey(s.design)
        const base = same
          ? { ...s, playing: false, branched: false }
          : { ...redesign(s, parsed.data), past: [...s.past, s.design], future: [] }
        const ready = action.tick > 0 ? observe(base) : base
        return ready.run ? show(ready, action.tick, false) : ready
      }
      case 'dismiss':
        return { ...s, problem: null }
    }
  }
}
