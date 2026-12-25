import { lazy, createElement } from 'react'
import { type Adapter, words } from '../../campaign/registry'
import { exerciseSchema } from './data'
import { checkSql, sqlRecord } from './record'
const Editor = lazy(() => import('./Editor'))
export const sqlAdapter: Adapter = {
  engine: 'sqlite',
  units: ['rows'],
  build(meta, content) {
    const exercise = exerciseSchema.parse(content)
    if (meta.version !== 1) throw Error('unsupported exercise')
    return {
      panel: (props) => createElement(Editor, { ...props, exercise }),
      parse: (data) => sqlRecord.parse(data),
      evidence: (data) => {
        const r = sqlRecord.parse(data)
        return meta.skills.map((s) => ({
          skill: s.id,
          level: r.transfer
            ? 'transfer'
            : r.independent
              ? 'independent'
              : r.solved
                ? 'guided'
                : r.attempts
                  ? 'introduced'
                  : 'unseen',
          value: r.last?.rows ?? 0,
        }))
      },
      async recheck(data, signal) {
        const count = await checkSql(sqlRecord.parse(data), exercise, signal)
        return count == null
          ? null
          : words(
              `${count} missing passes on the new list. Every dataset matched.`,
              `Nayi list mein ${count} passes missing. Har dataset sahi mila.`,
            )
      },
    }
  },
}
