// Small 2:1 isometric helpers for the SVG district.
export type Point = readonly [number, number]

const path = (points: Point[]) => `M${points.map(([x, y]) => `${x} ${y}`).join('L')}Z`

/** Faces of a box standing on the ground at (cx, cy). */
export function box(cx: number, cy: number, width: number, depth: number, height: number) {
  const at = (x: number, y: number, z: number): Point => [cx + x - y, cy + (x + y) / 2 - z]
  const w = width / 2
  const d = depth / 2
  return {
    top: path([at(-w, -d, height), at(w, -d, height), at(w, d, height), at(-w, d, height)]),
    front: path([at(-w, d, height), at(w, d, height), at(w, d, 0), at(-w, d, 0)]),
    side: path([at(w, -d, height), at(w, d, height), at(w, d, 0), at(w, -d, 0)]),
    at,
  }
}

/** Repeatable pseudo-random numbers so the skyline is identical on every render. */
export function seeded(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}
