import { lazy } from 'react'
import { type Adapter, words } from '../../campaign/registry'
import { assess, scenarios, transfer } from './model'
import { bookingRecord } from './record'
export const bookingAdapter: Adapter = {
  engine: 'booking',
  units: ['effects'],
  build(meta) {
    if (meta.version !== 1) throw Error('unsupported race')
    return {
      panel: lazy(() => import('./Race')),
      parse: (data) => bookingRecord.parse(data),
      evidence: (data) => {
        const r = bookingRecord.parse(data)
        const tested = r.tried
        const won = r.transfer && assess(r.transfer, transfer).pass
        return meta.skills.map((s, i) => {
          const cases = i === 0 ? [0, 1] : i === 1 ? [2, 4] : [3]
          const passed = cases.filter((idx) => {
            const plan = scenarios[idx]
            return plan && tested.some((policy) => assess(policy, plan).pass)
          }).length
          const cleared = r.solved && scenarios.every((p) => r.solved && assess(r.solved, p).pass)
          return {
            skill: s.id,
            level:
              won && cleared
                ? 'transfer'
                : cleared || passed === cases.length
                  ? 'independent'
                  : tested.length || r.visited || r.cursor
                    ? 'introduced'
                    : 'unseen',
            value: cleared || passed ? 1 : 0,
          }
        })
      },
      async recheck(data) {
        const r = bookingRecord.parse(data)
        const policy = r.transfer
        const solved = r.solved
        return policy &&
          solved &&
          scenarios.every((p) => assess(solved, p).pass) &&
          assess(policy, transfer).pass
          ? words(
              'Kabir recovered C-1 after restart. One confirmation, C03 free.',
              'Restart ke baad Kabir ko C-1 wapas mila. Ek confirmation, C03 khaali.',
            )
          : null
      },
    }
  },
}
