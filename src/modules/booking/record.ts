import { z } from 'zod'
import { basic, policySchema, scheduleSchema } from './model'
export const bookingRecord = z.strictObject({
  version: z.literal(1),
  policy: policySchema,
  plan: scheduleSchema,
  cursor: z.int().min(0).max(20),
  tested: policySchema.nullable(),
  tried: z.array(policySchema).max(6).default([]),
  visited: z.boolean().default(false),
  solved: policySchema.nullable(),
  transfer: policySchema.nullable(),
  challenge: z.boolean(),
  pin: z
    .strictObject({
      plan: scheduleSchema,
      policy: policySchema,
      cursor: z.int().min(1).max(20),
      challenge: z.boolean(),
    })
    .optional(),
  note: z.string().max(1000),
})
export type BookingRecord = z.infer<typeof bookingRecord>
export const freshBooking: BookingRecord = {
  version: 1,
  policy: { claim: 'check', memory: 'none' },
  plan: basic,
  cursor: 0,
  tested: null,
  tried: [],
  visited: false,
  solved: null,
  transfer: null,
  challenge: false,
  note: '',
}
