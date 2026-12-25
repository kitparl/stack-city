import { describe, expect, it } from 'vitest'
import { fanSpot, nodeAt, PAD, padAt, queueSpot, seatSpot } from '../../src/world/city3d/layout'
import { firstTier, Governor } from '../../src/world/city3d/quality'
import { OVERVIEW, Rig } from '../../src/world/city3d/rig'

describe('layout', () => {
  it('gives all 600 waiting requests their own place clear of buildings and plots', () => {
    const spots = Array.from({ length: 600 }, (_, rank) =>
      queueSpot(rank, rank % 5, { x: 0, y: 0, z: 0 }),
    )
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const [a, b] = [spots[i], spots[j]]
        if (a && b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.23)
      }
    const solid = [...Object.values(padAt), nodeAt.api, nodeAt.gateway]
    for (const spot of spots)
      for (const place of solid)
        expect(Math.max(Math.abs(spot.x - place.x), Math.abs(spot.z - place.z))).toBeGreaterThan(
          PAD / 2,
        )
  })

  it('gives every request a different seat and every fan a place to stand', () => {
    const seats = new Set(
      Array.from({ length: 1200 }, (_, i) => {
        const seat = seatSpot(i + 1, { x: 0, y: 0, z: 0, angle: 0 })
        return `${seat.x.toFixed(3)},${seat.y.toFixed(3)},${seat.z.toFixed(3)}`
      }),
    )
    expect(seats.size).toBe(1200)
    expect(fanSpot(49, { x: 0, y: 0, z: 0 }).z).toBeLessThan(14)
  })
})

describe('camera', () => {
  it('stays near the city however far the player drags, turns or zooms', () => {
    const rig = new Rig()
    for (let i = 0; i < 200; i++) {
      rig.pan(900, -900, 600)
      rig.zoom(1.4)
      rig.turn(0.3, 0.4)
    }
    expect(Math.abs(rig.goal.x)).toBeLessThanOrEqual(30)
    expect(rig.goal.z).toBeLessThanOrEqual(18)
    expect(rig.goal.distance).toBeLessThanOrEqual(88)
    expect(rig.goal.pitch).toBeLessThan(Math.PI / 2)
    rig.overview()
    expect(Math.cos(rig.goal.yaw)).toBeCloseTo(1)
    expect(Math.abs(rig.goal.yaw - rig.view.yaw)).toBeLessThan(70)
  })

  it('glides to a goal and then stops moving', () => {
    const rig = new Rig()
    rig.moveTo({ x: 10, z: 0, distance: 24 })
    expect(rig.update(1 / 60)).toBe(true)
    expect(rig.view.x).toBeGreaterThan(OVERVIEW.x)
    expect(rig.view.x).toBeLessThan(10)
    for (let i = 0; i < 600; i++) rig.update(1 / 60)
    expect(rig.update(1 / 60)).toBe(false)
    expect(rig.view).toEqual(rig.goal)
  })

  it('drags the ground with the pointer after a quarter turn', () => {
    const rig = new Rig()
    rig.turn(Math.PI / 2)
    const before = { ...rig.goal }
    rig.pan(100, 0, 600)
    expect(rig.goal.x).toBeCloseTo(before.x)
    expect(rig.goal.z).toBeGreaterThan(before.z)
  })
})

describe('adaptive quality', () => {
  const feed = (governor: Governor, ms: number, frames: number) => {
    const out: string[] = []
    for (let i = 0; i < frames; i++) {
      const change = governor.sample(ms)
      if (change) out.push(change)
    }
    return out
  }
  it('starts lower on small devices', () => {
    expect(firstTier({ cores: 8, memory: 8, touch: false })).toBe('high')
    expect(firstTier({ cores: 8, memory: 8, touch: true })).toBe('medium')
    expect(firstTier({ cores: 2, touch: true })).toBe('low')
    expect(firstTier({ touch: false })).toBe('high')
  })
  it('gives detail back when a battery saver, not drawing, limits the frame rate', () => {
    const governor = new Governor('high')
    expect(feed(governor, 33.3, 225)).toEqual(['medium', 'low', 'high'])
    expect(feed(governor, 33.3, 900)).toEqual([])
    // A device that slows down later can still trade detail for speed.
    expect(feed(governor, 60, 90)).toEqual(['medium'])
    const helped = new Governor('medium')
    expect(feed(helped, 33.3, 90)).toEqual(['low'])
    expect(feed(helped, 16.7, 450)).toEqual([])
  })
  it('decides within seconds when each frame is very slow, and says so once', () => {
    const governor = new Governor('high')
    expect(feed(governor, 200, 60)).toEqual(['medium', 'low', 'struggling'])
    expect(feed(governor, 200, 200)).toEqual([])
  })
  it('steps down only after sustained late frames, then reports a struggling device', () => {
    const governor = new Governor('high')
    expect(feed(governor, 16.7, 405)).toEqual([])
    expect(feed(governor, 40, 45)).toEqual([])
    expect(feed(governor, 16.7, 45)).toEqual([])
    expect(feed(governor, 40, 90)).toEqual(['medium'])
    expect(feed(governor, 40, 90)).toEqual(['low'])
    expect(feed(governor, 40, 90)).toEqual([])
    expect(feed(governor, 120, 90)).toEqual(['struggling'])
  })
  it('ignores tab switches', () => {
    expect(feed(new Governor('high'), 5000, 500)).toEqual([])
  })
})
