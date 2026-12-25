import { expect, it } from 'vitest'
import {
  assess,
  basic,
  scenarios,
  simulate,
  transfer,
  verify,
  type Policy,
} from '../../src/modules/booking/model'

const safe: Policy = { claim: 'atomic', memory: 'durable' }
it.each([...scenarios, transfer])('checks ownership and delivery in schedule %#', (plan) => {
  const steps = simulate(safe, plan)
  expect(steps).toEqual(simulate(safe, plan))
  expect(steps.slice(0, 2).map((s) => s.seats.B12)).toEqual([null, null])
  expect(steps.at(-1)).toMatchObject({
    effects: [{ fan: plan.first, id: 'C-1', seat: 'B12' }],
    seats: { B12: plan.first, C03: null },
    replies: { [plan.first]: 'C-1' },
  })
  expect(verify(plan, steps).pass).toBe(true)
  expect(verify(plan, []).pass).toBe(false)
  expect(verify(plan, steps.slice(0, 2)).pass).toBe(false)
  expect(assess({ ...safe, claim: 'check' }, plan).pass).toBe(false)
})
it('retains both stale writes and the overwritten owner', () => {
  const steps = simulate({ ...safe, claim: 'check' }, basic)
  expect(steps[2]?.seats.B12).toBe('Asha')
  expect(steps[3]).toMatchObject({ event: 'duplicate', seats: { B12: 'Kabir' } })
  expect(steps[3]?.effects.map((e) => e.fan)).toEqual(['Asha', 'Kabir'])
})
it('distinguishes a lost reply from a lost write and process memory from durable intent', () => {
  const lost = { ...basic, lost: true, retry: 'after' } as const
  const temp = { ...safe, memory: 'volatile' } as const
  expect(assess(temp, lost).pass).toBe(true)
  expect(assess(temp, { ...lost, restart: true }).pass).toBe(false)
  expect(assess({ ...safe, memory: 'none' }, lost).pass).toBe(false)
  expect(assess(safe, { ...basic, lost: true }).pass).toBe(false)
  const steps = simulate(safe, transfer)
  expect(steps.find((s) => s.event === 'lost')?.replies.Kabir).toBeNull()
  expect(steps.find((s) => s.event === 'restart')?.stored[0]?.id).toBe('C-1')
  expect(steps.find((s) => s.event === 'replay')?.id).toBe('C-1')
  expect(steps.find((s) => s.event === 'conflict')?.effects).toEqual(steps[3]?.effects)
})
it('only the guarded durable policy survives the full suite', () => {
  for (const claim of ['check', 'atomic'] as const)
    for (const memory of ['none', 'volatile', 'durable'] as const) {
      const results = scenarios.map((p) => assess({ claim, memory }, p))
      expect(results.every((r) => r.pass)).toBe(claim === 'atomic' && memory === 'durable')
    }
})
it('rejects missing delivery, tampered effects, missing restart and transient conflict writes', () => {
  const log = simulate(safe, transfer)
  for (const event of ['delivery', 'pending', 'lost', 'restart', 'replay', 'won', 'conflict'])
    expect(
      verify(
        transfer,
        log.filter((s) => s.event !== event),
      ).pass,
    ).toBe(false)
  const conflict = log.find((s) => s.event === 'conflict')
  if (!conflict) throw Error('missing conflict')
  conflict.seats.C03 = 'Asha'
  expect(verify(transfer, log).pass).toBe(false)
  conflict.seats.C03 = null
  const effect = conflict.effects[0]
  if (!effect) throw Error('missing effect')
  conflict.effects.push(effect)
  expect(verify(transfer, log).pass).toBe(false)
  conflict.effects.pop()
  effect.fan = 'Asha'
  expect(verify(transfer, log).pass).toBe(false)
})
