import { describe, expect, it } from 'vitest'
import {
  carry,
  type Control,
  type Level,
  offered,
  type Outcome,
  passed,
  type Settings,
  settle,
  type Text,
  visible,
} from '../../src/modules/lab/model'

const files = import.meta.glob<Level[]>('../../src/modules/lab/levels/*.ts', {
  eager: true,
  import: 'default',
})
const levels = Object.entries(files)
  .filter(([path]) => !path.endsWith('/sql.ts'))
  .flatMap(([, list]) => list)
const both = (text: Text | undefined) =>
  text === undefined || typeof text === 'string' || (!!text.en.trim() && !!text['hi-Latn'].trim())
const start = (level: Level, twist: boolean) => settle(level.controls, {}, twist)
const run = (level: Level, settings: Settings, twist: boolean) =>
  level.run(settings, twist) as Outcome

/** Repeatable random settings, so a crash can be replayed. */
function dice(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}
function random(control: Control, twist: boolean, roll: () => number): unknown {
  const one = <T>(list: T[]) => list[Math.floor(roll() * list.length)] as T
  switch (control.kind) {
    case 'choice':
      return one(offered(control.options, twist)).id
    case 'number':
      return (
        control.min +
        Math.floor(roll() * ((control.max - control.min) / control.step + 1)) * control.step
      )
    case 'toggle':
      return roll() < 0.5
    case 'order':
    case 'pick': {
      const ids = offered(control.items, twist).map((i) => i.id)
      const mixed = ids.map((id) => [roll(), id] as const).sort((a, b) => a[0] - b[0])
      return mixed
        .map((m) => m[1])
        .slice(0, control.kind === 'pick' ? Math.floor(roll() * (control.max + 1)) : ids.length)
    }
    case 'assign':
      return Object.fromEntries(
        offered(control.items, twist).map((i) => [i.id, one(offered(control.bins, twist)).id]),
      )
    case 'sql':
      return ''
  }
}

describe.each(levels.map((level) => [level.id, level] as const))('%s', (_, level) => {
  it('starts broken, and its worked setups pass', () => {
    if (level.free) return
    expect(passed(run(level, start(level, false), false))).toBe(false)
    const base = run(level, level.solution[0], false)
    expect(base.checks.filter((c) => !c.ok)).toEqual([])
    if (!level.twist) return
    const twist = run(level, level.solution[1] ?? {}, true)
    expect(twist.checks.filter((c) => !c.ok)).toEqual([])
    // The change has to matter, or the second star would be a gift.
    expect(passed(run(level, carry(level, level.solution[0]), true))).toBe(false)
    expect(passed(run(level, start(level, true), true))).toBe(false)
  })

  it('speaks both languages, on every frame and check', () => {
    const question = level.why
    if (!level.free) expect(question?.options[question.right]).toBeDefined()
    for (const text of [level.story, level.goal, level.twist, level.lesson, question?.ask])
      expect(both(text)).toBe(true)
    for (const text of [
      ...level.hints,
      ...(level.twistHints ?? []),
      ...(question?.options.flat() ?? []),
    ])
      expect(both(text)).toBe(true)
    if (!level.free) expect(level.hints.length).toBeGreaterThan(0)
    for (const twist of level.twist ? [false, true] : [false]) {
      const out = run(level, start(level, twist), twist)
      expect(out.frames.length).toBeGreaterThan(0)
      expect(out.frames.length).toBeLessThanOrEqual(64)
      for (const f of out.frames) {
        expect(both(f.say)).toBe(true)
        expect(f.boards.length).toBeGreaterThan(0)
      }
      const labels = out.checks.map((c) => (typeof c.label === 'string' ? c.label : c.label.en))
      expect(new Set(labels).size).toBe(labels.length)
    }
  })

  it('takes any setting without failing, points at real frames and repeats itself', () => {
    const roll = dice(level.id.length * 7919 + level.id.charCodeAt(level.id.length - 1))
    for (let i = 0; i < 60; i++) {
      const twist = !!level.twist && i % 2 === 1
      const settings = Object.fromEntries(
        Object.entries(level.controls)
          .filter(([, c]) => visible(c, twist))
          .map(([key, c]) => [key, random(c, twist, roll)]),
      )
      const out = run(level, settings, twist)
      for (const c of out.checks)
        if (!c.ok && c.at !== undefined)
          expect(out.frames[c.at], JSON.stringify(settings)).toBeDefined()
      for (const f of out.frames)
        for (const b of f.boards) {
          if (b.kind === 'graph') {
            const ids = b.nodes.map((n) => n.id)
            expect(new Set(ids).size).toBe(ids.length)
            for (const e of b.edges) expect(ids).toEqual(expect.arrayContaining([e.from, e.to]))
          }
          if (b.kind === 'series') {
            expect(b.lines.length).toBeLessThanOrEqual(2)
            expect(b.lines.flatMap((l) => l.points).every(Number.isFinite)).toBe(true)
          }
        }
      if (i < 4) expect(run(level, settings, twist)).toEqual(out)
    }
  })
})
