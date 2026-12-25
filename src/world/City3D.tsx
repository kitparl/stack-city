// Hosts the 3D district: canvas, labels that are real buttons, and camera keys.
import {
  type KeyboardEvent,
  type Ref,
  type RefObject,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import type { Copy } from '../../content/ui/messages'
import { RULES } from '../core/tr01/contract'
import { load3D } from '../platform/three'
import type { Anchor, City, CityEvents, CityState } from './city3d/city'
import type { QualityChoice } from './city3d/quality'
import { type NodeId, nodeIds } from './scene-model'
import './world.css'

export type CityHandle = { overview: () => void; key: (key: string) => boolean }

export function City3D({
  copy,
  state,
  quality,
  follow,
  area,
  events,
  onFailed,
  ref,
}: {
  copy: Copy
  state: CityState
  quality: QualityChoice
  follow: boolean
  /** Element whose box is free of panels. The overview is centred on it. */
  area: RefObject<HTMLElement | null>
  events: CityEvents
  onFailed: () => void
  ref?: Ref<CityHandle>
}) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const city = useRef<City | null>(null)
  const marks = useRef(new Map<Anchor, HTMLElement>())
  const latest = useRef({ state, events, onFailed, quality, follow })
  latest.current = { state, events, onFailed, quality, follow }
  const [ready, setReady] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      overview: () => city.current?.camera.overview(),
      key: (name) => cameraKey(city.current, name),
    }),
    [],
  )

  useEffect(() => {
    let gone = false
    let observer: ResizeObserver | null = null
    const open = async () => {
      const module = await load3D(() => import('./city3d/city'))
      const target = canvas.current
      if (gone || !target) return
      if (!module) throw new Error('webgl.unavailable')
      const now = () => latest.current.events
      const built = module.mountCity(target, {
        node: (id) => now().node(id),
        plot: (tool) => now().plot(tool),
        request: (id) => now().request(id),
        tier: (tier) => now().tier(tier),
        struggling: () => now().struggling(),
        follow: (on) => now().follow(on),
        lost: () => now().lost(),
      })
      city.current = built
      const measure = () => {
        const outer = host.current?.getBoundingClientRect()
        const inner = area.current?.getBoundingClientRect()
        if (!outer || !inner) return
        built.resize(outer.width, outer.height, {
          left: inner.left - outer.left,
          top: inner.top - outer.top,
          width: inner.width,
          height: inner.height,
        })
      }
      observer = new ResizeObserver(measure)
      if (host.current) observer.observe(host.current)
      if (area.current) observer.observe(area.current)
      measure()
      built.setQuality(latest.current.quality)
      for (const [name, element] of marks.current) built.anchor(name, element)
      built.camera.follow(latest.current.follow)
      built.update(latest.current.state)
      setReady(true)
    }
    open().catch((error: unknown) => {
      // The player gets the map. The cause stays visible to whoever is debugging.
      console.error('3D view failed to start', error)
      if (!gone) latest.current.onFailed()
    })
    return () => {
      gone = true
      observer?.disconnect()
      city.current?.dispose()
      city.current = null
    }
  }, [area])

  useEffect(() => city.current?.update(state), [state])
  useEffect(() => city.current?.setQuality(quality), [quality])
  useEffect(() => city.current?.camera.follow(follow), [follow])

  const mark = (name: Anchor) => (element: HTMLElement | null) => {
    if (element) marks.current.set(name, element)
    else marks.current.delete(name)
    city.current?.anchor(name, element)
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (cameraKey(city.current, event.key)) event.preventDefault()
  }

  const { model } = state
  const queue = model.queue?.total ?? 0
  const status = databaseStatus(state)
  return (
    <section
      className="city"
      ref={host}
      data-ready={ready}
      data-region="city"
      tabIndex={-1}
      aria-label={copy.view.city}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        role="img"
        aria-label={copy.view.canvas}
        onKeyDown={onKey}
      />
      {!ready && (
        <p className="city-loading" role="status">
          {copy.view.loading}
        </p>
      )}
      <fieldset className="nodes">
        <legend className="sr-only">{copy.scene.label}</legend>
        {nodeIds.map((node: NodeId) => (
          <button
            key={node}
            type="button"
            data-nav
            className="node"
            data-node={node}
            data-target={state.placing === node || undefined}
            aria-pressed={state.selected === node}
            ref={mark(node)}
            onClick={() => events.node(node)}
          >
            {node === 'cache' && model.cache === 'none' ? copy.scene.slot : copy.scene.node(node)}
            {node === 'database' && status && (
              <small data-status={status}>{copy.view.load[status]}</small>
            )}
          </button>
        ))}
      </fieldset>
      {queue > 0 && (
        <p className="queue-count" ref={mark('queue')}>
          {copy.scene.waiting(queue.toLocaleString('en-US'))}
        </p>
      )}
      {model.gateOpen && (
        <p className="queue-count open" ref={mark('gate')}>
          {copy.scene.stadium}
        </p>
      )}
      {state.hop && (
        <p className="pin" ref={mark('pin')}>
          {state.hop.requestId === RULES.ashaId ? copy.scene.asha : `#${state.hop.requestId}`}
        </p>
      )}
    </section>
  )
}

/** Compares two recorded ticks. Null before anything was observed. */
export function databaseStatus({ frame, previous }: Pick<CityState, 'frame' | 'previous'>) {
  if (!frame) return null
  if (frame.pending === 0) return 'steady'
  return frame.pending > (previous?.pending ?? 0) ? 'overloaded' : 'backlog'
}

/** One table for the keyboard and the camera buttons. */
function cameraKey(city: City | null, key: string): boolean {
  if (!city) return false
  const { camera } = city
  const actions: Record<string, () => void> = {
    arrowleft: () => camera.nudge(60, 0),
    arrowright: () => camera.nudge(-60, 0),
    arrowup: () => camera.nudge(0, 60),
    arrowdown: () => camera.nudge(0, -60),
    '+': () => camera.zoom(0.8),
    '=': () => camera.zoom(0.8),
    '-': () => camera.zoom(1.25),
    q: () => camera.turn(-Math.PI / 6),
    e: () => camera.turn(Math.PI / 6),
    '0': () => camera.overview(),
    escape: () => camera.overview(),
  }
  const action = actions[key.toLowerCase()]
  action?.()
  return action !== undefined
}
