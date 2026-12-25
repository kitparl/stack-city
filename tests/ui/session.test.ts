import { describe, expect, it } from 'vitest'
import type { RunSpec } from '../../src/core/tr01/contract'
import { fixtures, mockRun } from '../../src/core/tr01/fixtures'
import {
  createSession,
  designKey,
  isLocked,
  type Session,
  type SessionAction,
  sessionReducer,
} from '../../src/ui/session'

const spec = (id: string): RunSpec => {
  const found = fixtures.find((f) => f.id === id)
  if (!found) throw new Error(`Missing fixture ${id}`)
  return found.run.spec
}
const play = (...actions: SessionAction[]): Session =>
  actions.reduce(sessionReducer(mockRun), createSession())

describe('running and playback', () => {
  it('starts on the baseline design with nothing observed', () => {
    const s = createSession()
    expect(s.design).toEqual(spec('baseline'))
    expect(s.run).toBeNull()
    expect(s.cursor).toBe(0)
  })

  it('moves only between recorded sample ticks and stops at the last one', () => {
    let s = play({ type: 'run' })
    expect([s.cursor, s.playing]).toEqual([1, true])
    const next = sessionReducer(mockRun)
    s = next(s, { type: 'advance' })
    expect(s.cursor).toBe(2)
    s = next(s, { type: 'advance' })
    expect([s.cursor, s.playing]).toEqual([100, false])
  })

  it('pauses, steps one sample, and ignores steps while playing', () => {
    expect(play({ type: 'run' }, { type: 'step' }).cursor).toBe(1)
    expect(play({ type: 'run' }, { type: 'pause' }, { type: 'step' }).cursor).toBe(2)
  })

  it('replays from the first sample when run again at the end', () => {
    const s = play({ type: 'run' }, { type: 'seek', tick: 100 }, { type: 'run' })
    expect([s.cursor, s.playing]).toEqual([1, true])
  })

  it('refuses to seek to a tick that has no observation', () => {
    const s = play({ type: 'run' }, { type: 'seek', tick: 50 })
    expect(s.cursor).toBe(1)
    expect(play({ type: 'run' }, { type: 'seek', tick: 0 }).cursor).toBe(0)
  })

  it('reset returns to tick zero with the current design', () => {
    const s = play({ type: 'configure', spec: spec('warm') }, { type: 'run' }, { type: 'reset' })
    expect([s.cursor, s.run]).toEqual([0, null])
    expect(s.design).toEqual(spec('warm'))
  })

  it('trace loads the observation paused on the first sample and follows Asha', () => {
    const s = play({ type: 'pin', requestId: 99 }, { type: 'trace' })
    expect([s.cursor, s.playing, s.pin]).toEqual([1, false, 12])
  })
})

describe('editing', () => {
  it('starts a new attempt at tick zero and supports undo and redo', () => {
    let s = play({ type: 'run' }, { type: 'pause' }, { type: 'configure', spec: spec('warm') })
    expect([s.run, s.cursor]).toEqual([null, 0])
    const next = sessionReducer(mockRun)
    s = next(s, { type: 'undo' })
    expect(s.design).toEqual(spec('baseline'))
    s = next(s, { type: 'redo' })
    expect(s.design).toEqual(spec('warm'))
  })

  it('clears redo after a fresh edit', () => {
    const s = play(
      { type: 'configure', spec: spec('warm') },
      { type: 'undo' },
      { type: 'configure', spec: spec('api') },
      { type: 'redo' },
    )
    expect(s.design).toEqual(spec('api'))
  })

  it('rejects an invalid design before changing anything', () => {
    const before = play({ type: 'configure', spec: spec('database') })
    const s = sessionReducer(mockRun)(before, {
      type: 'configure',
      spec: { ...spec('database'), upgrades: ['database', 'api'] },
    })
    expect(s.design).toEqual(spec('database'))
    expect(s.past).toEqual(before.past)
    expect(s.problem).toBe('design.overBudget')
  })

  it('does not edit while playing', () => {
    const s = play({ type: 'run' }, { type: 'configure', spec: spec('warm') })
    expect(s.design).toEqual(spec('baseline'))
  })

  it('requires an explicit branch after seeking back into history', () => {
    let s = play({ type: 'run' }, { type: 'seek', tick: 100 }, { type: 'seek', tick: 2 })
    expect(isLocked(s)).toBe(true)
    const next = sessionReducer(mockRun)
    expect(next(s, { type: 'configure', spec: spec('warm') }).design).toEqual(spec('baseline'))
    s = next(s, { type: 'branch' })
    expect(isLocked(s)).toBe(false)
    expect(next(s, { type: 'configure', spec: spec('warm') }).design).toEqual(spec('warm'))
  })
})

describe('evidence', () => {
  it('reports a missing sample without substituting another case', () => {
    const s = play(
      { type: 'configure', spec: { ...spec('baseline'), mix: 'changed' } },
      { type: 'run' },
    )
    expect(s.problem).toBe('fixture.unavailable')
    expect([s.run, s.playing, s.attempts.length]).toEqual([null, false, 0])
  })

  it('keeps one attempt per design, in the order first observed', () => {
    const s = play(
      { type: 'run' },
      { type: 'pause' },
      { type: 'configure', spec: spec('warm') },
      { type: 'run' },
      { type: 'pause' },
      { type: 'undo' },
      { type: 'run' },
    )
    expect(s.attempts.map((run) => designKey(run.spec))).toEqual([
      designKey(spec('baseline')),
      designKey(spec('warm')),
    ])
  })

  it('treats upgrade order as the same design', () => {
    expect(designKey(spec('api-warm'))).toBe(
      designKey({ ...spec('api-warm'), upgrades: ['cache', 'api'] }),
    )
  })
})
