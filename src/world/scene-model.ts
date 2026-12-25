// Renderer-neutral picture of the district. The SVG view reads this today and a
// Three.js view can read the same object in Phase 2 without touching game state.
import type { Frame, RunSpec, TraceEvent } from '../core/tr01/contract'
import { gradeFrame } from '../ui/observe'

export type NodeId = 'gateway' | 'api' | 'cache' | 'database'
export const nodeIds: readonly NodeId[] = ['gateway', 'api', 'cache', 'database']

export type SceneModel = {
  apiUnits: 1 | 2
  databaseUpgraded: boolean
  /** Which lookups travel through the cache. */
  cache: 'none' | 'event' | 'all'
  /** False only when neither lookup reaches the database. */
  databaseLinked: boolean
  /** Observed waiting requests. Null before any observation. */
  queue: { total: number; groups: number; remainder: number } | null
  /** Where the followed request is at the shown hop. */
  focus: { node: NodeId; state: 'passing' | 'waiting' | 'done' } | null
  gateOpen: boolean
}

const GROUP = 12

export const queueMarkers = (waiting: number) => ({
  groups: Math.floor(waiting / GROUP),
  remainder: waiting % GROUP,
})

export function sceneFor(spec: RunSpec, frame: Frame | null, hop: TraceEvent | null): SceneModel {
  const state = { admit: 'passing', enqueue: 'waiting', complete: 'done' } as const
  return {
    apiUnits: spec.upgrades.includes('api') ? 2 : 1,
    databaseUpgraded: spec.upgrades.includes('database'),
    cache: spec.routes.live === 'cache' ? 'all' : spec.routes.event === 'cache' ? 'event' : 'none',
    databaseLinked: spec.routes.event === 'database' || spec.routes.live === 'database',
    queue: frame && { total: frame.pending, ...queueMarkers(frame.pending) },
    focus: hop && { node: hop.node, state: state[hop.type] },
    gateOpen: frame !== null && gradeFrame(spec, frame).pass && frame.tick === 100,
  }
}
