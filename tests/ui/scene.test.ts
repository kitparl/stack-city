import { describe, expect, it } from 'vitest'
import { fixtures } from '../../src/core/tr01/fixtures'
import { queueMarkers, sceneFor } from '../../src/world/scene-model'

const run = (id: string) => {
  const found = fixtures.find((f) => f.id === id)
  if (!found) throw new Error(`Missing fixture ${id}`)
  return found.run
}

describe('queue markers', () => {
  it('uses one group per twelve waiting and shows the remainder', () => {
    expect(queueMarkers(600)).toEqual({ groups: 50, remainder: 0 })
    expect(queueMarkers(3)).toEqual({ groups: 0, remainder: 3 })
    expect(queueMarkers(0)).toEqual({ groups: 0, remainder: 0 })
  })
})

describe('scene model', () => {
  it('shows the design without counts before anything is observed', () => {
    const scene = sceneFor(run('api-warm').spec, null, null)
    expect(scene).toMatchObject({ apiUnits: 2, cache: 'event', databaseUpgraded: false })
    expect(scene.queue).toBeNull()
    expect(scene.focus).toBeNull()
  })

  it('takes the queue from the observed frame only', () => {
    const fixture = run('baseline')
    const scene = sceneFor(fixture.spec, fixture.frames[2] ?? null, fixture.trace[2] ?? null)
    expect(scene.queue).toEqual({ total: 600, groups: 50, remainder: 0 })
    expect(scene.focus).toEqual({ requestId: 12, node: 'database', state: 'waiting' })
  })

  it('opens the gate only for a finished passing observation', () => {
    const fixture = run('warm')
    expect(sceneFor(fixture.spec, fixture.frames[1] ?? null, null).gateOpen).toBe(false)
    expect(sceneFor(fixture.spec, fixture.frames[2] ?? null, null).gateOpen).toBe(true)
    const jam = run('baseline')
    expect(sceneFor(jam.spec, jam.frames[2] ?? null, null).gateOpen).toBe(false)
  })
})

describe('database link', () => {
  it('disappears only when both lookups bypass the database', () => {
    const spec = run('warm').spec
    expect(sceneFor(spec, null, null).databaseLinked).toBe(true)
    const unsafe = { ...spec, preview: true, routes: { event: 'cache', live: 'cache' } } as const
    expect(sceneFor(unsafe, null, null).databaseLinked).toBe(false)
  })
})
