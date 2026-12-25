// Turns a recorded run into moving requests. One packet is one request ID. This module never
// decides an outcome: which requests move, wait, finish or go stale all come from the trace.
import type { RunResult } from '../../core/tr01/contract'
import { along, curves, door, QUEUE, queueSpot, type Vec } from './layout'

export type Phase = 'entry' | 'cache' | 'database' | 'waiting' | 'serving'
export type Spot = Vec & { phase: Phase }

/** Seconds of screen time. A stepped tick is slow enough to watch, playback streams. */
export type Pace = { spread: number; leg: number }
export const paceFor = (playing: boolean, speed: number): Pace =>
  playing ? { spread: 0.1 / speed, leg: 0.5 / Math.sqrt(speed) } : { spread: 0.7, leg: 1 }

const SERVE = 0.24
const NEVER = Number.POSITIVE_INFINITY
/** Playback moves one tick at a time. Anything larger is a seek and must not animate. */
const JUMP = 1

export class Flow {
  readonly size: number
  shown = 0
  private readonly launch: Float64Array
  private readonly finish: Float64Array
  private readonly leg: Float32Array
  private readonly line: Int32Array
  private readonly arrived: Int32Array
  private readonly done: Int32Array
  private readonly stale: Uint8Array
  /** Database order from the enqueue events. */
  private readonly order: number[] = []
  private readonly doneIn: number[][] = []
  private readonly arriveIn: number[][] = []
  private head = 0
  private easedHead = 0

  constructor(readonly run: RunResult) {
    const ids = run.trace.reduce((max, event) => Math.max(max, event.requestId), 0)
    this.size = ids
    this.launch = new Float64Array(ids + 1).fill(NEVER)
    this.finish = new Float64Array(ids + 1).fill(NEVER)
    this.leg = new Float32Array(ids + 1).fill(1)
    this.line = new Int32Array(ids + 1).fill(-1)
    this.arrived = new Int32Array(ids + 1)
    this.done = new Int32Array(ids + 1)
    this.stale = new Uint8Array(ids + 1)
    for (const event of run.trace) {
      const id = event.requestId
      if (event.type === 'admit' && event.node === 'gateway') {
        this.arrived[id] = event.tick
        this.arriveIn[event.tick] = [...(this.arriveIn[event.tick] ?? []), id]
      } else if (event.type === 'enqueue') {
        this.line[id] = this.order.length
        this.order.push(id)
      } else if (event.type === 'complete') {
        this.done[id] = event.tick
        this.stale[id] = event.freshness === 'stale' ? 1 : 0
        this.doneIn[event.tick] = [...(this.doneIn[event.tick] ?? []), id]
      }
    }
  }

  /** Bring the picture to a recorded tick. Without a pace, everything settles at once. */
  show(tick: number, now: number, pace: Pace | null) {
    if (tick === this.shown) return
    if (!pace || tick < this.shown || tick - this.shown > JUMP) this.settle(tick)
    else this.play(tick, now, pace)
    this.shown = tick
  }

  private settle(tick: number) {
    this.head = 0
    for (let id = 1; id <= this.size; id++) {
      const arrived = this.arrivedBy(id, tick)
      this.launch[id] = arrived ? -NEVER : NEVER
      const done = arrived && this.doneBy(id, tick)
      this.finish[id] = done ? -NEVER : NEVER
      if (done && (this.line[id] ?? -1) >= 0) this.head++
    }
    this.easedHead = this.head
  }

  private play(tick: number, now: number, pace: Pace) {
    const arrivals = this.arriveIn[tick] ?? []
    arrivals.forEach((id, i) => {
      this.launch[id] = now + (i / arrivals.length) * pace.spread
      this.leg[id] = pace.leg
    })
    const finished = this.doneIn[tick] ?? []
    let floor = now
    finished.forEach((id, i) => {
      const due = now + (i / finished.length) * pace.spread
      const time = Math.max(this.landing(id), due)
      if ((this.line[id] ?? -1) < 0) this.finish[id] = time
      else {
        // First come, first served also on screen, even when an older packet is still flying.
        floor = Math.max(floor, time, this.previousFinish(id))
        this.finish[id] = floor
      }
    })
  }

  private previousFinish(id: number) {
    const before = this.order[(this.line[id] ?? 0) - 1]
    return before === undefined ? -NEVER : (this.finish[before] ?? -NEVER)
  }

  private landing = (id: number) => (this.launch[id] ?? NEVER) + 2 * (this.leg[id] ?? 1)
  private arrivedBy = (id: number, tick: number) => {
    const arrived = this.arrived[id] ?? 0
    return arrived > 0 && arrived <= tick
  }
  private doneBy = (id: number, tick: number) => {
    const done = this.done[id] ?? 0
    return done > 0 && done <= tick
  }

  /** Advance the shuffle of the line towards the door. */
  update(now: number, dt: number) {
    while (this.head < this.order.length) {
      const next = this.order[this.head]
      if (next === undefined || (this.finish[next] ?? NEVER) > now) break
      this.head++
    }
    const gap = this.head - this.easedHead
    this.easedHead =
      Math.abs(gap) < 0.01 ? this.head : this.easedHead + gap * (1 - Math.exp(-14 * dt))
  }

  /** Nothing is between two places, so the picture equals the recorded frame. */
  settled(now: number): boolean {
    if (this.easedHead !== this.head) return false
    for (let id = 1; id <= this.size; id++) {
      const launch = this.launch[id] ?? NEVER
      if (launch === NEVER) continue
      const finish = this.finish[id] ?? NEVER
      if (this.landing(id) > now || (finish !== NEVER && finish + SERVE > now)) return false
    }
    return true
  }

  /** 0 not answered on screen yet, 1 answered correctly, 2 answered from an old copy. */
  answer(id: number, now: number): 0 | 1 | 2 {
    const finish = this.finish[id] ?? NEVER
    const extra = (this.line[id] ?? -1) < 0 ? 0 : SERVE
    if (finish === NEVER || finish + extra > now) return 0
    return this.stale[id] ? 2 : 1
  }

  willBeStale = (id: number) => this.stale[id] === 1

  /** Ticks this request has spent waiting at the shown tick. */
  waited = (id: number) => Math.max(0, this.shown - (this.arrived[id] ?? this.shown))

  /** Where a request is drawn, or false once it is answered or before it arrives. */
  place(id: number, now: number, out: Spot): boolean {
    const launch = this.launch[id] ?? NEVER
    if (launch > now) return false
    const leg = this.leg[id] ?? 1
    const line = this.line[id] ?? -1
    const age = now - launch
    if (age < leg) {
      out.phase = 'entry'
      along(curves.entry, age / leg, out)
      return true
    }
    const finish = this.finish[id] ?? NEVER
    if (line < 0) {
      const t = (age - leg) / leg
      if (t >= 1) return false
      out.phase = 'cache'
      along(curves.cache, t, out)
      return true
    }
    const rank = line - this.easedHead
    queueSpot(rank, line % QUEUE.lanes, out)
    if (age < 2 * leg) {
      out.phase = 'database'
      const t = (age - leg) / leg
      const start = curves.database[0]
      out.x = start.x + (out.x - start.x) * t
      out.z = start.z + (out.z - start.z) * t
      out.y = start.y + (out.y - start.y) * t + Math.sin(Math.PI * t) * 1.5
      return true
    }
    if (finish <= now) {
      const t = (now - finish) / SERVE
      if (t >= 1) return false
      out.phase = 'serving'
      out.x += (door.x - out.x) * t
      out.y += (door.y - out.y) * t + Math.sin(Math.PI * t) * 0.5
      out.z += (door.z - out.z) * t
      return true
    }
    out.phase = 'waiting'
    return true
  }
}
