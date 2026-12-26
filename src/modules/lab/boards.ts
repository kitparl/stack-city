import type { Text } from './model'

/** Every tone is also said in words or a symbol. Colour is never the only sign. */
export type Tone = 'idle' | 'good' | 'bad' | 'warn' | 'info' | 'off'

export type Node = {
  id: string
  /** Percent of the board, measured to the middle of the node. */
  x: number
  y: number
  name: Text
  value?: Text
  tone?: Tone
  /** Storeys, 1 to 4. */
  size?: number
}
export type Edge = {
  from: string
  to: string
  label?: Text
  tone?: Tone
  /** Moving traffic. Leave out for a line that only connects. */
  flow?: boolean
  dashed?: boolean
}
export type Cell = { text: Text; tone?: Tone; id?: string }
export type Lane = { name: Text; cells: Cell[]; note?: Text }
export type Series = { name: Text; points: number[] }
export type Board =
  | { kind: 'graph'; title?: Text; nodes: Node[]; edges: Edge[] }
  | { kind: 'lanes'; title?: Text; rows: Lane[] }
  | {
      kind: 'series'
      title: Text
      /** Two at most, so they stay easy to tell apart. */
      lines: Series[]
      limit?: { name: Text; value: number }
      at: number
    }
  | { kind: 'table'; title?: Text; columns: Text[]; rows: { cells: Text[]; tone?: Tone }[] }

export const node = (
  id: string,
  x: number,
  y: number,
  name: Text,
  rest: Omit<Node, 'id' | 'x' | 'y' | 'name'> = {},
): Node => ({ id, x, y, name, ...rest })
export const edge = (from: string, to: string, rest: Omit<Edge, 'from' | 'to'> = {}): Edge => ({
  from,
  to,
  ...rest,
})
export const cell = (text: Text | number, tone: Tone = 'idle', id?: string): Cell => ({
  text: typeof text === 'number' ? String(text) : text,
  tone,
  ...(id && { id }),
})
export const graph = (nodes: Node[], edges: Edge[], title?: Text): Board => ({
  kind: 'graph',
  nodes,
  edges,
  ...(title && { title }),
})
export const lanes = (rows: Lane[], title?: Text): Board => ({
  kind: 'lanes',
  rows,
  ...(title && { title }),
})
export const table = (
  columns: Text[],
  rows: { cells: (Text | number | null)[]; tone?: Tone }[],
  title?: Text,
): Board => ({
  kind: 'table',
  columns,
  rows: rows.map((row) => ({
    ...row,
    cells: row.cells.map((c) => (c === null ? 'NULL' : typeof c === 'number' ? String(c) : c)),
  })),
  ...(title && { title }),
})
/** One frame per tick over the same finished curves. */
export const chart = (
  title: Text,
  at: number,
  lines: Series[],
  limit?: { name: Text; value: number },
): Board => ({ kind: 'series', title, at, lines, ...(limit && { limit }) })
