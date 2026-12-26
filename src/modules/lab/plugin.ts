import { createElement, lazy } from 'react'
import { type Adapter, type PanelProps, words } from '../../campaign/registry'
import { findLevel } from './load'
import { freshLab, type LabRecord, labRecord, labStars, passed } from './model'

const parse = (data: unknown): LabRecord => labRecord.parse(data)

const lab: Adapter = {
  engine: 'lab',
  units: ['stars'],
  build(meta) {
    if (meta.version !== 1) throw Error('unsupported lab')
    return {
      panel: lazy(async () => {
        const [{ Lab }, level] = await Promise.all([import('./Lab'), findLevel(meta.id)])
        return {
          default: ({ record, locale, update, onward, still }: PanelProps) =>
            createElement(Lab, {
              level,
              locale,
              record: record === undefined ? freshLab : parse(record),
              update,
              onward: onward && (() => onward(locale)),
              still: still ?? false,
            }),
        }
      }),
      parse,
      evidence(data) {
        const r = parse(data)
        return meta.skills.map((s) => ({
          skill: s.id,
          level: r.transfer
            ? 'transfer'
            : r.solved
              ? r.helped
                ? 'guided'
                : 'independent'
              : r.runs
                ? 'introduced'
                : 'unseen',
          value: labStars(r),
        }))
      },
      /** The saved setup has to pass again. A star in the file alone proves nothing. */
      async recheck(data, signal) {
        const { transfer } = parse(data)
        if (!transfer) return null
        const level = await findLevel(meta.id)
        return passed(await level.run(transfer, true, signal))
          ? words('Your setup held again.', 'Tumhara setup phir tika.')
          : null
      },
    }
  },
}
export default lab
