import { describe, expect, it } from 'vitest'
import {
  events,
  initial,
  type Policy,
  scenarios,
  simulate,
  transfer,
} from '../../src/modules/booking/model'
import { explainStep, fansAt, stageFor } from '../../src/modules/booking/story'
import { chairSpots } from '../../src/world/city3d/stand'

const en = (text: string, _: string) => text
const hi = (_: string, text: string) => text
const policies: Policy[] = (['check', 'atomic'] as const).flatMap((claim) =>
  (['none', 'volatile', 'durable'] as const).map((memory) => ({ claim, memory })),
)
const runs = policies.flatMap((policy) =>
  [...scenarios, transfer].map((plan) => ({ policy, plan, steps: simulate(policy, plan) })),
)
const board = { score: null, outOf: 5, won: false }

describe('booking steps in plain words', () => {
  it('explains every step of every rule set in both languages', () => {
    const met = new Set<string>()
    for (const { policy, steps } of runs)
      for (const step of steps) {
        met.add(step.event)
        for (const say of [en, hi]) {
          const text = explainStep(step, policy.memory === 'durable', say)
          expect(text.length).toBeGreaterThan(20)
          expect(text).not.toMatch(/undefined|null/)
        }
        expect(explainStep(step, false, en)).not.toBe(explainStep(step, false, hi))
      }
    expect([...met].sort()).toEqual([...events].sort())
  })

  it('says a saved result survives a restart only when the record shows it', () => {
    for (const { policy, steps } of runs)
      for (const step of steps.filter((item) => item.event === 'restart')) {
        const text = explainStep(step, policy.memory === 'durable', en)
        expect(text.includes('still there')).toBe(step.stored.length > 0)
        expect(text.includes('no saved result')).toBe(step.stored.length === 0)
      }
  })

  it('calls a no wrong only when that fan already owns the seat', () => {
    for (const { steps } of runs)
      for (const step of steps.filter((item) => item.event === 'taken'))
        expect(explainStep(step, false, en).includes('wrong')).toBe(
          step.seats[step.seat] === step.fan,
        )
  })

  it('counts the confirmations that the ledger holds', () => {
    for (const { steps } of runs)
      for (const step of steps.filter((item) => item.event === 'duplicate'))
        expect(explainStep(step, false, en)).toContain(`${step.effects.length} confirmations`)
  })
})

describe('the seat on stage', () => {
  it('shows every ledger entry and marks a double booking', () => {
    for (const { plan, steps } of runs)
      for (let at = 0; at <= steps.length; at++) {
        const state = steps[at - 1] ?? initial()
        const model = stageFor(steps.slice(0, at), state, plan, board)
        expect(model.slips.map((slip) => slip.text)).toEqual(state.effects.map((e) => e.id))
        const b12 = state.effects.filter((effect) => effect.seat === 'B12').length
        expect(model.seats[0]?.tone === 'wrong').toBe(b12 > 1)
        expect(model.seats.length).toBe(plan.conflict ? 2 : 1)
        expect(model.dark).toBe(steps[at - 1]?.event === 'restart')
      }
  })

  it('keeps a stale look visible until that fan acts, and shows a lost reply', () => {
    const steps = simulate({ claim: 'check', memory: 'none' }, scenarios[2] ?? transfer)
    expect(fansAt(steps.slice(0, 2)).map((fan) => fan.sees)).toEqual([true, true])
    expect(fansAt(steps.slice(0, 3)).map((fan) => fan.sees)).toEqual([false, true])
    const lost = steps.findIndex((step) => step.event === 'lost')
    expect(fansAt(steps.slice(0, lost + 1))[0]).toMatchObject({ lost: true, reply: null })
  })

  it('gives each chair its own place', () => {
    for (let count = 1; count <= 12; count++) {
      const spots = chairSpots(count)
      expect(spots).toHaveLength(count)
      expect(new Set(spots.map((spot) => `${spot.x} ${spot.z}`)).size).toBe(count)
      expect(Math.max(...spots.map((spot) => spot.x))).toBeLessThan(7)
    }
  })
})
