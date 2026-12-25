// Owns the renderer, the frame loop and the pointer. Loaded only when a 3D view opens.
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OctahedronGeometry,
  PCFShadowMap,
  PerspectiveCamera,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three'
import type { Frame, RunResult, TraceEvent, Upgrade } from '../../core/tr01/contract'
import { RULES } from '../../core/tr01/contract'
import type { NodeId, SceneModel } from '../scene-model'
import { Flow, paceFor, type Spot } from './flow'
import { additive, glowTexture, setInstance } from './kit'
import { labelAt, nodeAt, PAD, padAt, stadium, type Vec } from './layout'
import { buildParts, buildPlaza } from './parts'
import { firstTier, Governor, type QualityChoice, TIERS, type Tier } from './quality'
import { FOV, Rig, type View } from './rig'
import { buildScenery, SKY } from './scenery'
import { buildStadium } from './stadium'

export type CityState = {
  model: SceneModel
  run: RunResult | null
  frame: Frame | null
  previous: Frame | null
  cursor: number
  playing: boolean
  speed: number
  pin: number
  /** The hop shown in the trace panel. */
  hop: TraceEvent | null
  /** True when the player chose an older hop by hand. */
  hopPicked: boolean
  selected: NodeId | null
  placing: Upgrade | null
  editable: boolean
  /** Reduced motion: every change is immediate and scenery stands still. */
  still: boolean
  /** Scenery pauses while a trace is studied. */
  calm: boolean
  reward: boolean
}

export type CityEvents = {
  node: (node: NodeId) => void
  plot: (tool: Upgrade) => void
  request: (id: number) => void
  tier: (tier: Tier) => void
  struggling: () => void
  follow: (on: boolean) => void
  lost: () => void
}

export type Anchor = NodeId | 'queue' | 'gate' | 'pin'
export type City = ReturnType<typeof mountCity>

const EVENT = new Color('#5be0ff')
const LIVE = new Color('#fff0cf')
const WAIT = new Color('#ffb03a')
const LATE = new Color('#ff5a34')
const STALE = new Color('#ff5a55')

const inspectView: Record<NodeId, Partial<View>> = {
  gateway: { x: -12, y: 1.6, z: 1.6, distance: 23, pitch: 0.5 },
  api: { x: -3.6, y: 1.8, z: 0.4, distance: 23, pitch: 0.52 },
  cache: { x: 2.6, y: 1, z: -3.4, distance: 21, pitch: 0.55 },
  database: { x: 9, y: 1.6, z: 1.4, distance: 26, pitch: 0.55 },
}

export function mountCity(canvas: HTMLCanvasElement, events: CityEvents) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.18
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new Scene()
  scene.fog = new FogExp2(SKY.fog, 0.0072)
  scene.background = new Color(SKY.middle)
  const camera = new PerspectiveCamera(FOV, 1, 1, 420)
  const rig = new Rig()

  const sky = new HemisphereLight('#8ba0d6', '#5c4436', 1.15)
  const sun = new DirectionalLight('#c3cbe8', 1.15)
  sun.position.set(-34, 46, 30)
  sun.target.position.set(0, 0, -6)
  const box = sun.shadow.camera
  box.left = -46
  box.right = 40
  box.top = 40
  box.bottom = -34
  box.near = 5
  box.far = 130
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.06
  sun.shadow.intensity = 0.75
  // Low western afterglow gives walls a warm side.
  const dusk = new DirectionalLight('#ffa468', 1.5)
  dusk.position.set(-50, 14, -20)
  scene.add(sky, sun, sun.target, dusk)

  const glowMap = glowTexture()
  const scenery = buildScenery(glowMap)
  const arena = buildStadium(glowMap)
  const parts = buildParts(glowMap)
  scene.add(scenery.group, arena.group, buildPlaza(), parts.group)

  // One solid per request. Boxes are event reads, diamonds are live seat checks.
  const packet = () => new MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.55 })
  const boxes = new InstancedMesh(new BoxGeometry(0.27, 0.27, 0.27), packet(), 1200)
  const gems = new InstancedMesh(new OctahedronGeometry(0.2, 0), packet(), 1200)
  for (const mesh of [boxes, gems]) {
    // Emission follows the instance colour instead of plain white.
    mesh.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor.rgb;\n#endif',
      )
    }
    mesh.frustumCulled = false
    mesh.setColorAt(0, EVENT)
    mesh.count = 0
    scene.add(mesh)
  }

  // Marker for the followed request
  const mark = new MeshBasicMaterial({ color: '#56f0be', toneMapped: false })
  const pinRing = new Mesh(new RingGeometry(0.34, 0.44, 32).rotateX(-Math.PI / 2), mark)
  const pinTip = new Mesh(new ConeGeometry(0.2, 0.42, 4).rotateX(Math.PI), mark)
  const pinBeam = new Mesh(
    new CylinderGeometry(0.045, 0.045, 1, 6),
    new MeshBasicMaterial({ color: '#56f0be', opacity: 0.55, ...additive }),
  )
  scene.add(pinRing, pinTip, pinBeam)

  const show = fireworks()
  scene.add(show.points)

  // ---------- state ----------

  let state: CityState | null = null
  let flow: Flow | null = null
  let clock = 0
  let drift = 40
  let dirty = true
  let settled = true
  let follow = false
  let visible = true
  let choice: QualityChoice = 'auto'
  let governor = new Governor('high')
  let gateWasOpen: boolean | null = null
  const pinAt: Vec = { x: 0, y: 0, z: 0 }
  let pinShown = false
  const anchors = new Map<Anchor, HTMLElement>()
  const spot: Spot = { x: 0, y: 0, z: 0, phase: 'entry' }
  const size = { width: 1, height: 1 }
  /** Part of the canvas not covered by panels, in CSS pixels. */
  let clear = { left: 0, top: 0, width: 1, height: 1 }

  function applyTier(next: Tier) {
    const settings = TIERS[next]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.pixelRatio))
    renderer.setSize(size.width, size.height, false)
    renderer.shadowMap.enabled = settings.shadow > 0
    sun.castShadow = settings.shadow > 0
    if (settings.shadow && sun.shadow.mapSize.x !== settings.shadow) {
      sun.shadow.mapSize.setScalar(settings.shadow)
      sun.shadow.map?.dispose()
      sun.shadow.map = null
    }
    renderer.shadowMap.needsUpdate = true
    parts.lamps(settings.lamps)
    arena.lamps(settings.lamps)
    scenery.density(settings.scenery, settings.clouds)
    canvas.dataset.tier = next
    dirty = true
    events.tier(next)
  }

  function setQuality(next: QualityChoice) {
    choice = next
    const touch = window.matchMedia?.('(pointer: coarse)').matches ?? false
    const memory = (navigator as { deviceMemory?: number }).deviceMemory
    const start =
      next === 'auto'
        ? firstTier({ cores: navigator.hardwareConcurrency, touch, ...(memory ? { memory } : {}) })
        : next
    governor = new Governor(start)
    applyTier(start)
  }

  function place(id: number, target: InstancedMesh, index: number) {
    const live = target === gems
    const waiting = spot.phase === 'waiting' || spot.phase === 'serving'
    if (waiting) tint.copy(WAIT).lerp(LATE, Math.min(1, (flow?.waited(id) ?? 0) / 50))
    else if (spot.phase === 'cache' && flow?.willBeStale(id)) tint.copy(STALE)
    else tint.copy(live ? LIVE : EVENT)
    const moving = spot.phase !== 'waiting'
    setInstance(
      target,
      index,
      [spot.x, spot.y, spot.z],
      moving ? 1.3 : 1,
      moving ? clock * 3 + id : 0,
    )
    target.setColorAt(index, tint)
  }
  const tint = new Color()

  function drawRequests() {
    let cubes = 0
    let diamonds = 0
    if (flow && state) {
      const event = RULES.mixes[flow.run.spec.mix].event
      const last = Math.min(flow.size, (state.frame?.arrivals ?? 0) || 0)
      for (let id = 1; id <= last; id++) {
        if (!flow.place(id, clock, spot)) continue
        if ((id - 1) % RULES.gateway < event) place(id, boxes, cubes++)
        else place(id, gems, diamonds++)
      }
    }
    boxes.count = cubes
    gems.count = diamonds
    for (const mesh of [boxes, gems]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }

  function movePin() {
    pinShown = false
    const hop = state?.hop
    if (!state || !hop) return
    const id = hop.requestId
    const live = !state.hopPicked && flow?.place(id, clock, spot)
    if (live) {
      pinAt.x = spot.x
      pinAt.y = spot.y
      pinAt.z = spot.z
    } else if (hop.type === 'enqueue' && flow?.place(id, clock, spot)) {
      Object.assign(pinAt, { x: spot.x, y: spot.y, z: spot.z })
    } else {
      const base = nodeAt[hop.node]
      // Stand in front of the component, clear of its name.
      const front = { gateway: 3.6, api: 2.5, cache: 2.3, database: 3.4 }[hop.node]
      Object.assign(pinAt, { x: base.x, y: 0.4, z: base.z + front })
    }
    pinShown = true
  }

  // ---------- labels ----------

  const project = new Vector3()
  const queueAt: Vec = { x: 3.4, y: 0.6, z: 13.6 }
  const gateAt: Vec = { x: nodeAt.gateway.x, y: 0.4, z: nodeAt.gateway.z + 5.4 }

  /** The cache name gives way first, since its plot sits between two buildings. */
  const LABELS: Anchor[] = ['gateway', 'api', 'database', 'cache', 'queue', 'gate', 'pin']

  function moveLabels() {
    const taken: { x: number; y: number; half: number; tall: number }[] = []
    for (const name of LABELS) {
      const element = anchors.get(name)
      if (!element) continue
      const at =
        name === 'pin'
          ? pinAt
          : name === 'queue'
            ? queueAt
            : name === 'gate'
              ? gateAt
              : labelAt[name]
      const lift = name === 'pin' ? 1.9 : 0
      project.set(at.x, at.y + lift, at.z).project(camera)
      const behind = project.z > 1
      const x = ((project.x + 1) / 2) * size.width
      const y = ((1 - project.y) / 2) * size.height
      // Node buttons stay reachable at the edge of the clear area. Notes simply leave.
      const isNode = name in nodeAt
      const half = element.offsetWidth / 2 + 6
      const left = clear.left + half
      const right = Math.max(left, clear.left + clear.width - half)
      const top = clear.top + 22
      const bottom = Math.max(top, clear.top + clear.height - 22)
      const inside =
        !behind && x > left - half && x < right + half && y > top - 20 && y < bottom + 20
      const px = isNode ? Math.min(right, Math.max(left, behind ? size.width - x : x)) : x
      // Notes keep clear of the camera buttons along the lower edge.
      const note = name === 'pin' ? y : Math.min(y, bottom - 48)
      let py = isNode ? Math.min(bottom, Math.max(top, behind ? bottom : y)) : note
      if (isNode) {
        element.toggleAttribute('data-away', Math.abs(px - x) + Math.abs(py - y) > 40)
        // Names stack upwards instead of covering each other, on a line back to their place.
        const own = py
        const tall = element.offsetHeight / 2
        for (const other of taken.sort((a, b) => b.y - a.y)) {
          const apart = tall + other.tall + 3
          if (Math.abs(other.x - px) < half + other.half - 8 && Math.abs(other.y - py) < apart)
            py = other.y - apart
        }
        taken.push({ x: px, y: py, half, tall })
        element.style.setProperty('--lift', `${(own - py).toFixed(0)}px`)
      }
      element.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`
      element.style.visibility = isNode || (inside && (name !== 'pin' || pinShown)) ? '' : 'hidden'
    }
  }

  // ---------- loop ----------

  function aim() {
    const { x, y, z, yaw, pitch, distance } = rig.view
    // Keep the same width of city on tall screens.
    const aspect = clear.width / Math.max(1, clear.height)
    const reach = distance * Math.max(1, 1.42 / aspect)
    const flat = Math.cos(pitch) * reach
    camera.position.set(
      x + Math.sin(yaw) * flat,
      y + Math.sin(pitch) * reach,
      z + Math.cos(yaw) * flat,
    )
    camera.lookAt(x, y, z)
    // The clear area sees the full field of view, the covered margins see a little more.
    camera.aspect = aspect
    camera.setViewOffset(
      clear.width,
      clear.height,
      -clear.left,
      -clear.top,
      size.width,
      size.height,
    )
  }

  let request = 0
  let previous = 0
  let slowest = 0
  let measured: number[] = []

  function frame(now: number) {
    request = requestAnimationFrame(frame)
    const gap = now - previous
    // Displays of 90 Hz and up draw every second picture. 60 and 75 Hz draw them all.
    if (gap < 11.5) return
    previous = now
    if (!state || !visible || document.hidden) return
    const dt = Math.min(0.1, gap / 1000)
    clock += dt
    const { still, calm } = state
    if (!still && !calm) {
      drift += dt
      scenery.drift(drift)
      dirty = true
    }
    if (flow && !settled) {
      flow.update(clock, dt)
      drawRequests()
      const active = flow
      arena.seats((id) => active.answer(id, clock))
      settled = flow.settled(clock)
      dirty = true
    }
    movePin()
    if (follow && pinShown)
      rig.moveTo({ x: pinAt.x, y: 0.8, z: pinAt.z, distance: 21, pitch: 0.55 }, 3.4)
    if (still) {
      const before = JSON.stringify(rig.view)
      rig.jump()
      if (JSON.stringify(rig.view) !== before) dirty = true
    } else if (rig.update(dt)) dirty = true
    if (parts.animate(clock, dt, still)) {
      renderer.shadowMap.needsUpdate = true
      dirty = true
    }
    if (show.update(clock)) dirty = true
    if (!still) dirty = true
    if (!dirty) return
    dirty = false

    const bob = still ? 0 : Math.sin(clock * 3.2) * 0.08
    for (const mesh of [pinRing, pinTip, pinBeam]) mesh.visible = pinShown
    pinRing.position.set(pinAt.x, Math.max(0.12, pinAt.y - 0.15), pinAt.z)
    pinTip.position.set(pinAt.x, pinAt.y + 0.75 + bob, pinAt.z)
    pinTip.rotation.y = still ? 0 : clock
    pinBeam.position.set(pinAt.x, pinAt.y + 1.1, pinAt.z)

    aim()
    camera.updateMatrixWorld()
    renderer.render(scene, camera)
    moveLabels()
    watch(gap)
  }

  function watch(gap: number) {
    if (gap < 1000) {
      measured.push(gap)
      slowest = Math.max(slowest, gap)
    }
    if (measured.length >= 60) {
      const sorted = measured.sort((a, b) => a - b)
      canvas.dataset.frameMs = (sorted[30] ?? 0).toFixed(1)
      canvas.dataset.slowestMs = slowest.toFixed(1)
      canvas.dataset.calls = String(renderer.info.render.calls)
      canvas.dataset.triangles = String(renderer.info.render.triangles)
      measured = []
      slowest = 0
    }
    if (choice !== 'auto') return
    const change = governor.sample(gap)
    if (change === 'struggling') events.struggling()
    else if (change) applyTier(change)
  }

  // ---------- pointer ----------

  const pointers = new Map<number, { x: number; y: number }>()
  let travelled = 0
  let turning = false
  let pinch = { distance: 0, angle: 0 }

  function stopFollow() {
    if (!follow) return
    follow = false
    events.follow(false)
  }

  const spread = () => {
    const [a, b] = [...pointers.values()]
    if (!a || !b) return { distance: 0, angle: 0 }
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), angle: Math.atan2(b.y - a.y, b.x - a.x) }
  }

  function down(event: PointerEvent) {
    canvas.setPointerCapture?.(event.pointerId)
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointers.size === 1) travelled = 0
    turning = event.button === 2 || event.shiftKey || event.ctrlKey
    pinch = spread()
  }

  function move(event: PointerEvent) {
    const last = pointers.get(event.pointerId)
    if (!last) return hover(event)
    const dx = event.clientX - last.x
    const dy = event.clientY - last.y
    last.x = event.clientX
    last.y = event.clientY
    travelled += Math.abs(dx) + Math.abs(dy)
    if (travelled < 6) return
    stopFollow()
    if (pointers.size === 1) {
      if (turning) rig.turn(-dx * 0.006, dy * 0.004)
      else rig.pan(dx, dy, clear.height)
    } else {
      const next = spread()
      if (pinch.distance) rig.zoom(pinch.distance / Math.max(1, next.distance))
      const twist = Math.atan2(
        Math.sin(next.angle - pinch.angle),
        Math.cos(next.angle - pinch.angle),
      )
      rig.turn(twist)
      rig.pan(dx / 2, dy / 2, clear.height)
      pinch = next
    }
  }

  function up(event: PointerEvent) {
    const known = pointers.delete(event.pointerId)
    pinch = spread()
    if (known && event.type === 'pointerup' && travelled < 6 && pointers.size === 0) choose(event)
  }

  const ray = new Vector3()
  /** What lies under a screen point: a component, a free plot or one waiting request. */
  function pick(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect()
    ray
      .set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        1 - ((event.clientY - bounds.top) / bounds.height) * 2,
        0.5,
      )
      .unproject(camera)
      .sub(camera.position)
      .normalize()
    if (!state) return null
    const from = camera.position
    const blocks: { hit: number; result: { node: NodeId } | { tool: Upgrade } }[] = []
    const test = (
      at: Vec,
      half: number,
      height: number,
      result: { node: NodeId } | { tool: Upgrade },
    ) => {
      const hit = slab(from, ray, at, half, height)
      if (hit !== null) blocks.push({ hit, result })
    }
    const { model } = state
    test(nodeAt.gateway, 3.9, 4, { node: 'gateway' })
    test(nodeAt.api, 2.1, 4.9, { node: 'api' })
    test(nodeAt.database, 2.5, 5, { node: 'database' })
    const built = {
      api: model.apiUnits === 2,
      cache: model.cache !== 'none',
      database: model.databaseUpgraded,
    }
    for (const tool of ['api', 'cache', 'database'] as const)
      test(padAt[tool], PAD / 2, built[tool] ? 3 : 0.2, built[tool] ? { node: tool } : { tool })
    blocks.sort((a, b) => a.hit - b.hit)
    const first = blocks[0]
    if (first) return first.result
    // The line of requests, at cube height.
    if (flow && ray.y < 0) {
      const t = (0.35 - from.y) / ray.y
      const [x, z] = [from.x + ray.x * t, from.z + ray.z * t]
      let best = 0.36
      let request = 0
      for (let id = 1; id <= (state.frame?.arrivals ?? 0); id++) {
        if (!flow.place(id, clock, spot) || spot.phase !== 'waiting') continue
        const far = Math.hypot(spot.x - x, spot.z - z)
        if (far < best) {
          best = far
          request = id
        }
      }
      if (request) return { request }
    }
    return null
  }

  function choose(event: PointerEvent) {
    const hit = pick(event)
    if (!hit) return
    if ('node' in hit) events.node(hit.node)
    else if ('tool' in hit) events.plot(hit.tool)
    else events.request(hit.request)
  }

  function hover(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    canvas.style.cursor = pick(event) ? 'pointer' : 'grab'
  }

  function wheel(event: WheelEvent) {
    event.preventDefault()
    // A page of lines and a trackpad pixel stream should zoom alike.
    const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
    rig.zoom(Math.exp(Math.max(-90, Math.min(90, step)) * 0.0022))
  }

  const lost = (event: Event) => {
    event.preventDefault()
    events.lost()
  }
  const menu = (event: Event) => event.preventDefault()
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', up)
  canvas.addEventListener('wheel', wheel, { passive: false })
  canvas.addEventListener('contextmenu', menu)
  canvas.addEventListener('webglcontextlost', lost)

  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true
  })
  watcher.observe(canvas)

  setQuality('auto')
  scenery.drift(drift)
  aim()
  // Compile hidden parts now, so the first upgrade does not stall a frame.
  renderer.compile(scene, camera)
  request = requestAnimationFrame(frame)

  return {
    anchor(name: Anchor, element: HTMLElement | null) {
      if (element) anchors.set(name, element)
      else anchors.delete(name)
      dirty = true
    },

    update(next: CityState) {
      const before = state
      state = next
      if (next.run !== before?.run) {
        flow = next.run && new Flow(next.run)
        if (flow && next.cursor > 1) flow.show(next.cursor, clock, null)
      }
      if (flow) flow.show(next.cursor, clock, next.still ? null : paceFor(next.playing, next.speed))
      if (next.run !== before?.run || next.cursor !== before?.cursor) settled = false
      if (!flow) {
        drawRequests()
        arena.seats(() => 0)
        settled = true
      }
      arena.score(next.frame?.correct ?? null, RULES.ticks * RULES.gateway)
      const { frame: shown, previous: earlier } = next
      const pending = shown?.pending ?? 0
      const changed = parts.look({
        model: next.model,
        placing: next.placing,
        editable: next.editable,
        selected: next.selected,
        growing: shown !== null && pending > (earlier?.pending ?? 0),
        heat: Math.min(1, pending / 600),
        staleSeen: (shown?.incorrect ?? 0) > 0,
        missed: shown?.tick === RULES.ticks && !next.model.gateOpen,
        reward: next.reward,
      })
      if (changed) renderer.shadowMap.needsUpdate = true
      arena.power(next.model.gateOpen ? 1 : 0)
      if (next.model.gateOpen && gateWasOpen === false && !next.still) {
        show.start(clock)
        stopFollow()
        rig.moveTo({ x: 0, y: 1, z: -11, distance: 52, pitch: 0.4 }, 1.6)
      }
      if (!next.model.gateOpen) show.stop()
      gateWasOpen = next.model.gateOpen
      if (next.selected && next.selected !== before?.selected) {
        stopFollow()
        rig.moveTo(inspectView[next.selected])
      }
      dirty = true
    },

    /** Canvas size, and the part of it that panels leave clear. */
    resize(width: number, height: number, area: typeof clear) {
      size.width = Math.max(1, width)
      size.height = Math.max(1, height)
      clear = { ...area, width: Math.max(1, area.width), height: Math.max(1, area.height) }
      renderer.setSize(size.width, size.height, false)
      dirty = true
    },

    setQuality,

    camera: {
      overview() {
        stopFollow()
        rig.overview()
      },
      follow(on: boolean) {
        follow = on
      },
      zoom: (factor: number) => rig.zoom(factor),
      turn(angle: number) {
        rig.moveTo({ yaw: rig.goal.yaw + angle }, 6)
      },
      nudge(dx: number, dy: number) {
        stopFollow()
        rig.pan(dx, dy, clear.height)
      },
    },

    dispose() {
      cancelAnimationFrame(request)
      watcher.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('wheel', wheel)
      canvas.removeEventListener('contextmenu', menu)
      canvas.removeEventListener('webglcontextlost', lost)
      scene.traverse((thing) => {
        if (!('geometry' in thing || 'material' in thing)) return
        const { geometry, material } = thing as Partial<Mesh>
        geometry?.dispose()
        for (const item of [material ?? []].flat()) release(item)
      })
      sun.shadow.map?.dispose()
      glowMap.dispose()
      renderer.dispose()
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}

function release(material: Material) {
  for (const value of Object.values(material)) if (value instanceof Texture) value.dispose()
  material.dispose()
}

/** Distance along a ray to an upright box standing on the ground, or null. */
function slab(from: Vector3, ray: Vector3, at: Vec, half: number, height: number): number | null {
  let near = 0
  let far = Number.POSITIVE_INFINITY
  for (const [o, d, low, high] of [
    [from.x, ray.x, at.x - half, at.x + half],
    [from.y, ray.y, 0, height],
    [from.z, ray.z, at.z - half, at.z + half],
  ] as const) {
    const a = (low - o) / (d || 1e-9)
    const b = (high - o) / (d || 1e-9)
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
  }
  return near <= far ? near : null
}

/** One draw call. Runs once when a passing result opens the gate. */
function fireworks() {
  const BURSTS = 9
  const SPARKS = 90
  const count = BURSTS * SPARKS
  const origin = new Float32Array(count * 3)
  const push = new Float32Array(count * 3)
  const start = new Float32Array(count)
  const color = new Float32Array(count * 3)
  const palette = ['#ffd27a', '#6ff5cf', '#ff8f7a', '#8fc7ff', '#ffffff'].map((c) => new Color(c))
  for (let i = 0; i < count; i++) {
    const burst = Math.floor(i / SPARKS)
    const side = ((burst * 5) % BURSTS) / (BURSTS - 1) - 0.5
    origin.set(
      [stadium.x + side * 30, 15 + ((burst * 7) % 5) * 1.6, stadium.z - 2 - (burst % 3) * 3],
      i * 3,
    )
    // Even points on a sphere
    const y = 1 - (2 * ((i % SPARKS) + 0.5)) / SPARKS
    const a = (i % SPARKS) * 2.39996
    const r = Math.sqrt(1 - y * y)
    const speed = 4 + (i % 4) * 0.7
    push.set([Math.cos(a) * r * speed, y * speed, Math.sin(a) * r * speed], i * 3)
    start[i] = burst * 0.42
    palette[burst % palette.length]?.toArray(color, i * 3)
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(origin, 3))
  shape.setAttribute('push', new BufferAttribute(push, 3))
  shape.setAttribute('start', new BufferAttribute(start, 1))
  shape.setAttribute('tint', new BufferAttribute(color, 3))
  const age = { value: 0 }
  const material = new ShaderMaterial({
    ...additive,
    uniforms: { age },
    vertexShader: `attribute vec3 push; attribute float start; attribute vec3 tint; uniform float age; varying vec4 vTint;
      void main() { float t = age - start; float life = clamp(t / 1.7, 0.0, 1.0);
        vec3 p = position + push * (1.0 - exp(-2.2 * max(t, 0.0))) * 0.72 - vec3(0.0, 1.1 * t * t, 0.0) * step(0.0, t);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        vTint = vec4(tint, step(0.0, t) * (1.0 - life) * (1.0 - life));
        gl_PointSize = vTint.a <= 0.0 ? 0.0 : 520.0 / -view.z;
        gl_Position = projectionMatrix * view; }`,
    fragmentShader: `varying vec4 vTint; void main() { float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vTint.rgb * vTint.a * smoothstep(0.5, 0.0, d) * 1.6, 1.0); }`,
  })
  const points = new Points(shape, material)
  points.visible = false
  points.frustumCulled = false
  let begun = 0
  return {
    points,
    start(now: number) {
      begun = now
      points.visible = true
    },
    stop() {
      points.visible = false
    },
    update(now: number): boolean {
      if (!points.visible) return false
      age.value = now - begun
      if (age.value > BURSTS * 0.42 + 2) points.visible = false
      return true
    },
  }
}
