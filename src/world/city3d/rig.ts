// Camera state and easing without a renderer. Overview, follow and inspect are goals, not modes.
export type View = { x: number; z: number; y: number; yaw: number; pitch: number; distance: number }

export const FOV = 34
export const OVERVIEW: View = { x: 0.2, y: 0, z: -3.4, yaw: 0, pitch: 0.5, distance: 48 }
const LIMITS = { x: 30, north: -36, south: 18, near: 13, far: 88, low: 0.26, high: 1.15 }

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export class Rig {
  view: View = { ...OVERVIEW }
  goal: View = { ...OVERVIEW }
  private rate = 9

  /** Direct input answers quickly. */
  private nudge(change: Partial<View>) {
    this.rate = 14
    this.set(change)
  }

  private set(change: Partial<View>) {
    const next = { ...this.goal, ...change }
    this.goal = {
      x: clamp(next.x, -LIMITS.x, LIMITS.x),
      y: clamp(next.y, 0, 8),
      z: clamp(next.z, LIMITS.north, LIMITS.south),
      yaw: next.yaw,
      pitch: clamp(next.pitch, LIMITS.low, LIMITS.high),
      distance: clamp(next.distance, LIMITS.near, LIMITS.far),
    }
  }

  /** Glide somewhere. Slower than direct input so the player keeps their bearings. */
  moveTo(change: Partial<View>, rate = 3.4) {
    this.rate = rate
    this.set(change)
  }

  overview(rate?: number) {
    // Return along the shorter side after several turns.
    const turn = Math.PI * 2
    this.moveTo({ ...OVERVIEW, yaw: Math.round(this.goal.yaw / turn) * turn }, rate)
  }

  /** Screen-space drag in pixels. The ground follows the pointer. */
  pan(dx: number, dy: number, height: number) {
    const scale = (2 * this.goal.distance * Math.tan((FOV * Math.PI) / 360)) / Math.max(1, height)
    const right = -dx * scale
    const forward = (dy * scale) / Math.max(0.35, Math.sin(this.goal.pitch))
    const cos = Math.cos(this.goal.yaw)
    const sin = Math.sin(this.goal.yaw)
    this.nudge({
      x: this.goal.x + right * cos - forward * sin,
      z: this.goal.z - right * sin - forward * cos,
      y: 0,
    })
  }

  turn(yaw: number, pitch = 0) {
    this.nudge({ yaw: this.goal.yaw + yaw, pitch: this.goal.pitch + pitch })
  }

  zoom(factor: number) {
    this.nudge({ distance: this.goal.distance * factor })
  }

  jump() {
    this.view = { ...this.goal }
  }

  /** Returns true while the camera is still moving. */
  update(dt: number): boolean {
    const blend = 1 - Math.exp(-this.rate * dt)
    let moving = false
    for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'distance'] as const) {
      const gap = this.goal[key] - this.view[key]
      if (Math.abs(gap) < 0.0005) this.view[key] = this.goal[key]
      else {
        this.view[key] += gap * blend
        moving = true
      }
    }
    return moving
  }
}
