import type { ComponentType, ReactNode } from 'react'
import { z } from 'zod'
import type { Locale, Localized } from '../platform/locale'
import type { Save, SaveStore } from '../platform/save'

const id = z.string().regex(/^[A-Za-z][A-Za-z0-9.-]{0,48}$/)
const phrase = z.string().trim().min(1)
const translated = z.strictObject({ en: phrase, 'hi-Latn': phrase })
export const manifest = z.strictObject({
  id,
  subject: id,
  engine: id,
  version: z.int().positive(),
  title: translated,
  skills: z.array(z.strictObject({ id, title: translated })).min(1),
  requires: z.array(id),
  unit: id,
  unitLabel: translated,
})
export type Manifest = z.infer<typeof manifest>
export const levels = ['unseen', 'introduced', 'guided', 'independent', 'transfer'] as const
export type Level = (typeof levels)[number]
export function strongest(...scores: Level[]): Level {
  return scores.reduce((a, b) => (levels.indexOf(a) > levels.indexOf(b) ? a : b), 'unseen')
}
export type Evidence = { skill: string; level: Level; value: number }
export type PanelProps = {
  locale: Locale
  record: unknown
  update: (data: unknown) => void
  store: SaveStore
  menu: (locale: Locale, flush?: () => void) => ReactNode
  /** Button to the next mission. Show it once this mission has been passed. */
  onward?: (locale: Locale, flush?: () => void) => ReactNode
  /** The learner asked for less motion. */
  still?: boolean
  /** Save status and the guide, for a pack that draws its own top bar. `pause` stops playback. */
  tools?: (locale: Locale, pause?: () => void) => ReactNode
}
export type Module = {
  meta: Manifest
  panel: ComponentType<PanelProps>
  embedded?: boolean
  parse: (input: unknown) => unknown
  evidence: (input: unknown) => Evidence[]
  recheck: (input: unknown, signal: AbortSignal) => Promise<Localized<string> | null>
}
export type Adapter = {
  engine: string
  units: string[]
  build: (meta: Manifest, content: unknown) => Omit<Module, 'meta'>
}
/** Pages of the game itself. No pack may take these names. */
export const reserved = ['Report', 'Map']
export type Pack = { meta: unknown; content?: unknown }
export function register(adapters: Adapter[], packs: Pack[]) {
  const engines = new Map(adapters.map((a) => [a.engine, a]))
  if (engines.size !== adapters.length) throw Error('duplicate engine')
  const modules = new Map<string, Module>()
  for (const pack of packs) {
    const meta = manifest.parse(pack.meta)
    if (pack.content !== undefined) z.json().parse(pack.content)
    if (
      modules.has(meta.id) ||
      reserved.includes(meta.id) ||
      new Set(meta.skills.map((s) => s.id)).size !== meta.skills.length
    )
      throw Error('duplicate id')
    const engine = engines.get(meta.engine)
    if (!engine?.units.includes(meta.unit)) throw Error('unknown adapter or unit')
    const mod = engine.build(meta, pack.content)
    if (!mod.panel || !mod.parse || !mod.evidence || !mod.recheck) throw Error('incomplete adapter')
    modules.set(meta.id, { meta, ...mod })
  }
  const done = new Set<string>()
  function walk(key: string, branch: Set<string>) {
    if (done.has(key)) return
    const mod = modules.get(key)
    if (!mod || branch.has(key)) throw Error('missing or cyclic prerequisite')
    branch.add(key)
    for (const dep of mod.meta.requires) walk(dep, branch)
    branch.delete(key)
    done.add(key)
  }
  for (const key of modules.keys()) walk(key, new Set())
  return modules
}
export type Registry = ReturnType<typeof register>
export function mastery(registry: Registry, packs: Save['packs']) {
  const scores = new Map<string, Evidence>()
  for (const [key, mod] of registry) {
    if (!Object.hasOwn(packs, key)) continue
    const record = packs[key]
    if (record === undefined) continue
    for (const proof of mod.evidence(mod.parse(record))) {
      if (
        !mod.meta.skills.some((s) => s.id === proof.skill) ||
        !levels.includes(proof.level) ||
        !Number.isFinite(proof.value)
      )
        throw Error('bad evidence')
      const prior = scores.get(proof.skill)
      if (!prior || strongest(prior.level, proof.level) === proof.level)
        scores.set(proof.skill, proof)
    }
  }
  return scores
}

export function validateSave(registry: Registry, save: Save) {
  const packs = { ...save.packs }
  for (const [key, mod] of registry) {
    if (Object.hasOwn(packs, key)) packs[key] = mod.parse(packs[key])
  }
  mastery(registry, packs)
  return { ...save, packs }
}
export const words = (en: string, hi: string) => ({ en, 'hi-Latn': hi })
