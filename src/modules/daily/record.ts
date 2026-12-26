import { z } from 'zod'
import { labRecord } from '../lab/model'

export const dailyRecord = z.strictObject({
  version: z.literal(1),
  days: z.record(z.iso.date(), labRecord).refine((d) => Object.keys(d).length <= 60),
})
export type DailyRecord = z.infer<typeof dailyRecord>
export const freshDaily: DailyRecord = { version: 1, days: {} }
/** Old days make room, so the save file stays small. */
export const keepRecent = (days: DailyRecord['days']): DailyRecord['days'] =>
  Object.fromEntries(
    Object.entries(days)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .slice(0, 40),
  )
