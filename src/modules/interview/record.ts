import { z } from 'zod'

const answer = z.string().max(12)
export const roundSchema = z.strictObject({
  asks: z.array(z.string().max(20)).max(3),
  asked: z.boolean(),
  numbers: z.array(answer).max(4),
  design: z.string().max(5000),
  fault: z.string().max(3000),
  shown: z.boolean(),
  review: z.array(z.int().min(0).max(20)).max(20),
})
export const interviewRecord = z.strictObject({
  version: z.literal(1),
  open: z.string().max(20),
  rounds: z.record(z.string().max(20), roundSchema),
})
export type Round = z.infer<typeof roundSchema>
export type InterviewRecord = z.infer<typeof interviewRecord>
export const freshRound: Round = {
  asks: [],
  asked: false,
  numbers: [],
  design: '',
  fault: '',
  shown: false,
  review: [],
}
export const freshInterview: InterviewRecord = { version: 1, open: 'tickets', rounds: {} }
/** Enough words to be an attempt. It says nothing about how good they are. */
export const attempted = (r: Round) => r.design.trim().length >= 80 && r.fault.trim().length >= 40

/** Accepts 1200, 1,200 and 1.2k. Null when it is not a number. */
export function readNumber(text: string): number | null {
  const m = /^\s*(\d[\d,]*(?:\.\d+)?)\s*(k|m|b)?\s*$/i.exec(text)
  if (!m?.[1]) return null
  const unit = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] ?? '').toLowerCase()] ?? 1
  return Number(m[1].replaceAll(',', '')) * unit
}
/** Interview estimates are about the size, not the digits. Within a third either way counts. */
export const closeTo = (value: number | null, target: number) =>
  value !== null && value >= target / 1.34 && value <= target * 1.34
