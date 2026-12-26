import { lazy } from 'react'
import type { Adapter } from '../../campaign/registry'
import { attempted, interviewRecord } from './record'

const parse = (data: unknown) => interviewRecord.parse(data)
const adapter: Adapter = {
  engine: 'interview',
  units: ['rounds'],
  build(meta) {
    if (meta.version !== 1) throw Error('unsupported interview')
    return {
      panel: lazy(() => import('./Studio')),
      parse,
      evidence(data) {
        const rounds = Object.values(parse(data).rounds)
        // Free text and self-review never count as proof of a skill.
        return meta.skills.map((s) => ({
          skill: s.id,
          level: rounds.length ? 'introduced' : 'unseen',
          value: rounds.filter(attempted).length,
        }))
      },
      recheck: async () => null,
    }
  },
}
export default adapter
