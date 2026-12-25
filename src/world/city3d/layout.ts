// Where things stand in the 3D district. Plain numbers, so tests and meshes share one map.
// x runs east, z runs towards the default camera, y is up. The plaza sits around the origin.
import type { Upgrade } from '../../core/tr01/contract'
import type { NodeId } from '../scene-model'

export type Vec = { x: number; y: number; z: number }
export type Curve = readonly [Vec, Vec, Vec, Vec]

const at = (x: number, y: number, z: number): Vec => ({ x, y, z })

export const nodeAt: Record<NodeId, Vec> = {
  gateway: at(-12.5, 0, 0.6),
  api: at(-3.2, 0, -1),
  cache: at(3.1, 0, -5),
  database: at(11.2, 0, -0.8),
}

/** Label height above each component. */
export const labelAt: Record<NodeId, Vec> = {
  gateway: at(-12.5, 5.4, 0.2),
  api: at(-3.2, 6, -1),
  cache: at(3.1, 3.4, -5),
  database: at(11.2, 6.6, -0.8),
}

/** One building plot per tool. All three look alike so the city never hints at the answer. */
export const padAt: Record<Upgrade, Vec> = {
  api: at(-5.2, 0, 5.2),
  cache: at(3.1, 0, -5),
  database: at(11.8, 0, 5.6),
}
export const PAD = 3.4

const H = 0.45
export const curves = {
  entry: [at(-9.2, H, 0.6), at(-7.8, H, 0.6), at(-7, H, -0.8), at(-5.2, H, -0.8)],
  cache: [at(-1.3, H, -1.6), at(0.2, H, -1.8), at(0.4, H, -4.6), at(1.5, H, -4.8)],
  database: [at(-1.3, H, -0.6), at(2.5, H, 1.2), at(5, H, -1.6), at(8.7, H, -0.4)],
} satisfies Record<string, Curve>
export type Edge = keyof typeof curves

export function along([a, b, c, d]: Curve, t: number, out: Vec): Vec {
  const u = 1 - t
  const w0 = u * u * u
  const w1 = 3 * u * u * t
  const w2 = 3 * u * t * t
  const w3 = t * t * t
  out.x = a.x * w0 + b.x * w1 + c.x * w2 + d.x * w3
  out.y = a.y * w0 + b.y * w1 + c.y * w2 + d.y * w3
  out.z = a.z * w0 + b.z * w1 + c.z * w2 + d.z * w3
  return out
}

/** The waiting line folds across the plaza, five abreast, with the oldest request at the door. */
export const QUEUE = { lanes: 5, rows: 24, gap: 0.38, pitch: 2.25, x: 7.9, z: 2.3, y: 0.32 }
export const door: Vec = at(9, 0.7, 0.7)

/** A request keeps its lane while its rank falls. Rows between two folds walk to the next one. */
export function queueSpot(rank: number, lane: number, out: Vec): Vec {
  const q = QUEUE
  const row = Math.max(0, rank) / q.lanes
  const fold = Math.floor(row / q.rows)
  const inside = row - fold * q.rows
  const last = q.rows - 1
  const forward = Math.min(inside, last)
  const turn = Math.max(0, inside - last)
  // Swing outwards on the turn so nobody walks through the end of a row.
  const swing = Math.sin(turn * Math.PI) * 0.65 * (fold % 2 ? 1 : -1)
  out.x = q.x - (fold % 2 ? last - forward : forward) * q.gap + swing
  out.z = q.z + (fold + turn) * q.pitch + (lane - 2) * q.gap
  out.y = q.y
  return out
}

/** Smooth shoreline, north to south. Land lies west of it. */
export const coast: readonly (readonly [number, number])[] = [
  [58, -120],
  [44, -84],
  [36, -58],
  [30, -42],
  [23.5, -30],
  [21, -18],
  [22.5, -6],
  [23.5, 5],
  [20.5, 16],
  [12, 24.5],
  [0, 30],
  [-16, 33.5],
  [-40, 36],
  [-80, 40],
]

export const rail: readonly (readonly [number, number])[] = [
  [-110, 14],
  [-70, 0],
  [-42, -8.5],
  [-24, -15],
  [-18, -26],
  [-20, -42],
  [-34, -70],
  [-50, -120],
]

export const stadium = { x: 2, z: -27, rx: 13.5, rz: 9.5 }

/** Seat for a request ID. The bowl fills clockwise from the far end, ten rows deep. */
export const SEATS = { rows: 10, columns: 120 }
export function seatSpot(id: number, out: Vec & { angle: number }) {
  const column = Math.floor((id - 1) / SEATS.rows)
  const row = (id - 1) % SEATS.rows
  const angle = -Math.PI / 2 + ((column + 0.5) / SEATS.columns) * Math.PI * 2
  const upper = row >= 5 ? 1 : 0
  const spread = 0.66 + row * 0.026 + upper * 0.03
  out.x = stadium.x + Math.cos(angle) * stadium.rx * spread
  out.z = stadium.z + Math.sin(angle) * stadium.rz * spread
  out.y = 0.75 + row * 0.27 + upper * 0.62
  out.angle = angle
  return out
}

/** Fans outside the shut gate. One stands for up to twelve waiting requests. */
export const FANS_PER = 12
export function fanSpot(index: number, out: Vec): Vec {
  const column = index % 5
  const row = Math.floor(index / 5)
  const jitter = Math.sin(index * 12.9898) * 0.16
  out.x = -14.6 + column * 0.82 + jitter
  out.y = 0
  out.z = 4 + row * 0.8 + jitter * 1.4
  return out
}
