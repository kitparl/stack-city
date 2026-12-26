import { z } from 'zod'

const id = z.int().positive()
const seat = z.string().min(1).max(12)
export const datasetSchema = z
  .strictObject({
    tickets: z
      .array(z.tuple([id, seat, z.enum(['confirmed', 'cancelled', 'pending'])]))
      .min(1)
      .max(64),
    notices: z.array(z.tuple([id.nullable(), z.enum(['failed', 'sent']).nullable()])).max(128),
  })
  .refine((d) => new Set(d.tickets.map((t) => t[0])).size === d.tickets.length)
export type Dataset = z.infer<typeof datasetSchema>

const name = z.string().regex(/^[a-z][a-z_]{0,29}$/)
/** Any set of small tables. Names are checked because they become part of the schema SQL. */
export const sourceSchema = z.strictObject({
  tables: z
    .array(
      z
        .strictObject({
          name,
          columns: z
            .array(
              z.strictObject({
                name,
                type: z.enum(['INTEGER PRIMARY KEY', 'INTEGER', 'TEXT']),
              }),
            )
            .min(1)
            .max(8),
          rows: z.array(z.array(z.union([z.int(), z.string().max(60), z.null()]))).max(128),
        })
        .refine((t) => t.rows.every((row) => row.length === t.columns.length)),
    )
    .min(1)
    .max(4),
})
export type Source = z.infer<typeof sourceSchema>
export const toSource = (d: Dataset): Source => ({
  tables: [
    {
      name: 'tickets',
      columns: [
        { name: 'id', type: 'INTEGER PRIMARY KEY' },
        { name: 'seat', type: 'TEXT' },
        { name: 'status', type: 'TEXT' },
      ],
      rows: d.tickets,
    },
    {
      name: 'notifications',
      columns: [
        { name: 'id', type: 'INTEGER PRIMARY KEY' },
        { name: 'ticket_id', type: 'INTEGER' },
        { name: 'result', type: 'TEXT' },
      ],
      rows: d.notices.map(([ticket, result], i) => [i + 1, ticket, result]),
    },
  ],
})
export const exerciseSchema = z.strictObject({
  cases: z.array(datasetSchema).min(1).max(6),
  transfer: datasetSchema,
})
export type Exercise = z.infer<typeof exerciseSchema>
export const missing: Exercise = {
  cases: [
    {
      tickets: [
        [101, 'A01', 'confirmed'],
        [102, 'A02', 'cancelled'],
        [103, 'B12', 'confirmed'],
        [104, 'B13', 'confirmed'],
        [105, 'C01', 'pending'],
        [106, 'C02', 'confirmed'],
      ],
      notices: [
        [101, 'sent'],
        [103, 'failed'],
        [104, 'failed'],
        [104, 'sent'],
        [103, 'failed'],
      ],
    },
    {
      tickets: [
        [211, 'D01', 'confirmed'],
        [204, 'D02', 'confirmed'],
        [207, 'D03', 'cancelled'],
        [201, 'D04', 'pending'],
      ],
      notices: [
        [211, 'sent'],
        [211, 'sent'],
        [204, null],
        [207, 'failed'],
      ],
    },
    {
      tickets: [
        [313, 'E01', 'confirmed'],
        [311, 'E02', 'confirmed'],
        [312, 'E03', 'confirmed'],
        [310, 'E04', 'pending'],
      ],
      notices: [
        [312, 'failed'],
        [312, 'sent'],
        [313, 'failed'],
        [313, 'failed'],
        [null, 'sent'],
      ],
    },
    {
      tickets: [
        [410, 'F01', 'confirmed'],
        [411, 'F02', 'cancelled'],
        [412, 'F03', 'pending'],
      ],
      notices: [
        [410, 'sent'],
        [411, 'failed'],
      ],
    },
  ],
  transfer: {
    tickets: [
      [508, 'G08', 'confirmed'],
      [502, 'G02', 'confirmed'],
      [504, 'G04', 'pending'],
      [503, 'G03', 'confirmed'],
      [501, 'G01', 'cancelled'],
      [505, 'G05', 'confirmed'],
    ],
    notices: [
      [508, 'failed'],
      [503, 'failed'],
      [503, 'sent'],
      [502, null],
      [508, 'failed'],
      [null, 'sent'],
    ],
  },
}

export function expected(d: Dataset) {
  const sent = new Set(d.notices.filter((n) => n[1] === 'sent').map((n) => n[0]))
  return d.tickets
    .filter((t) => t[2] === 'confirmed' && !sent.has(t[0]))
    .sort((a, b) => a[0] - b[0])
    .map(([n, s]) => [n, s] as const)
}
export const requestSchema = z.strictObject({
  sql: z.string().max(8192),
  sets: z
    .array(z.union([datasetSchema, sourceSchema]))
    .min(1)
    .max(7),
})
export const issueCodes = [
  'syntax',
  'restricted',
  'limit',
  'single',
  'cancelled',
  'timeout',
  'unavailable',
] as const
export type Issue = { code: (typeof issueCodes)[number]; detail?: string; line?: number }
export type Table = { columns: string[]; rows: (number | string | null)[][] }
export type Answer = { ok: true; tables: Table[]; version: string } | { ok: false; error: Issue }
export function difference(data: Dataset, table: Table) {
  const want = expected(data)
  if (table.columns.length !== 2 || table.columns[0] !== 'id' || table.columns[1] !== 'seat')
    return { kind: 'headers' as const, index: 0 }
  for (let i = 0; i < Math.max(want.length, table.rows.length); i++) {
    const row = table.rows[i],
      pair = want[i]
    if (row && pair && row[0] === pair[0] && row[1] === pair[1]) continue
    const repeated = row && table.rows.slice(0, i).some((r) => r[0] === row[0] && r[1] === row[1])
    const belongs = row && want.some((r) => r[0] === row[0] && r[1] === row[1])
    const present = pair && table.rows.some((r) => r[0] === pair[0] && r[1] === pair[1])
    const kind = repeated
      ? 'duplicate'
      : !row
        ? 'missing'
        : !belongs
          ? 'extra'
          : !present
            ? 'missing'
            : 'order'
    return { kind, index: i } as const
  }
  return null
}
