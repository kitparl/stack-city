import { lazy } from 'react'
import { z } from 'zod'
import { type Adapter, words } from '../../../src/campaign/registry'

export const pages = {
  meta: {
    id: 'DB-09',
    subject: 'database',
    version: 1,
    engine: 'pages',
    requires: [],
    unit: 'pageReads',
    unitLabel: words('page reads', 'pages padhe'),
    title: words('Page hunt', 'Page dhoondo'),
    skills: [{ id: 'DB1', title: words('Index lookup', 'Index mein dhoondo') }],
  },
}
const command = z.strictObject({
  kind: z.literal('lookup'),
  key: z.literal(73),
  leaf: z.enum(['P1', 'P2']),
})
export function lookup(input: z.infer<typeof command>) {
  const { key, leaf } = command.parse(input)
  const route = key < 50 ? 'P1' : 'P2'
  const path = ['P0', leaf]
  return { version: 1, command: input, path, pageReads: path.length, found: leaf === route }
}
const old = z.strictObject({ version: z.literal(0), leaf: z.enum(['P1', 'P2']) })
const saved = z.strictObject({
  version: z.literal(1),
  command,
  path: z.array(z.string()),
  pageReads: z.int(),
  found: z.boolean(),
})
export function restore(data: unknown) {
  const legacy = old.safeParse(data)
  if (legacy.success) return lookup({ kind: 'lookup', key: 73, leaf: legacy.data.leaf })
  return lookup(saved.parse(data).command)
}
export const loadList = () => import('./List')
export function pagesAdapter(load = loadList): Adapter {
  return {
    engine: 'pages',
    units: ['pageReads'],
    build(meta) {
      if (meta.version !== 1) throw Error('unknown page version')
      return {
        panel: lazy(load),
        parse: restore,
        evidence(data) {
          const r = restore(data)
          return [
            { skill: 'DB1', level: r.found ? 'independent' : 'introduced', value: r.pageReads },
          ]
        },
        async recheck(data) {
          return restore(data).found ? words('Found 73', '73 mila') : null
        },
      }
    },
  }
}
