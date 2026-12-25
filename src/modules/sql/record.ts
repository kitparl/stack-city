import { z } from 'zod'
import { difference, type Exercise, type Table } from './data'
import { submit } from './client'

const draft = z.string().max(8192)
export const sqlRecord = z.strictObject({
  version: z.literal(1),
  draft,
  challenge: draft,
  mode: z.enum(['mission', 'transfer']),
  last: z
    .strictObject({
      version: z.string().max(60),
      matched: z.int().min(0).max(7),
      rows: z.int().min(0).max(256),
      challenge: z.boolean(),
    })
    .optional(),
  attempts: z.int().nonnegative(),
  guided: z.boolean(),
  solved: draft.nullable(),
  independent: draft.nullable(),
  transfer: draft.nullable(),
  pin: z
    .strictObject({
      ticket: z.int().positive(),
      dataset: z.int().min(0).max(6),
      challenge: z.boolean(),
    })
    .optional(),
  note: z.string().max(1000),
})
export type SqlRecord = z.infer<typeof sqlRecord>
export const freshSQL: SqlRecord = {
  version: 1,
  draft: "SELECT id, seat\nFROM tickets\nWHERE status = 'confirmed'\nORDER BY id;",
  challenge: '',
  mode: 'mission',
  attempts: 0,
  guided: false,
  solved: null,
  independent: null,
  transfer: null,
  note: '',
}
export const grade = (sets: Exercise['cases'], tables: Table[]) =>
  tables.length === sets.length &&
  sets.every((d, i) => {
    const t = tables[i]
    return t && difference(d, t) === null
  })
export async function checkSql(record: SqlRecord, exercise: Exercise, signal: AbortSignal) {
  if (!record.transfer || !record.solved) return null
  const sets = [...exercise.cases, exercise.transfer]
  if (record.solved !== record.transfer) {
    const base = await submit(record.solved, exercise.cases, signal)
    if (!base.ok || !grade(exercise.cases, base.tables)) return null
  }
  const r = await submit(record.transfer, sets, signal)
  return r.ok && grade(sets, r.tables) ? r.tables.at(-1)?.rows.length : null
}
