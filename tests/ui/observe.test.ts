import { describe, expect, it } from 'vitest'
import { fixtures } from '../../src/core/tr01/fixtures'
import { firstDifference, hopsFor, perTick, sampleDesigns, verdict } from '../../src/ui/observe'
import { mockRun } from '../../src/core/tr01/fixtures'

const run = (id: string) => {
  const found = fixtures.find((f) => f.id === id)
  if (!found) throw new Error(`Missing fixture ${id}`)
  return found.run
}

describe('trace visibility', () => {
  it('hides hops that playback has not reached', () => {
    expect(hopsFor(run('baseline'), 12, 0)).toEqual([])
    expect(hopsFor(run('baseline'), 12, 1).map((h) => h.type)).toEqual([
      'admit',
      'admit',
      'enqueue',
    ])
    expect(hopsFor(run('baseline'), 12, 2).at(-1)?.type).toBe('complete')
  })

  it('has nothing for a request the sample does not trace', () => {
    expect(hopsFor(run('baseline'), 13, 100)).toEqual([])
  })
})

describe('per tick figures', () => {
  it('are available only when the previous tick was observed', () => {
    expect(perTick(run('changed-warm'), 1)).toMatchObject({ cacheHits: 3, databaseWork: 6 })
    expect(perTick(run('changed-warm'), 2)).toMatchObject({ cacheHits: 3, databaseWork: 6 })
    expect(perTick(run('changed-warm'), 100)).toBeNull()
    expect(perTick(run('changed-warm'), 0)).toBeNull()
  })
})

describe('verdict', () => {
  it('is withheld until the final tick is shown', () => {
    expect(verdict(run('warm'), 2)).toBeNull()
  })

  it('matches the expected outcome of all seven samples', () => {
    for (const fixture of fixtures) {
      const result = verdict(fixture.run, 100)
      const outcome = !result?.pass ? 'retry' : result.efficient ? 'efficient' : 'pass'
      expect([fixture.id, outcome]).toEqual([fixture.id, fixture.expected])
    }
  })

  it('names the failed checks', () => {
    expect(verdict(run('baseline'), 100)?.checks).toEqual({
      served: false,
      drained: false,
      fresh: true,
      budget: true,
    })
  })
})

describe('comparison', () => {
  it('finds the first shown tick where outcomes differ', () => {
    expect(firstDifference(run('baseline'), run('warm'), 100)).toBe(1)
    expect(firstDifference(run('baseline'), run('api'), 100)).toBeNull()
    expect(firstDifference(run('baseline'), run('warm'), 0)).toBeNull()
  })
})

describe('sample designs', () => {
  it('lists every design the adapter can answer and nothing else', () => {
    expect(sampleDesigns(mockRun)).toHaveLength(fixtures.length)
  })
})
