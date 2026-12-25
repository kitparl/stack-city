// A close view from the pitch. Chairs, fans and slips show one recorded state and move only when it changes.
import {
  type CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { additive, clearScene, drawn, glowTexture, Paint, paintMaterial } from './kit'
import { stadium } from './layout'
import { buildStadium } from './stadium'

export type Tone = 'idle' | 'lit' | 'wrong' | 'gap' | 'asha' | 'kabir'
export type StandSeat = { key: string; tone: Tone; chosen?: boolean }
export type StandFan = {
  key: string
  tone: 'asha' | 'kabir'
  /** Draws a sight line to the first seat. */
  sees: boolean
  /** This fan acts in the current step. */
  active: boolean
  /** Text on the reply in this fan's hand. */
  card: string | null
}
export type StandSlip = { text: string; sub: string; tone: Tone }
export type StandModel = {
  seats: readonly StandSeat[]
  fans: readonly StandFan[]
  /** Ledger slips above the seat. A slip stays even when the owner changes. */
  slips: readonly StandSlip[]
  /** A request flies to the seat, or a reply flies back. */
  flight: { fan: number; back: boolean; tone: Tone } | null
  /** The server is off for this step. */
  dark: boolean
  score: number | null
  outOf: number
  /** The whole ground lights up. */
  won: boolean
}
/** Percent of the canvas, for the real buttons and labels laid over it. */
export type Spot = { left: number; top: number }

const TONES: Record<Tone, string> = {
  idle: '#4a6fb8',
  lit: '#4fe9b5',
  wrong: '#ff6a63',
  gap: '#ffb648',
  asha: '#4fd3ff',
  kabir: '#ffb648',
}
/** Shape repeats what colour says. */
const SIGNS: Partial<Record<Tone, string>> = { lit: '✓', wrong: '×', gap: '?' }
const MOVE_MS = 620

type Row = { x: number; y: number; z: number }
/** First seat sits at the back left, so the stand reads like the list beside it. */
export function chairSpots(count: number): Row[] {
  const columns = count <= 4 ? count : count <= 6 ? 3 : Math.min(6, Math.ceil(count / 2))
  const rows = Math.ceil(count / columns)
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns)
    const inRow = Math.min(columns, count - row * columns)
    const back = rows - 1 - row
    return { x: ((i % columns) - (inRow - 1) / 2) * 2.3, y: back * 1.2, z: -back * 1.7 }
  })
}

const chairShape = () =>
  new Paint()
    .box([1.02, 0.14, 0.84], '#ffffff', [0, 0.52, 0.08])
    .add(new CapsuleGeometry(0.2, 0.62, 4, 10).rotateZ(Math.PI / 2), '#ffffff', [0, 1.36, -0.36])
    .box([1.02, 0.78, 0.13], '#f1f1f1', [0, 0.6, -0.36])
    .box([0.1, 0.34, 0.72], '#c9cfdc', [-0.55, 0.5, 0.02])
    .box([0.1, 0.34, 0.72], '#c9cfdc', [0.55, 0.5, 0.02])
    .box([0.62, 0.52, 0.34], '#8f98ad', [0, 0, -0.08])
    .bake()

const fanShape = (shirt: string, hair: string) =>
  new Paint()
    .add(new CapsuleGeometry(0.1, 0.5, 4, 8), '#26324f', [-0.13, 0.35, 0])
    .add(new CapsuleGeometry(0.1, 0.5, 4, 8), '#26324f', [0.13, 0.35, 0])
    .add(new CapsuleGeometry(0.27, 0.46, 5, 12), shirt, [0, 1.02, 0])
    .add(new CapsuleGeometry(0.075, 0.42, 4, 8), shirt, [-0.33, 1.06, 0.12], [-0.7, 0, 0.18])
    .add(new CapsuleGeometry(0.075, 0.42, 4, 8), shirt, [0.33, 1.06, 0.12], [-0.7, 0, -0.18])
    .add(new CapsuleGeometry(0.2, 0.06, 6, 14), '#a8704a', [0, 1.62, 0])
    .add(new CapsuleGeometry(0.215, 0.03, 6, 14), hair, [0, 1.7, -0.05])
    .bake()

const card = (text: string, sub: string, tone: Tone) =>
  drawn(
    256,
    (ink) => {
      ink.textAlign = 'center'
      if (text.length === 1) {
        // A sign is one large shape on its own colour.
        ink.fillStyle = TONES[tone]
        ink.fillRect(0, 0, 256, 150)
        ink.fillStyle = '#0c1a30'
        ink.font = '700 150px system-ui, sans-serif'
        ink.fillText(text, 128, 128)
        return
      }
      ink.fillStyle = '#f7f3e8'
      ink.fillRect(0, 0, 256, 150)
      ink.fillStyle = TONES[tone]
      ink.fillRect(0, 0, 256, 30)
      ink.fillStyle = '#14213d'
      ink.font = `700 ${text.length > 4 ? 50 : 68}px "DIN Alternate", "Bahnschrift", system-ui, sans-serif`
      ink.fillText(text, 128, sub ? 94 : 112, 236)
      ink.font = '600 30px system-ui, sans-serif'
      ink.fillText(sub, 128, 134, 236)
    },
    150,
  )

export type Stand = {
  resize: (width: number, height: number) => void
  show: (model: StandModel, still: boolean) => void
  /** Where a seat or fan is on screen, by key. */
  spots: () => Map<string, Spot>
  dispose: () => void
}

export function mountStand(canvas: HTMLCanvasElement): Stand {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  const scene = new Scene()
  const glow = glowTexture()
  const arena = buildStadium(glow)
  arena.lamps(true)
  // Up close the players would stand between the chairs.
  arena.players(false)
  const sky = new HemisphereLight('#c3d8ff', '#4d5a8c', 1.7)
  const key = new DirectionalLight('#ffe0b8', 1.9)
  key.position.set(stadium.x - 5, 14, stadium.z + 12)
  key.target.position.set(stadium.x, 0, stadium.z)
  scene.add(arena.group, sky, key, key.target)

  const camera = new PerspectiveCamera(38, 2, 0.1, 120)
  camera.position.set(stadium.x, 3.7, stadium.z + 7.6)
  camera.lookAt(stadium.x, 1.75, stadium.z - 1.5)

  const stage = new Group()
  stage.position.set(stadium.x, 0.31, stadium.z)
  scene.add(stage)

  const chair = chairShape()
  const beamShape = new CylinderGeometry(0.34, 0.86, 3.6, 20, 1, true)
  const ringShape = new RingGeometry(0.78, 0.92, 40).rotateX(-Math.PI / 2)
  const shadeShape = new CircleGeometry(0.95, 28).rotateX(-Math.PI / 2)
  const slipShape = new PlaneGeometry(0.98, 0.575)
  const shade = new MeshBasicMaterial({
    color: '#04101f',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  })
  const papers = new Map<string, CanvasTexture>()
  const paper = (text: string, sub: string, tone: Tone) => {
    const name = `${tone}|${text}|${sub}`
    const known = papers.get(name)
    if (known) return known
    const made = card(text, sub, tone)
    papers.set(name, made)
    return made
  }
  const slip = (text: string, sub: string, tone: Tone) =>
    new Mesh(
      slipShape,
      new MeshBasicMaterial({
        map: paper(text, sub, tone),
        side: DoubleSide,
        toneMapped: false,
        transparent: true,
      }),
    )

  type Chair = {
    group: Group
    body: Mesh<typeof chair, MeshLambertMaterial>
    beam: Mesh<typeof beamShape, MeshBasicMaterial>
    ring: Mesh
    sign: Mesh | null
    tone: Tone
    fresh: boolean
  }
  let chairs: { key: string; at: Row; view: Chair }[] = []
  let fans: { key: string; group: Group; sight: Mesh; card: Mesh | null }[] = []
  let slips: { mesh: Mesh; fresh: boolean }[] = []
  let built = ''
  let model: StandModel | null = null
  let started = 0
  let frame = 0
  let seen = 0
  const moving = new Group()
  const comet = new Sprite(new SpriteMaterial({ map: glow, ...additive }))
  comet.scale.setScalar(1.1)
  const packet = new Mesh(new ConeGeometry(0.16, 0.3, 4), new MeshBasicMaterial({}))
  moving.add(comet, packet)
  moving.visible = false
  stage.add(moving)

  const steps = new Mesh(new Paint().box([0.01, 0.01, 0.01], '#fff', [0, 0, 0]).bake())
  steps.material = paintMaterial()
  stage.add(steps)

  function discard(object: Mesh | null) {
    if (!object) return
    object.removeFromParent()
    for (const material of [object.material].flat()) material.dispose()
  }

  /** Seats and fans are rebuilt only when a different list is opened. */
  function build(next: StandModel) {
    const name = [...next.seats, ...next.fans].map((item) => item.key).join()
    if (name === built) return
    built = name
    for (const { view } of chairs) {
      view.group.removeFromParent()
      discard(view.body)
      discard(view.beam)
      discard(view.ring)
      discard(view.sign)
    }
    for (const fan of fans) {
      fan.group.removeFromParent()
      fan.group.traverse((object) => {
        if (!(object instanceof Mesh)) return
        if (object.geometry !== slipShape && object.geometry !== shadeShape)
          object.geometry.dispose()
        if (object.material !== shade) object.material.dispose()
      })
      discard(fan.sight)
      fan.sight.geometry.dispose()
    }
    const spots = chairSpots(next.seats.length)
    chairs = next.seats.map((seat, i) => {
      const at = spots[i] ?? { x: 0, y: 0, z: 0 }
      const group = new Group()
      group.position.set(at.x, at.y, at.z)
      const body = new Mesh(
        chair,
        new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      )
      const beam = new Mesh(
        beamShape,
        new MeshBasicMaterial({ side: DoubleSide, opacity: 0.1, ...additive }),
      )
      beam.position.y = 2.3
      const ring = new Mesh(
        ringShape,
        new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      )
      ring.position.y = 0.04
      const under = new Mesh(shadeShape, shade)
      under.position.y = 0.02
      group.add(body, beam, ring, under)
      stage.add(group)
      return {
        key: seat.key,
        at,
        view: { group, body, beam, ring, sign: null, tone: 'idle', fresh: false },
      }
    })
    const levels = [...new Set(spots.map((spot) => spot.y))].filter((y) => y > 0)
    const wide = Math.max(1, ...spots.map((spot) => Math.abs(spot.x))) * 2 + 1.9
    const wood = new Paint().box([0.01, 0.01, 0.01], '#24365f', [0, 0, 0])
    for (const y of levels) {
      const z = spots.find((spot) => spot.y === y)?.z ?? 0
      wood.box([wide, y, 1.7], '#3a5288', [0, 0, z])
      wood.box([wide, 0.07, 0.07], '#ffd9a0', [0, y - 0.05, z + 0.86])
    }
    steps.geometry.dispose()
    steps.geometry = wood.bake()

    fans = next.fans.map((fan, i) => {
      const side = i ? 1 : -1
      const group = new Group()
      group.position.set(side * 3.1, 0, 0.35)
      group.rotation.y = -side * 0.75
      const person = new Mesh(fanShape(TONES[fan.tone], i ? '#1d1512' : '#2a1a14'), paintMaterial())
      person.scale.setScalar(1.12)
      const under = new Mesh(shadeShape, shade)
      under.scale.setScalar(0.6)
      under.position.y = 0.02
      group.add(person, under)
      const from = new Vector3(side * 2.85, 1.85, 0.4)
      const target = new Vector3(chairs[0]?.at.x ?? 0, 1.1, 0.1)
      const sight = new Mesh(
        new CylinderGeometry(0.17, 0.035, from.distanceTo(target), 10, 1, true),
        new MeshBasicMaterial({
          color: TONES[fan.tone],
          opacity: 0.55,
          side: DoubleSide,
          ...additive,
        }),
      )
      sight.position.copy(from).lerp(target, 0.5)
      sight.quaternion.setFromUnitVectors(
        new Vector3(0, 1, 0),
        target.clone().sub(from).normalize(),
      )
      sight.visible = false
      stage.add(group, sight)
      return { key: fan.key, group, sight, card: null }
    })
    frameStage()
  }

  let aspect = 2
  /** The camera stays inside the ground. A narrow window shrinks the stage instead. */
  function frameStage() {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const reach = Math.max(1.2, ...chairs.map((c) => Math.abs(c.at.x) + 0.95))
    const need = fans.length ? 4.3 : reach
    const room = Math.tan((camera.fov * Math.PI) / 360) * 7.4 * aspect
    const tall = chairs.some((c) => c.at.y > 0) ? 0.95 : 1.02
    stage.scale.setScalar(Math.min(tall, room / need))
    stage.position.z = stadium.z + (fans.length ? 0.55 : 0.35)
  }

  const bounce = (t: number) => 1 + Math.sin(t * Math.PI) * 0.12
  function pose(t: number) {
    const ease = 1 - (1 - t) ** 3
    for (const { view, at } of chairs) {
      view.group.scale.setScalar(view.fresh ? bounce(t) : 1)
      view.group.position.y = at.y
      if (view.sign) view.sign.position.y = 1.17 + (view.fresh ? (1 - ease) * 1.4 : 0)
    }
    slips.forEach(({ mesh, fresh }, i) => {
      mesh.position.set(
        (i - (slips.length - 1) / 2) * 1.5,
        2.3 + (fresh ? (1 - ease) * 1.2 : 0),
        -0.35,
      )
      mesh.rotation.z = fresh ? (1 - ease) * 0.5 : 0
    })
    fans.forEach((fan, i) => {
      const active = model?.fans[i]?.active
      fan.group.position.y = active ? Math.sin(t * Math.PI) * 0.16 : 0
    })
    const flight = model?.flight
    moving.visible = !!flight && t < 1
    if (flight) {
      const side = flight.fan ? 1 : -1
      const along = flight.back ? 1 - ease : ease
      moving.position.set(
        side * (2.7 - along * 2.6),
        1.5 + Math.sin(along * Math.PI) * 0.9,
        0.5 - along * 0.4,
      )
      moving.rotation.y = t * 5
    }
  }
  const draw = () => renderer.render(scene, camera)
  function loop(now: number) {
    const t = Math.min(1, (now - started) / MOVE_MS)
    pose(t)
    draw()
    frame = t < 1 ? requestAnimationFrame(loop) : 0
  }

  return {
    resize(width, height) {
      if (!width || !height) return
      aspect = width / height
      renderer.setSize(width, height, false)
      frameStage()
      if (!frame) draw()
    },
    show(next, still) {
      build(next)
      model = next
      next.seats.forEach((seat, i) => {
        const view = chairs[i]?.view
        if (!view) return
        view.fresh = view.tone !== seat.tone
        view.tone = seat.tone
        view.body.material.color.set(TONES[seat.tone])
        view.body.material.emissive.set(seat.tone === 'idle' ? '#000000' : TONES[seat.tone])
        view.body.material.emissiveIntensity = 0.32
        view.beam.visible = seat.tone !== 'idle' && !next.dark
        view.beam.material.color = new Color(TONES[seat.tone])
        view.ring.visible = !!seat.chosen
        if (view.fresh) {
          discard(view.sign)
          // The slips above a contested seat already tell that story.
          const sign = next.fans.length ? undefined : SIGNS[seat.tone]
          view.sign = sign ? slip(sign, '', seat.tone) : null
          if (view.sign) {
            view.sign.scale.setScalar(0.86)
            view.sign.position.set(0, 1.17, -0.24)
            view.group.add(view.sign)
          }
        }
      })
      next.fans.forEach((fan, i) => {
        const view = fans[i]
        if (!view) return
        view.sight.visible = fan.sees
        discard(view.card)
        view.card = null
        if (fan.card) {
          const side = i ? 1 : -1
          view.card = slip(fan.card, '', fan.tone)
          view.card.scale.setScalar(0.8)
          view.card.position.set(side * 2.55, 1.15, 0.95)
          view.card.rotation.y = -side * 0.25
          stage.add(view.card)
        }
      })
      const before = Math.min(next.slips.length, seen)
      for (const old of slips) discard(old.mesh)
      slips = next.slips.map((item, i) => {
        const mesh = slip(item.text, item.sub, item.tone)
        mesh.scale.setScalar(1.4)
        stage.add(mesh)
        return { mesh, fresh: i >= before }
      })
      seen = next.slips.length
      if (next.flight) {
        comet.material.color.set(TONES[next.flight.tone])
        ;(packet.material as MeshBasicMaterial).color.set('#ffffff')
      }
      // The camera stands under the lights, so full power would wash out the seats.
      arena.power(next.won ? 0.15 : 0)
      arena.lamps(!next.dark && !next.won)
      arena.seats(() => (next.won ? 1 : 0))
      arena.score(next.score, next.outOf)
      sky.intensity = next.dark ? 0.55 : 1.7
      key.intensity = next.dark ? 0.35 : 1.9
      cancelAnimationFrame(frame)
      frame = 0
      if (still) {
        pose(1)
        draw()
      } else {
        started = performance.now()
        frame = requestAnimationFrame(loop)
      }
    },
    spots() {
      stage.updateMatrixWorld()
      const out = new Map<string, Spot>()
      const put = (name: string, x: number, y: number, z: number) => {
        const at = stage.localToWorld(new Vector3(x, y, z)).project(camera)
        out.set(name, { left: (at.x + 1) * 50, top: (1 - at.y) * 50 })
      }
      for (const { key: name, at } of chairs) put(name, at.x, at.y + 0.42, at.z + 0.5)
      fans.forEach((fan, i) => {
        put(fan.key, i ? 3.1 : -3.1, 2.3, 0.35)
      })
      return out
    },
    dispose() {
      cancelAnimationFrame(frame)
      clearScene(scene)
      for (const texture of papers.values()) texture.dispose()
      for (const shape of [chair, beamShape, ringShape, shadeShape, slipShape]) shape.dispose()
      glow.dispose()
      renderer.dispose()
      // Browsers keep only a few contexts, so this one is returned at once.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}
