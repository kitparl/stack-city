// Hosts the close stadium view. Its labels are real page elements, so the view works flat as well.
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { load3D } from '../platform/three'
import type { Spot, Stand as Scene, StandModel } from './city3d/stand'
import './stand.css'

/** More seats than this stay a plain grid, because their labels would collide. */
const MOST = 12

export function Stand({
  model,
  still,
  children,
}: {
  model: StandModel
  still: boolean
  children: (at: (key: string) => CSSProperties | undefined) => ReactNode
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<Scene | null>(null)
  const latest = useRef({ model, still })
  latest.current = { model, still }
  const [flat, setFlat] = useState(false)
  const [spots, setSpots] = useState<Map<string, Spot> | null>(null)
  const plain = flat || model.seats.length > MOST
  const list = [...model.seats, ...model.fans].map((item) => item.key).join()
  // Playback sends the same picture many times. Only a new one is drawn.
  const picture = JSON.stringify(model)

  useEffect(() => {
    const target = canvas.current
    if (plain || !target) return
    let gone = false
    let observer: ResizeObserver | null = null
    const lost = () => {
      if (!gone) setFlat(true)
    }
    target.addEventListener('webglcontextlost', lost)
    load3D(() => import('./city3d/stand'))
      .then((module) => {
        if (gone) return
        if (!module) return lost()
        const made = module.mountStand(target)
        scene.current = made
        const measure = () => {
          const box = target.getBoundingClientRect()
          made.resize(box.width, box.height)
          setSpots(made.spots())
        }
        made.show(latest.current.model, true)
        observer = new ResizeObserver(measure)
        observer.observe(target)
        measure()
      })
      .catch((error: unknown) => {
        console.error('Stand view failed to start', error)
        lost()
      })
    return () => {
      gone = true
      observer?.disconnect()
      target.removeEventListener('webglcontextlost', lost)
      scene.current?.dispose()
      scene.current = null
      setSpots(null)
    }
  }, [plain])

  // biome-ignore lint/correctness/useExhaustiveDependencies: the picture is the model by value.
  useEffect(() => {
    scene.current?.show(latest.current.model, latest.current.still)
  }, [picture])
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new list moves every label.
  useEffect(() => {
    if (scene.current) setSpots(scene.current.spots())
  }, [list])

  const at = (key: string) => {
    const spot = plain ? undefined : spots?.get(key)
    // Labels near an edge stay whole.
    return (
      spot && {
        left: `clamp(50px, ${spot.left}%, 100% - 50px)`,
        top: `min(${spot.top}%, 100% - 58px)`,
      }
    )
  }
  return (
    <div className="stand" data-flat={plain} data-ready={!plain && spots !== null}>
      {!plain && (
        <div aria-hidden="true">
          <canvas ref={canvas} />
        </div>
      )}
      <div className="stand-tags">{children(at)}</div>
    </div>
  )
}
