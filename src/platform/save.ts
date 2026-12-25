// Local progress. One versioned envelope, one record per learning pack, no network.
import { z } from 'zod'
import { locales } from './locale'

const FORMAT = 'stack-city-save'
const VERSION = 1
const KEY = 'stack-city/save'
/** Generous for text and designs. Runs are recomputed, never stored. */
const MAX_CHARS = 500_000

export const preferencesSchema = z.object({
  locale: z.enum(locales),
  resume: z
    .string()
    .regex(/^[A-Za-z][A-Za-z0-9.-]{0,48}$/)
    .optional(),
  still: z.boolean(),
  view: z.enum(['3d', 'map']),
  quality: z.enum(['auto', 'low', 'medium', 'high']),
})
export type Preferences = z.infer<typeof preferencesSchema>

const saveSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  savedAt: z.iso.datetime(),
  preferences: preferencesSchema,
  // Packs validate their own record. Records of packs this build lacks are kept as they are.
  packs: z.record(z.string().max(80), z.unknown()),
})
export type Save = z.infer<typeof saveSchema>

export type Parsed = { ok: true; save: Save } | { ok: false; reason: 'damaged' | 'newer' }

export function parseSave(text: string): Parsed {
  if (text.length > MAX_CHARS) return { ok: false, reason: 'damaged' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'damaged' }
  }
  const parsed = saveSchema.safeParse(data)
  if (parsed.success) return { ok: true, save: parsed.data }
  const head = z.object({ format: z.literal(FORMAT), version: z.number().gt(VERSION) })
  return { ok: false, reason: head.safeParse(data).success ? 'newer' : 'damaged' }
}

export const makeSave = (preferences: Preferences, packs: Save['packs']): Save => ({
  format: FORMAT,
  version: VERSION,
  savedAt: new Date().toISOString(),
  preferences,
  packs,
})

export type SaveStore = {
  validate?: (save: Save) => boolean
  load: () => { save: Save | null; problem: 'damaged' | 'newer' | 'blocked' | null }
  /** False when the browser refused. The game keeps running from memory. */
  write: (save: Save) => boolean
  /** Replaces progress and keeps the old copy for `restore`. */
  replace: (save: Save) => boolean
  previous: () => Save | null
  reset: () => boolean
}

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createSaveStore(open: () => Box = () => window.localStorage): SaveStore {
  let box: Box | null = null
  try {
    box = open()
  } catch {
    // Private windows and blocked site data land here.
  }
  // A file from a newer build is never overwritten by this one.
  let readOnly = false

  const attempt = (work: (box: Box) => void): boolean => {
    if (!box || readOnly) return false
    try {
      work(box)
      return true
    } catch {
      return false
    }
  }
  const keepOld = (target: Box) => {
    const old = target.getItem(KEY)
    if (old) target.setItem(`${KEY}/previous`, old)
  }

  return {
    load() {
      let text: string | null = null
      try {
        if (!box) return { save: null, problem: 'blocked' }
        text = box.getItem(KEY)
      } catch {
        return { save: null, problem: 'blocked' }
      }
      if (text === null) return { save: null, problem: null }
      const parsed = parseSave(text)
      if (parsed.ok) return { save: parsed.save, problem: null }
      if (parsed.reason === 'newer') readOnly = true
      else attempt((target) => target.setItem(`${KEY}/damaged`, text))
      return { save: null, problem: parsed.reason }
    },
    write: (save) => attempt((target) => target.setItem(KEY, JSON.stringify(save))),
    replace: (save) =>
      attempt((target) => {
        keepOld(target)
        target.setItem(KEY, JSON.stringify(save))
      }),
    previous() {
      try {
        const text = box?.getItem(`${KEY}/previous`)
        const parsed = text ? parseSave(text) : null
        return parsed?.ok ? parsed.save : null
      } catch {
        return null
      }
    },
    reset: () =>
      attempt((target) => {
        keepOld(target)
        target.removeItem(KEY)
      }),
  }
}
