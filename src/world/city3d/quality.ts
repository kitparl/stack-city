// Quality tiers and the governor that lowers detail when frames arrive late.
export type Tier = 'low' | 'medium' | 'high'
export type QualityChoice = 'auto' | Tier

export type Settings = {
  pixelRatio: number
  shadow: number
  lamps: boolean
  /** Share of distant scenery that is drawn. */
  scenery: number
  clouds: boolean
}

export const TIERS: Record<Tier, Settings> = {
  low: { pixelRatio: 1, shadow: 0, lamps: false, scenery: 0.45, clouds: false },
  medium: { pixelRatio: 1.5, shadow: 1024, lamps: true, scenery: 0.8, clouds: true },
  high: { pixelRatio: 2, shadow: 2048, lamps: true, scenery: 1, clouds: true },
}

const ORDER: Tier[] = ['high', 'medium', 'low']

/** A careful first guess. The governor corrects it from real frames. */
export function firstTier(device: { cores?: number; memory?: number; touch: boolean }): Tier {
  if ((device.cores ?? 8) <= 2 || (device.memory ?? 8) <= 2) return 'low'
  if (device.touch || (device.cores ?? 8) <= 4 || (device.memory ?? 8) <= 4) return 'medium'
  return 'high'
}

const WINDOW = 45
/** Very slow devices decide after two seconds instead of waiting for a full window. */
const WINDOW_MS = 2000
/** Slower than about 42 frames a second is worth trading detail for. */
const SLOW_MS = 24
const STRUGGLE_MS = 80
/** Battery savers hold the display at 30 pictures a second whatever is drawn. */
const CAPPED_MS = 36

export class Governor {
  private frames: number[] = []
  private spent = 0
  private told = false
  private late = 0
  private began: { tier: Tier; median: number } | null = null
  private capped = false
  constructor(public tier: Tier) {}

  /** Feed one frame interval. Returns a new tier, 'struggling' on the last one, or null. */
  sample(ms: number): Tier | 'struggling' | null {
    // Long gaps are tab switches or loading, not rendering speed.
    if (ms > 1000) return null
    this.frames.push(ms)
    this.spent += ms
    if (this.frames.length < WINDOW && (this.spent < WINDOW_MS || this.frames.length < 5))
      return null
    const sorted = this.frames.sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)] ?? 0
    this.frames = []
    this.spent = 0
    // Less detail bought no speed, so the display sets the pace. Give the detail back.
    if (
      this.tier === 'low' &&
      this.began &&
      median < CAPPED_MS &&
      median > this.began.median * 0.9
    ) {
      this.tier = this.began.tier
      this.began = null
      this.capped = true
      this.late = 0
      return this.tier
    }
    this.late = median > (this.capped ? CAPPED_MS : SLOW_MS) ? this.late + 1 : 0
    // Two slow windows in a row, so one hiccup never costs detail.
    if (this.late < 2) return null
    this.late = 0
    const next = ORDER[ORDER.indexOf(this.tier) + 1]
    if (!next) {
      if (this.told || median <= STRUGGLE_MS) return null
      this.told = true
      return 'struggling'
    }
    this.began ??= { tier: this.tier, median }
    this.tier = next
    return next
  }
}
