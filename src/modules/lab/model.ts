import { z } from 'zod'
import type { Locale, Localized } from '../../platform/locale'
import type { Board } from './boards'

/** Names that read the same in both languages stay plain strings. */
export type Text = string | Localized<string>
export const w = (en: string, hi: string): Localized<string> => ({ en, 'hi-Latn': hi })
export const say = (text: Text, locale: Locale) => (typeof text === 'string' ? text : text[locale])

/** `base` is the first job. `twist` is the same job after something changed. */
export type Stage = 'base' | 'twist'
export type Item = { id: string; name: Text; about?: Text; twist?: boolean }

type Shared = { label: Text; help?: Text; only?: Stage }
export type Control = Shared &
  (
    | { kind: 'choice'; options: Item[]; start: string }
    | { kind: 'number'; min: number; max: number; step: number; start: number; unit?: Text }
    | { kind: 'toggle'; start: boolean }
    | { kind: 'order'; items: Item[] }
    | { kind: 'pick'; items: Item[]; max: number }
    | { kind: 'assign'; items: Item[]; bins: Item[]; start: string }
    | { kind: 'sql'; start: Record<Stage, string> }
  )
/** A control that remembers which value it produces, so a level reads its settings with types. */
type Typed<T> = Control & { readonly gives?: T }
type Controls = Record<string, Typed<unknown>>
type Values<C extends Controls> = { [K in keyof C]: C[K] extends Typed<infer T> ? T : never }

/** Settings with gaps, down to single cards. The start value fills the rest. */
type Loose<V> = {
  [K in keyof V]?: V[K] extends Record<string, string> ? Partial<V[K]> : V[K]
}

type Extra = Pick<Shared, 'help' | 'only'>
type Row<T extends string> = readonly [id: T, name: Text, about?: Text | undefined, only?: 'twist']
const items = (rows: readonly Row<string>[]): Item[] =>
  rows.map(([id, name, about, only]) => ({
    id,
    name,
    ...(about && { about }),
    ...(only && { twist: true }),
  }))

export const choice = <const T extends string>(
  label: Text,
  start: NoInfer<T>,
  rows: readonly Row<T>[],
  extra: Extra = {},
): Typed<T> => ({ kind: 'choice', label, start, options: items(rows), ...extra })
export const number = (
  label: Text,
  [min, max, step]: readonly [number, number, number],
  start: number,
  extra: Extra & { unit?: Text } = {},
): Typed<number> => ({ kind: 'number', label, min, max, step, start, ...extra })
export const toggle = (label: Text, extra: Extra = {}): Typed<boolean> => ({
  kind: 'toggle',
  label,
  start: false,
  ...extra,
})
export const order = <const T extends string>(
  label: Text,
  rows: readonly Row<T>[],
  extra: Extra = {},
): Typed<T[]> => ({ kind: 'order', label, items: items(rows), ...extra })
export const pick = <const T extends string>(
  label: Text,
  rows: readonly Row<T>[],
  max = rows.length,
  extra: Extra = {},
): Typed<T[]> => ({ kind: 'pick', label, items: items(rows), max, ...extra })
export const assign = <const T extends string, const B extends string>(
  label: Text,
  rows: readonly Row<T>[],
  bins: readonly Row<B>[],
  start: NoInfer<B>,
  extra: Extra = {},
): Typed<Record<T, B>> => ({
  kind: 'assign',
  label,
  items: items(rows),
  bins: items(bins),
  start,
  ...extra,
})
export const sql = (label: Text, start: string): Typed<string> => ({
  kind: 'sql',
  label,
  start: { base: start, twist: '' },
})

export type Frame = { say: Text; boards: Board[] }
export type Check = {
  label: Text
  ok: boolean
  /** What the run measured. */
  got?: Text
  /** The first frame that shows the problem. */
  at?: number
}
export type Outcome = { frames: Frame[]; checks: Check[] }
export type Settings = Record<string, unknown>
type Question = { ask: Text; right: number; options: readonly (readonly [Text, Text])[] }

type Spec<C extends Controls> = {
  id: string
  story: Text
  goal: Text
  /** What is different the second time. Absent on single-stage levels. */
  twist?: Text
  /** The twist asks something new, so the first goal no longer applies. */
  replaces?: boolean
  controls: C
  run: (settings: Values<C>, twist: boolean, signal?: AbortSignal) => Outcome | Promise<Outcome>
  /** Shown before the first run when running is slow. Others show their opening frame. */
  preview?: (twist: boolean) => Board[]
  /** One working setup per stage. Tests replay both, and a stuck learner can ask for the first. */
  solution: readonly [Loose<Values<C>>, Loose<Values<C>>?]
  hints: readonly Text[]
  /** Hints for the changed case. The first list is used again without them. */
  twistHints?: readonly Text[]
  why?: Question
  lesson: Text
  /** Nothing to pass. The learner only explores. */
  free?: boolean
}
export type Level = Omit<Spec<Controls>, 'run' | 'solution'> & {
  run: (settings: Settings, twist: boolean, signal?: AbortSignal) => Outcome | Promise<Outcome>
  solution: readonly [Settings, Settings?]
}

export function level<C extends Controls>(spec: Spec<C>): Level {
  return {
    ...spec,
    run: (settings, twist, signal) =>
      spec.run(settle(spec.controls, settings, twist) as Values<C>, twist, signal),
  }
}

export const visible = (control: Control, twist: boolean) =>
  !control.only || control.only === (twist ? 'twist' : 'base')
export const offered = (list: Item[], twist: boolean) => list.filter((i) => twist || !i.twist)

const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []

function settleOne(control: Control, value: unknown, twist: boolean): unknown {
  switch (control.kind) {
    case 'choice':
      return offered(control.options, twist).some((o) => o.id === value) ? value : control.start
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return control.start
      const steps = Math.round((value - control.min) / control.step)
      const snapped = control.min + steps * control.step
      return Number(Math.min(control.max, Math.max(control.min, snapped)).toFixed(6))
    }
    case 'toggle':
      return value === true
    case 'order': {
      const ids = offered(control.items, twist).map((i) => i.id)
      const kept = [...new Set(strings(value))].filter((id) => ids.includes(id))
      // A step that is new to this stage waits at the end.
      return [...kept, ...ids.filter((id) => !kept.includes(id))]
    }
    case 'pick': {
      const ids = offered(control.items, twist).map((i) => i.id)
      return [...new Set(strings(value))].filter((id) => ids.includes(id)).slice(0, control.max)
    }
    case 'assign': {
      const bins = offered(control.bins, twist).map((b) => b.id)
      const given = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
      return Object.fromEntries(
        offered(control.items, twist).map(({ id }) => {
          const bin = Object.hasOwn(given, id) ? given[id] : undefined
          return [id, typeof bin === 'string' && bins.includes(bin) ? bin : control.start]
        }),
      )
    }
    case 'sql':
      return typeof value === 'string' ? value : control.start[twist ? 'twist' : 'base']
  }
}

/** Saved or imported settings can be old or hand-edited. Anything unusable becomes the start value. */
export function settle(
  controls: Record<string, Control>,
  settings: Settings,
  twist: boolean,
): Settings {
  return Object.fromEntries(
    Object.entries(controls).map(([key, control]) => [
      key,
      settleOne(control, Object.hasOwn(settings, key) ? settings[key] : undefined, twist),
    ]),
  )
}
/** The changed case opens with the learner's own repair, so they see whether it holds. */
export const carry = (level: Pick<Level, 'controls'>, settings: Settings): Settings =>
  Object.fromEntries(
    Object.entries(settings).filter(([key]) => {
      const control = level.controls[key]
      return control && control.kind !== 'sql' && !control.only
    }),
  )
export const passed = (outcome: Outcome) =>
  outcome.checks.length > 0 && outcome.checks.every((c) => c.ok)

const word = z.string().max(40)
const settingsSchema = z.record(
  word,
  z.union([
    z.string().max(4000),
    z.number(),
    z.boolean(),
    z.array(word).max(40),
    z.record(word, word),
  ]),
)
export const labRecord = z.strictObject({
  version: z.literal(1),
  stage: z.enum(['base', 'twist']),
  base: settingsSchema,
  twist: settingsSchema,
  runs: z.int().nonnegative(),
  /** The learner opened the worked setup before solving the first job. */
  helped: z.boolean(),
  solved: settingsSchema.nullable(),
  transfer: settingsSchema.nullable(),
  answer: z.int().min(-1).max(5),
  explained: z.boolean(),
  provedAt: z.iso.datetime().nullable(),
  reviews: z.int().nonnegative(),
  /** A review starts from an empty desk. Passing with old settings does not count as one. */
  reviewing: z.boolean(),
})
export type LabRecord = z.infer<typeof labRecord>
export const freshLab: LabRecord = {
  version: 1,
  stage: 'base',
  base: {},
  twist: {},
  runs: 0,
  helped: false,
  solved: null,
  transfer: null,
  answer: -1,
  explained: false,
  provedAt: null,
  reviews: 0,
  reviewing: false,
}

/** Build it, break it, explain it. One star each. */
export const labStars = (r: LabRecord) =>
  Number(!!r.solved) + Number(!!r.transfer) + Number(r.explained)

const gaps = [1, 3, 7, 14]
/** Reviews are optional and never take a star away. */
export function reviewDue(r: LabRecord, now = Date.now()) {
  if (!r.provedAt) return false
  const days = gaps[r.reviews]
  return days !== undefined && Date.parse(r.provedAt) + days * 86_400_000 <= now
}
