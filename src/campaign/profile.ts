import {
  createSaveStore,
  makeSave,
  type Save,
  type SaveStatus,
  type SaveStore,
} from '../platform/save'
import { reportSchema } from './Report'
import { type Registry, validateSave } from './registry'

/** Keep the live copy available across mission switches even when storage is blocked. */
export function campaignStore(registry: Registry, base = createSaveStore()): SaveStore {
  const loaded = base.load()
  let problem = loaded.problem
  let current: Save | null = null
  function normalize(save: Save) {
    if (Object.hasOwn(save.packs, 'Report')) reportSchema.parse(save.packs.Report)
    if (JSON.stringify(save).length > 500000) throw Error('oversized save')
    return validateSave(registry, save)
  }
  function validate(save: Save) {
    try {
      normalize(save)
      return true
    } catch {
      return false
    }
  }
  if (loaded.save) {
    try {
      current = normalize(loaded.save)
    } catch {
      problem = 'damaged'
    }
  }
  let backup: Save | null | undefined
  const listeners = new Set<() => void>()
  let status: SaveStatus = problem
    ? { state: 'off', at: null }
    : { state: current ? 'saved' : 'idle', at: current?.savedAt ?? null }
  const report = (ok: boolean, at: string | null) => {
    const next: SaveStatus = ok ? { state: at ? 'saved' : 'idle', at } : { state: 'off', at: null }
    if (next.state === status.state && next.at === status.at) return
    status = next
    for (const listener of listeners) listener()
  }
  return {
    validate,
    status: () => status,
    watch(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    load: () => ({ save: current, problem }),
    write(save) {
      current = save
      if (problem === 'damaged' || problem === 'newer') {
        report(false, null)
        return false
      }
      const ok = JSON.stringify(save).length <= 500000 && base.write(save)
      problem = ok ? null : 'blocked'
      report(ok, save.savedAt)
      return ok
    },
    previous() {
      if (backup === undefined) {
        const old = base.previous()
        try {
          backup = old && normalize(old)
        } catch {
          backup = null
        }
      }
      return backup
    },
    replace(save) {
      let next: Save
      try {
        next = normalize(save)
      } catch {
        return false
      }
      if (!base.replace(next)) return false
      backup = undefined
      current = next
      problem = null
      report(true, next.savedAt)
      return true
    },
    reset() {
      if (!base.reset()) return false
      backup = undefined
      current = null
      problem = null
      report(true, null)
      return true
    },
  }
}
export const blank = () =>
  makeSave(
    {
      locale: 'en',
      still: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
      view: '3d',
      quality: 'auto',
    },
    {},
  )
