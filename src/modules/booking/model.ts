import { z } from 'zod'

export const policySchema = z.strictObject({
  claim: z.enum(['check', 'atomic']),
  memory: z.enum(['none', 'volatile', 'durable']),
})
export type Policy = z.infer<typeof policySchema>
export const scheduleSchema = z.strictObject({
  reader: z.enum(['Asha', 'Kabir']),
  first: z.enum(['Asha', 'Kabir']),
  retry: z.enum(['off', 'during', 'after']),
  lost: z.boolean(),
  restart: z.boolean(),
  conflict: z.boolean(),
})
export type Schedule = z.infer<typeof scheduleSchema>
export const basic: Schedule = {
  reader: 'Asha',
  first: 'Asha',
  retry: 'off',
  lost: false,
  restart: false,
  conflict: false,
}
export const scenarios: Schedule[] = [
  basic,
  { ...basic, first: 'Kabir' },
  { ...basic, lost: true, restart: true, retry: 'after' },
  { ...basic, conflict: true },
  { ...basic, retry: 'during' },
]
export const transfer: Schedule = {
  ...basic,
  reader: 'Kabir',
  first: 'Kabir',
  lost: true,
  restart: true,
  retry: 'during',
  conflict: true,
}
type Fan = Schedule['first']
type Seat = 'B12' | 'C03'
type Effect = { id: string; fan: Fan; seat: Seat }
type State = {
  seats: Record<Seat, Fan | null>
  effects: Effect[]
  replies: Record<Fan, string | null>
  stored: Effect[]
  pending: boolean
}
export const events = [
  'read',
  'pending',
  'unprotected',
  'won',
  'taken',
  'duplicate',
  'lost',
  'restart',
  'replay',
  'conflict',
  'delivery',
] as const
export type Step = State & {
  fan: Fan | null
  event: (typeof events)[number]
  seat: Seat
  id: string | null
}
export const other = (fan: Fan) => (fan === 'Asha' ? 'Kabir' : 'Asha')
export const request = (fan: Fan) => (fan === 'Asha' ? 'A1' : 'K1')
const scope = (fan: Fan) => [fan, 'book', request(fan)].join('/')
export const initial = (): State => ({
  seats: { B12: null, C03: null },
  effects: [],
  replies: { Asha: null, Kabir: null },
  stored: [],
  pending: false,
})

/** One modeled local transaction per claim. Never infer the ledger from the last owner. */
export function simulate(policy: Policy, plan: Schedule): Step[] {
  const state = initial()
  const log: Step[] = []
  const earlier = new Map<Fan, boolean>()
  const first = plan.first
  const records = new Map<string, Effect>()
  function emit(
    event: Step['event'],
    fan: Fan | null,
    id: string | null = null,
    seat: Seat = 'B12',
  ) {
    log.push({ ...structuredClone(state), event, fan, id, seat })
  }
  for (const fan of [plan.reader, other(plan.reader)] as const) {
    earlier.set(fan, state.seats.B12 === null)
    emit('read', fan)
  }
  if (plan.retry === 'during') {
    state.pending = true
    emit(policy.memory === 'none' ? 'unprotected' : 'pending', first)
  }
  function claim(fan: Fan, seat: Seat, original = false) {
    const key = scope(fan)
    const found = records.get(key)
    if (found) {
      if (found.seat !== seat) {
        emit('conflict', fan, null, seat)
        return
      }
      state.replies[fan] = found.id
      emit('replay', fan, found.id, seat)
      return
    }
    const free = state.seats[seat] === null
    const useRead = policy.claim === 'check' && seat === 'B12' && (original || state.pending)
    if (!(useRead ? earlier.get(fan) : free)) {
      state.replies[fan] = 'taken'
      emit('taken', fan, null, seat)
      return
    }
    const effect = { fan, seat, id: `C-${state.effects.length + 1}` }
    state.seats[seat] = fan
    state.effects.push(effect)
    if (policy.memory !== 'none') records.set(key, effect)
    state.stored = [...records.values()]
    emit(free ? 'won' : 'duplicate', fan, effect.id, seat)
    if (original && fan === first && plan.lost) emit('lost', fan, effect.id)
    else state.replies[fan] = effect.id
  }
  claim(first, 'B12', true)
  claim(other(first), 'B12', true)
  if (plan.restart) {
    if (policy.memory !== 'durable') records.clear()
    state.stored = [...records.values()]
    earlier.clear()
    emit('restart', null)
  }
  if (plan.retry !== 'off') {
    claim(first, 'B12')
    state.pending = false
  }
  if (plan.conflict) claim(first, 'C03')
  // Include delivery as a separate observation even if the final operation failed.
  log.push({
    ...structuredClone(state),
    event: 'delivery',
    fan: first,
    id: state.replies[first],
    seat: 'B12',
  })
  return log
}

export function verify(plan: Schedule, steps: Step[]) {
  const last = steps.at(-1),
    winner = last?.effects[0]
  const commit = steps.findIndex((s) => s.event === 'won')
  const loss = steps.findIndex((s) => s.event === 'lost')
  const reboot = steps.findIndex((s) => s.event === 'restart')
  const again = steps.findIndex((s) => s.event === 'replay')
  const waiting = steps.findIndex((s) => s.event === 'pending')
  const one =
    !!winner &&
    winner.seat === 'B12' &&
    winner.fan === plan.first &&
    last?.seats.B12 === winner.fan &&
    last.effects.length === 1 &&
    commit >= 2 &&
    steps[commit]?.id === winner.id &&
    steps[commit]?.fan === winner.fan &&
    steps.every((s, i) =>
      i < commit
        ? s.effects.length === 0 && s.seats.B12 === null
        : s.effects.length === 1 &&
          s.effects[0]?.id === winner.id &&
          s.effects[0].fan === winner.fan &&
          s.effects[0].seat === 'B12' &&
          s.seats.B12 === winner.fan,
    )
  const delivered =
    !!winner &&
    last?.event === 'delivery' &&
    last.id === winner.id &&
    last.fan === winner.fan &&
    (!plan.lost || (loss > commit && steps[loss]?.replies[winner.fan] === null)) &&
    (!plan.restart || reboot > Math.max(commit, loss)) &&
    last.replies[plan.first] === winner.id &&
    last.replies[other(plan.first)] === 'taken' &&
    !last.pending
  const retry =
    plan.retry === 'off' ||
    (!!winner &&
      again > Math.max(commit, loss, reboot) &&
      steps[again]?.id === winner.id &&
      steps[again]?.fan === winner.fan &&
      steps[again]?.stored.some(
        (r) => r.fan === winner.fan && r.id === winner.id && r.seat === 'B12',
      ) === true &&
      (plan.retry !== 'during' ||
        (waiting >= 0 && waiting < commit && steps[waiting]?.pending === true)))
  const intent =
    !plan.conflict ||
    (!!last &&
      steps.every((s) => s.seats.C03 === null) &&
      steps.some((s) => s.event === 'conflict' && s.seat === 'C03' && s.fan === plan.first))
  const checks = { one, delivered, retry, intent }
  return { checks, pass: Object.values(checks).every(Boolean) }
}
export const assess = (policy: Policy, plan: Schedule) => verify(plan, simulate(policy, plan))
