import { describe, expect, it } from 'vitest'
import { fixtures } from '../../src/core/tr01/fixtures'
import { runScenario } from '../../src/engine'
import { designFor } from '../../src/ui/observe'
import { Flow, paceFor, type Spot } from '../../src/world/city3d/flow'

const spot = (): Spot => ({ x: 0, y: 0, z: 0, phase: 'entry' })
const seen = (flow: Flow, now: number) => {
  const phases = { entry: 0, cache: 0, database: 0, waiting: 0, serving: 0, gone: 0 }
  const waiting: number[] = []
  for (let id = 1; id <= flow.size; id++) {
    const at = spot()
    if (!flow.place(id, now, at)) phases.gone++
    else {
      phases[at.phase]++
      if (at.phase === 'waiting') waiting.push(id)
    }
  }
  return { ...phases, ids: waiting }
}
const answers = (flow: Flow, now: number) => {
  let correct = 0
  let stale = 0
  for (let id = 1; id <= flow.size; id++) {
    const answer = flow.answer(id, now)
    if (answer === 1) correct++
    if (answer === 2) stale++
  }
  return { correct, stale }
}

describe('settled picture', () => {
  it.each(fixtures)('equals every recorded frame for $id', ({ run }) => {
    const real = runScenario(run.spec)
    const flow = new Flow(real)
    for (const frame of real.frames) {
      flow.show(frame.tick, 0, null)
      const now = seen(flow, 0)
      expect(now.waiting).toBe(frame.pending)
      expect(now.entry + now.cache + now.database + now.serving).toBe(0)
      expect(answers(flow, 0)).toEqual({ correct: frame.correct, stale: frame.incorrect })
      expect(flow.settled(0)).toBe(true)
    }
  })

  it('shows old answers from an unsafe preview as stale, never as correct', () => {
    const spec = {
      ...designFor('normal', ['cache']),
      preview: true,
      routes: { event: 'cache', live: 'cache' },
    } as const
    const flow = new Flow(runScenario({ ...spec, upgrades: ['cache'] }))
    flow.show(100, 0, null)
    expect(answers(flow, 0)).toEqual({ correct: 900, stale: 300 })
    expect(flow.answer(10, 0)).toBe(2)
  })

  it('goes back to an empty plaza at the start', () => {
    const flow = new Flow(runScenario(designFor('normal', [])))
    flow.show(100, 0, null)
    flow.show(0, 0, null)
    expect(seen(flow, 0).gone).toBe(1200)
  })
})

describe('moving picture', () => {
  const steps = (flow: Flow, from: number, seconds: number) => {
    let now = from
    for (; now < from + seconds; now += 1 / 60) flow.update(now, 1 / 60)
    return now
  }

  it('moves only the requests of the stepped tick and then matches the frame', () => {
    const run = runScenario(designFor('normal', ['cache']))
    const flow = new Flow(run)
    flow.show(1, 0, paceFor(false, 1))
    flow.update(0.5, 1 / 60)
    const moving = seen(flow, 0.5)
    expect(moving.entry).toBeGreaterThan(0)
    expect(moving.gone).toBeGreaterThanOrEqual(1188)
    expect(flow.settled(0.5)).toBe(false)
    const end = steps(flow, 0.5, 4)
    expect(flow.settled(end)).toBe(true)
    expect(seen(flow, end).waiting).toBe(0)
    expect(answers(flow, end)).toEqual({ correct: 12, stale: 0 })
  })

  it.each([0.5, 1, 2] as const)('lands on the same picture after playing at %s×', (speed) => {
    const run = runScenario(designFor('normal', []))
    const flow = new Flow(run)
    let now = 0
    for (let tick = 1; tick <= 40; tick++) {
      flow.show(tick, now, paceFor(true, speed))
      now = steps(flow, now, 0.1 / speed)
    }
    // Never ahead of the recording while packets are still travelling.
    expect(answers(flow, now).correct).toBeLessThanOrEqual(240)
    now = steps(flow, now, 3)
    const played = seen(flow, now)
    const jumped = new Flow(run)
    jumped.show(40, 0, null)
    expect(played.ids).toEqual(seen(jumped, 0).ids)
    expect(played.waiting).toBe(run.frames[39]?.pending)
    expect(answers(flow, now)).toEqual(answers(jumped, 0))
  })

  it('serves the line in recorded order and keeps Asha findable', () => {
    const run = runScenario(designFor('normal', []))
    const flow = new Flow(run)
    flow.show(1, 0, null)
    const asha = spot()
    expect(flow.place(12, 0, asha)).toBe(true)
    expect(asha.phase).toBe('waiting')
    flow.show(2, 0, paceFor(false, 1))
    const now = steps(flow, 0, 5)
    expect(flow.place(12, now, spot())).toBe(false)
    expect(flow.answer(12, now)).toBe(1)
    expect(seen(flow, now).ids[0]).toBe(13)
  })

  it('does not animate a jump along the timeline', () => {
    const flow = new Flow(runScenario(designFor('changed', ['cache'])))
    flow.show(3, 0, null)
    flow.show(60, 1, paceFor(true, 1))
    expect(flow.settled(1)).toBe(true)
    expect(seen(flow, 1).waiting).toBe(180)
  })
})
