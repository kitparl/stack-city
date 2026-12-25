import type { RunSpec, Upgrade } from '../core/tr01/contract'

/** Cache routes the player is considering before confirming. */
export type CacheChoice = { event: boolean; live: boolean; unsafe: boolean }
export const usualCache: CacheChoice = { event: true, live: false, unsafe: false }

export function withTool(design: RunSpec, tool: Upgrade, cache: CacheChoice): RunSpec {
  const next = { ...design, upgrades: [...design.upgrades, tool] }
  if (tool !== 'cache') return next
  return {
    ...next,
    preview: cache.live && cache.unsafe,
    routes: {
      event: cache.event ? 'cache' : 'database',
      live: cache.live ? 'cache' : 'database',
    },
  }
}

export function withoutTool(design: RunSpec, tool: Upgrade): RunSpec {
  const next = { ...design, upgrades: design.upgrades.filter((item) => item !== tool) }
  if (tool !== 'cache') return next
  return { ...next, preview: false, routes: { event: 'database', live: 'database' } }
}
