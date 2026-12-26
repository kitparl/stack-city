import { lazy } from 'react'
import { type Adapter, words } from '../../campaign/registry'
import { passed } from '../lab/model'
import { dailyRecord } from './record'

const parse = (data: unknown) => dailyRecord.parse(data)
const adapter: Adapter = {
  engine: 'daily',
  units: ['days'],
  build(meta) {
    if (meta.version !== 1) throw Error('unsupported daily')
    return {
      panel: lazy(() => import('./Panel')),
      parse,
      evidence(data) {
        const days = Object.values(parse(data).days)
        const solved = days.filter((d) => d.solved)
        return meta.skills.map((s) => ({
          skill: s.id,
          level: solved.some((d) => !d.helped)
            ? 'independent'
            : solved.length
              ? 'guided'
              : days.length
                ? 'introduced'
                : 'unseen',
          value: solved.length,
        }))
      },
      async recheck(data, signal) {
        const { daily } = await import('./generate')
        const last = Object.entries(parse(data).days)
          .filter(([, d]) => d.solved)
          .sort(([a], [b]) => (a < b ? 1 : -1))[0]
        if (!last?.[1].solved) return null
        return passed(await daily(last[0]).run(last[1].solved, false, signal))
          ? words('Your last daily fix held again.', 'Tumhara pichla daily fix phir tika.')
          : null
      },
    }
  },
}
export default adapter
