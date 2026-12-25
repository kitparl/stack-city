import { assert, expect, it } from 'vitest'
import {
  commandSchema,
  type Frame,
  type RunSpec,
  type TraceEvent,
} from '../../src/core/tr01/contract'
import { runScenario } from '../../src/engine'
import { simulate } from '../../src/engine/simulation'

const spec: RunSpec = {
  version: 1,
  missionId: 'TR-01',
  seed: 42,
  mix: 'changed',
  upgrades: ['cache', 'api'],
  routes: { event: 'cache', live: 'database' },
  preview: false,
}

it('replays a serialized design exactly and isolates inputs, snapshots and runs', () => {
  const input = structuredClone(spec)
  const original = runScenario(input)
  const serialized = JSON.stringify(original)
  const replay = runScenario(JSON.parse(JSON.stringify(input)))
  expect(JSON.stringify(replay)).toBe(serialized)
  expect(input).toEqual(spec)
  original.spec.routes.live = 'cache'
  original.spec.upgrades.pop()
  assert.isDefined(original.frames[0])
  original.frames[0].admitted.database = 0
  original.trace.pop()
  expect(original.frames[1]?.admitted.database).toBe(18)
  expect(input).toEqual(spec)
  expect(JSON.stringify(replay)).toBe(serialized)
  expect(JSON.stringify(runScenario(input))).toBe(serialized)
})

it('preserves the seed and purchase order without randomizing fixed traffic', () => {
  const a = runScenario(spec)
  const b = runScenario({ ...spec, seed: 0, upgrades: ['api', 'cache'] })
  expect(b.spec).toMatchObject({ seed: 0, upgrades: ['api', 'cache'] })
  expect(b.frames).toEqual(a.frames)
  expect(b.trace).toEqual(a.trace)
})

// Model the consumer's pacing with virtual pulses. No timer or playback
// state crosses the public runScenario boundary.
it.each([0.5, 1, 2] as const)(
  'pauses, steps and resumes at %sx with identical evidence',
  (value) => {
    const command = commandSchema.parse({ type: 'speed', value })
    assert(command.type === 'speed')
    const speed = command.value
    const expected = runScenario(spec)
    const iterator = simulate(spec)
    const frames: Frame[] = []
    const trace: TraceEvent[] = []
    function step() {
      const next = iterator.next()
      assert(!next.done)
      frames.push(next.value.frame)
      trace.push(...next.value.events)
    }
    let credit = 0
    function play(pulses: number) {
      for (let i = 0; i < pulses; i++) {
        credit += speed
        while (credit >= 1 && frames.length < 100) {
          step()
          credit--
        }
      }
    }

    play(20 / value)
    expect(frames).toEqual(expected.frames.slice(0, 20))
    expect(trace).toEqual(expected.trace.filter((e) => e.tick <= 20))
    // Inspect an earlier frame and run another design while this queue is paused.
    const earlier = frames[4]
    runScenario({ ...spec, mix: 'normal' })
    expect(frames.at(-1)?.tick).toBe(20)
    expect(earlier).toEqual(expected.frames[4])
    step()
    expect(frames.at(-1)).toEqual(expected.frames[20])
    play(Math.ceil(79 / value))
    expect(iterator.next().done).toBe(true)
    expect(frames).toEqual(expected.frames)
    expect(trace).toEqual(expected.trace)
  },
)
