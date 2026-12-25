// The playable components. Their look follows the design and the recorded frame, nothing else.
import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  PointLight,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Upgrade } from '../../core/tr01/contract'
import type { NodeId, SceneModel } from '../scene-model'
import { additive, drawn, glowMaterial, Paint, paintMaterial, setInstance, skin } from './kit'
import {
  along,
  type Curve,
  curves,
  type Edge,
  FANS_PER,
  fanSpot,
  nodeAt,
  PAD,
  padAt,
} from './layout'

const CYAN = new Color('#46d3f2')
const MINT = new Color('#56f0be')
const AMBER = new Color('#ff9d2e')
const HOT = new Color('#ff4f38')
const CORAL = new Color('#ff5f5a')

const steel = (color: string) =>
  new MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.62 })

/** Ground, paving and the painted waiting lanes. */
export function buildPlaza() {
  const group = new Group()
  const slabs = drawn(256, (ink, size) => {
    ink.fillStyle = '#6d6f7c'
    ink.fillRect(0, 0, size, size)
    for (let i = 0; i < 16; i++) {
      ink.fillStyle = `rgba(${i % 3 ? '20,30,60' : '190,205,240'},${0.03 + (i % 5) * 0.018})`
      ink.fillRect((i % 4) * 64, Math.floor(i / 4) * 64, 64, 64)
    }
    ink.strokeStyle = 'rgba(16,24,48,.55)'
    ink.lineWidth = 2
    for (let i = 0; i <= 4; i++) {
      ink.strokeRect(i * 64, -4, 64, size + 8)
      ink.strokeRect(-4, i * 64, size + 8, 64)
    }
  })
  slabs.repeat.set(9, 6)
  const floor = new Mesh(
    new PlaneGeometry(36, 23.6).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: slabs, roughness: 0.42, metalness: 0.08 }),
  )
  floor.position.set(-1.8, 0.03, 3)
  floor.receiveShadow = true
  const lawn = new Mesh(
    new PlaneGeometry(17, 7).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: '#2f6a43' }),
  )
  lawn.position.set(2.4, 0.045, -5.2)
  lawn.receiveShadow = true
  const lanes = new Paint()
  for (let i = 0; i < 6; i++)
    lanes.add(new BoxGeometry(9.6, 0.01, 0.05), '#93a4cc', [3.55, 0.06, 1.18 + i * 2.25])
  const paint = new Mesh(
    lanes.bake(),
    new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4 }),
  )
  const edge = new Paint()
  for (const [w, d, x, z] of [
    [36.4, 0.3, -1.8, -8.9],
    [36.4, 0.3, -1.8, 14.9],
    [0.3, 24, -19.9, 3],
    [0.3, 24, 16.3, 3],
  ] as const)
    edge.box([w, 0.24, d], '#aab2c8', [x, 0, z])
  for (const [x, z, w] of [
    [-12, 11.6, 3.4],
    [-8.2, -7, 3],
    [-13.6, -6.6, 3.2],
  ] as const) {
    edge.box([w, 0.5, 1.3], '#9b8f86', [x, 0, z])
    edge.box([w - 0.3, 0.32, 1], '#3f8a4e', [x, 0.42, z])
  }
  const border = new Mesh(edge.bake(), paintMaterial())
  border.castShadow = true
  group.add(floor, lawn, paint, border)
  return group
}

function tower(height: number, x: number, z: number, body: Paint, lights: Paint) {
  body.box([2, 0.3, 2], '#4a5268', [x, 0, z])
  body.box([1.72, height, 1.72], '#848da4', [x, 0.3, z])
  body.box([1.86, 0.16, 1.86], '#a9b1c4', [x, height + 0.3, z])
  body.box([0.9, 0.2, 0.9], '#3a4258', [x, height + 0.46, z])
  for (const [dx, dz] of [
    [-0.86, -0.86],
    [0.86, -0.86],
    [-0.86, 0.86],
    [0.86, 0.86],
  ] as const)
    body.box([0.14, height, 0.14], '#b4bccd', [x + dx, 0.3, z + dz])
  const rows = Math.floor((height - 0.7) / 0.46)
  for (let i = 0; i < rows; i++) {
    const y = 0.75 + i * 0.46
    for (const side of [0, 1, 2, 3]) {
      const a = (side * Math.PI) / 2
      const lx = x + Math.sin(a) * 0.865
      const lz = z + Math.cos(a) * 0.865
      body.box([1.42, 0.36, 0.02], '#141c2e', [lx, y - 0.1, lz], a)
      for (let n = 0; n < 5; n++) {
        const o = (n - 2) * 0.25
        // Unlit slots in a fixed pattern read as hardware, not as a meter.
        if ((i * 7 + n * 3 + side) % 6 === 0) continue
        lights.box(
          [0.17, 0.1, 0.03],
          '#ffffff',
          [
            lx + Math.cos(a) * o + Math.sin(a) * 0.015,
            y,
            lz - Math.sin(a) * o + Math.cos(a) * 0.015,
          ],
          a,
        )
      }
    }
  }
}

function drumBody(radius: number, height: number, body: Paint, x = 0, z = 0) {
  body.drum(radius * 1.12, radius * 1.16, 0.3, '#59617a', [x, 0, z], 40)
  body.drum(radius, radius, height, '#a4acbf', [x, 0.3, z], 40)
  for (let i = 0; i < 4; i++)
    body.drum(radius * 1.035, radius * 1.035, 0.12, '#c6cddb', [x, 0.3 + (i * height) / 3.2, z], 40)
  body.drum(radius * 0.94, radius * 1.04, 0.24, '#d3d9e6', [x, height + 0.3, z], 40)
  body.drum(radius * 0.42, radius * 0.46, 0.18, '#5a637c', [x, height + 0.54, z], 24)
}

const ring = (radius: number, tube: number, y: number, x = 0, z = 0) =>
  new TorusGeometry(radius, tube, 8, 48).rotateX(Math.PI / 2).translate(x, y, z)

type Unit = { group: Group; tint: MeshBasicMaterial[] }

function unit(body: Paint, metal: boolean, glow: BufferGeometry[], color: Color): Unit {
  const group = new Group()
  const solid = new Mesh(body.bake(), metal ? steel('#ffffff') : paintMaterial())
  ;(solid.material as MeshStandardMaterial).vertexColors = true
  solid.castShadow = true
  solid.receiveShadow = true
  const tint = new MeshBasicMaterial({ color, toneMapped: false })
  const light = new Mesh(mergeGeometries(glow.map((g) => (g.index ? g.toNonIndexed() : g))), tint)
  group.add(solid, light)
  return { group, tint: [tint] }
}

const strip = (paint: Paint) => {
  const shape = paint.bake()
  shape.deleteAttribute('color')
  return shape
}

function apiUnit(small: boolean) {
  const body = new Paint()
  const lights = new Paint()
  if (small) tower(3.2, 0, 0, body, lights)
  else {
    tower(4.3, -1.05, -0.35, body, lights)
    tower(4.3, 1.05, 0.45, body, lights)
    body.box([4.6, 0.12, 3.4], '#6b7590', [0, 0, 0])
  }
  return unit(body, true, [strip(lights)], CYAN.clone())
}

function cacheUnit() {
  const body = new Paint()
  body.box([3, 0.3, 3], '#56607a', [0, 0, 0])
  body.box([0.3, 2, 0.3], '#6f7a94', [0, 0.2, 0])
  const glow = [0, 1, 2].flatMap((i) => {
    const y = 0.72 + i * 0.62
    return [-1, 1].flatMap((s) => [
      new BoxGeometry(2.5, 0.07, 0.07).translate(0, y, s * 1.22),
      new BoxGeometry(0.07, 0.07, 2.5).translate(s * 1.22, y, 0),
    ])
  })
  const built = unit(body, true, glow, CYAN.clone())
  const pane = new MeshBasicMaterial({
    color: CYAN.clone(),
    opacity: 0.32,
    side: DoubleSide,
    ...additive,
  })
  for (let i = 0; i < 3; i++) {
    const tile = new Mesh(new BoxGeometry(2.42, 0.26, 2.42), pane)
    tile.position.y = 0.72 + i * 0.62
    built.group.add(tile)
  }
  built.tint.push(pane)
  return built
}

function databaseUnit(radius: number, height: number) {
  const body = new Paint()
  drumBody(radius, height, body)
  const glow = [0.2, 0.47, 0.74].map((level) =>
    ring(radius * 1.04, radius * 0.036, 0.3 + height * level),
  )
  return unit(body, true, glow, AMBER.clone())
}

function gateway(gateText: Texture) {
  const group = new Group()
  const body = new Paint()
  body.box([8, 0.16, 5.4], '#8d99b5', [0, 0, 0])
  for (const x of [-3.6, 3.6])
    for (const z of [-2.3, 2.3]) body.box([0.2, z < 0 ? 3.3 : 2.9, 0.2], '#dfe9f2', [x, 0.1, z])
  for (let i = 0; i < 6; i++) body.box([0.34, 0.82, 1], '#c7d2e2', [-2.75 + i * 1.1, 0.16, 0.6])
  const solid = new Mesh(body.bake(), paintMaterial())
  solid.castShadow = true
  solid.receiveShadow = true
  // Curved glass roof
  const curve = (u: number) => 3.15 + Math.sin(u * Math.PI) * 0.95 - u * 0.25
  const roofShape = skin(1, 18, (r, c) => {
    const u = c / 18
    return [-4.35 + u * 8.7, curve(u) + (r ? -0.35 : 0.1), r ? 3.1 : -2.9]
  })
  const glass = new MeshStandardMaterial({
    color: '#4fd6d6',
    emissive: '#1d8f96',
    emissiveIntensity: 0.75,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.55,
    side: DoubleSide,
    depthWrite: false,
  })
  const roof = new Mesh(roofShape, glass)
  const walls = new Mesh(
    mergeGeometries([
      new BoxGeometry(7.2, 2.7, 0.06).translate(0, 1.55, -2.3).toNonIndexed(),
      new BoxGeometry(0.06, 2.5, 4.6).translate(-3.6, 1.45, 0).toNonIndexed(),
    ]),
    glass,
  )
  const ribs: BufferGeometry[] = []
  for (let i = 0; i <= 6; i++) {
    const u = i / 6
    const x = -4.35 + u * 8.7
    ribs.push(new BoxGeometry(0.07, 0.07, 6).rotateX(0.075).translate(x, curve(u) - 0.1, 0.1))
  }
  for (const [z, drop] of [
    [-2.9, 0.1],
    [3.1, -0.35],
  ] as const)
    ribs.push(
      new TubeGeometry(
        new CatmullRomCurve3(
          Array.from(
            { length: 13 },
            (_, i) => new Vector3(-4.35 + (i / 12) * 8.7, curve(i / 12) + drop, z),
          ),
        ),
        36,
        0.07,
        5,
      ),
    )
  const frame = new Mesh(
    mergeGeometries(ribs),
    new MeshBasicMaterial({ color: '#a6fff0', toneMapped: false }),
  )
  const arms = new MeshBasicMaterial({ color: AMBER.clone(), toneMapped: false })
  const bars = new InstancedMesh(new BoxGeometry(0.72, 0.07, 0.07).translate(0.36, 0, 0), arms, 5)
  const sign = new Mesh(
    new PlaneGeometry(3.3, 0.72),
    new MeshBasicMaterial({
      map: gateText,
      transparent: true,
      toneMapped: false,
      side: DoubleSide,
    }),
  )
  sign.position.set(0, 2.5, 3.27)
  const board = new Mesh(
    new BoxGeometry(3.7, 0.86, 0.12),
    new MeshLambertMaterial({ color: '#0d1a30' }),
  )
  board.position.set(0, 2.5, 3.18)
  group.add(solid, walls, roof, frame, bars, board, sign)
  let last = -1
  return {
    group,
    sign: sign.material,
    /** 0 is shut, 1 is raised. */
    open(level: number) {
      if (level === last) return
      last = level
      for (let i = 0; i < 5; i++) {
        bars.setMatrixAt(
          i,
          new Mesh().matrix.makeRotationZ(level * 1.35).setPosition(-2.55 + i * 1.1, 0.78, 0.7),
        )
      }
      bars.instanceMatrix.needsUpdate = true
      arms.color.copy(AMBER).lerp(MINT, level)
    },
  }
}

const tube = (curve: Curve, from = 0, to = 1) => {
  const points = Array.from({ length: 17 }, (_, i) => {
    const p = along(curve, from + ((to - from) * i) / 16, { x: 0, y: 0, z: 0 })
    return new Vector3(p.x, p.y, p.z)
  })
  return new TubeGeometry(new CatmullRomCurve3(points), 40, 0.085, 7)
}

function cable(edge: Edge) {
  const core = new MeshBasicMaterial({ color: CYAN.clone(), toneMapped: false })
  const whole = new Mesh(tube(curves[edge]), core)
  const pieces: BufferGeometry[] = []
  for (let i = 0; i < 5; i++) pieces.push(tube(curves[edge], i * 0.21, i * 0.21 + 0.11))
  const broken = new Mesh(mergeGeometries(pieces), new MeshBasicMaterial({ color: '#7d89a6' }))
  const group = new Group()
  group.add(whole, broken)
  return {
    group,
    set(link: 'live' | 'broken' | 'none', color: Color) {
      whole.visible = link === 'live'
      broken.visible = link === 'broken'
      core.color.copy(color)
    },
  }
}

function dashedPad() {
  const pieces: BufferGeometry[] = []
  const half = PAD / 2
  for (let i = 0; i < 6; i++) {
    const o = -half + (i + 0.5) * (PAD / 6)
    for (const s of [-1, 1]) {
      pieces.push(new BoxGeometry(PAD / 10, 0.04, 0.1).translate(o, 0, s * half))
      pieces.push(new BoxGeometry(0.1, 0.04, PAD / 10).translate(s * half, 0, o))
    }
  }
  pieces.push(new BoxGeometry(0.95, 0.05, 0.15), new BoxGeometry(0.15, 0.05, 0.95))
  return mergeGeometries(pieces)
}

/** Everything that can be drawn on a plot, placed at that plot. */
function plots() {
  const group = new Group()
  const units: Record<Upgrade, Unit> = {
    api: apiUnit(true),
    cache: cacheUnit(),
    database: databaseUnit(1.45, 2.9),
  }
  const shape = dashedPad()
  const make = (tool: Upgrade) => {
    const { x, z } = padAt[tool]
    const line = new MeshBasicMaterial({
      color: MINT.clone(),
      transparent: true,
      opacity: 0.6,
      toneMapped: false,
    })
    const fill = new MeshBasicMaterial({
      color: '#1d8a64',
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    })
    const pad = new Group()
    const plate = new Mesh(new PlaneGeometry(PAD, PAD).rotateX(-Math.PI / 2), fill)
    pad.add(new Mesh(shape, line), plate)
    pad.position.set(x, 0.1, z)
    const built = units[tool].group
    built.position.set(x, 0, z)
    const ghost = built.clone()
    const veil = new MeshBasicMaterial({ color: MINT.clone(), opacity: 0.3, ...additive })
    ghost.traverse((child) => {
      if (child instanceof Mesh) {
        child.material = veil
        child.castShadow = false
      }
    })
    group.add(pad, built, ghost)
    return { pad, line, fill, built, ghost, rise: 1 }
  }
  return {
    group,
    units,
    plot: { api: make('api'), cache: make('cache'), database: make('database') },
  }
}

export type Look = {
  model: SceneModel
  placing: Upgrade | null
  editable: boolean
  selected: NodeId | null
  /** Recorded state at the shown tick. */
  growing: boolean
  heat: number
  staleSeen: boolean
  missed: boolean
  reward: boolean
}

export function buildParts(glowMap: Texture) {
  const group = new Group()
  const place = (thing: Group, node: NodeId) => {
    const { x, z } = nodeAt[node]
    thing.position.set(x, 0, z)
    group.add(thing)
  }
  const signMap = drawn(
    512,
    (ink) => {
      ink.font = '700 92px "DIN Alternate", "Bahnschrift", system-ui, sans-serif'
      ink.textAlign = 'center'
      ink.fillStyle = '#ffffff'
      ink.fillText('GATE 4', 256, 88)
    },
    112,
  )
  const gate = gateway(signMap)
  place(gate.group, 'gateway')
  const api = apiUnit(false)
  place(api.group, 'api')
  const database = databaseUnit(2.5, 4.2)
  place(database.group, 'database')
  const lots = plots()
  group.add(lots.group)
  const cables = { entry: cable('entry'), cache: cable('cache'), database: cable('database') }
  for (const c of Object.values(cables)) group.add(c.group)

  // Selection ring
  const halo = new Mesh(
    new RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: MINT.clone(),
      transparent: true,
      opacity: 0.9,
      side: DoubleSide,
      toneMapped: false,
    }),
  )
  halo.position.y = 0.09
  group.add(halo)

  // Overload sign above the database and a cross above a cache that gave old answers
  const badge = (draw: (ink: CanvasRenderingContext2D) => void) => {
    const sprite = new Sprite(
      new SpriteMaterial({
        map: drawn(128, draw),
        transparent: true,
        toneMapped: false,
        depthTest: false,
      }),
    )
    sprite.renderOrder = 5
    group.add(sprite)
    return sprite
  }
  const alarm = badge((ink) => {
    ink.fillStyle = '#ffb449'
    ink.strokeStyle = '#2a1700'
    ink.lineWidth = 8
    ink.lineJoin = 'round'
    ink.beginPath()
    ink.moveTo(64, 14)
    ink.lineTo(118, 108)
    ink.lineTo(10, 108)
    ink.closePath()
    ink.fill()
    ink.stroke()
    ink.fillStyle = '#2a1700'
    ink.fillRect(57, 44, 14, 34)
    ink.fillRect(57, 86, 14, 13)
  })
  const cross = badge((ink) => {
    ink.fillStyle = '#ff736e'
    ink.beginPath()
    ink.arc(64, 64, 52, 0, Math.PI * 2)
    ink.fill()
    ink.strokeStyle = '#2b0503'
    ink.lineWidth = 14
    ink.beginPath()
    ink.moveTo(42, 42)
    ink.lineTo(86, 86)
    ink.moveTo(86, 42)
    ink.lineTo(42, 86)
    ink.stroke()
  })

  // Fans outside the gate, one per twelve waiting requests
  const people = new Paint()
    .drum(0.12, 0.16, 0.52, '#ffffff', [0, 0.24, 0], 7)
    .box([0.18, 0.3, 0.14], '#8c93ad', [0, 0, 0])
    .add(new OctahedronGeometry(0.13, 1), '#b98a66', [0, 0.9, 0])
  const fans = new InstancedMesh(people.bake(), paintMaterial(), 50)
  const shirts = ['#4b8fe0', '#e8803c', '#f1f1ee', '#c94f63', '#45a37a', '#ebc14a']
  const spot = { x: 0, y: 0, z: 0 }
  for (let i = 0; i < 50; i++) {
    fanSpot(i, spot)
    setInstance(fans, i, [spot.x, 0.05, spot.z], 1.25 + (i % 3) * 0.06, i)
    fans.setColorAt(i, new Color(shirts[i % shirts.length]))
  }
  fans.castShadow = true
  group.add(fans)

  // Saved reward: a lit garland on the gate roof
  const bulbs = new Paint()
  for (let i = 0; i < 22; i++) {
    const u = i / 21
    bulbs.add(new OctahedronGeometry(0.11, 0), i % 2 ? '#ffd27a' : '#7affd6', [
      -4.3 + u * 8.6,
      3.05 + Math.sin(u * Math.PI) * 0.95 - u * 0.25 - Math.abs(Math.sin(u * Math.PI * 5)) * 0.28,
      3.18,
    ])
  }
  const garland = new Mesh(bulbs.bake(), glowMaterial())
  gate.group.add(garland)

  const lamps = [
    [nodeAt.gateway.x, 2.1, nodeAt.gateway.z + 1, '#6ff5ea', 26, 11],
    [nodeAt.api.x - 1.8, 2.4, nodeAt.api.z + 2.9, '#58d8ff', 15, 5.5],
    [nodeAt.database.x - 2.6, 2.4, nodeAt.database.z + 3.4, '#ffa03c', 46, 13],
  ].map(([x, y, z, color, power, reach]) => {
    const light = new PointLight(color as string, power as number, reach as number, 1.8)
    light.position.set(x as number, y as number, z as number)
    group.add(light)
    return light
  })
  const heatPool = new Mesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: glowMap, color: '#c25a12', ...additive }),
  )
  heatPool.position.set(4.2, 0.12, 5.6)
  group.add(heatPool)

  const tone = new Color()
  let gateLevel = 0
  let last: Look | null = null

  return {
    group,
    lamps(on: boolean) {
      for (const lamp of lamps) lamp.visible = on
    },
    /** Applies discrete state. Returns true when shadows need a new pass. */
    look(next: Look): boolean {
      const { model } = next
      const before = last?.model
      const built: Record<Upgrade, boolean> = {
        api: model.apiUnits === 2,
        cache: model.cache !== 'none',
        database: model.databaseUpgraded,
      }
      for (const tool of ['api', 'cache', 'database'] as const) {
        const plot = lots.plot[tool]
        const aimed = next.placing === tool && !built[tool]
        if (built[tool] && !plot.built.visible && last) plot.rise = 0
        plot.built.visible = built[tool]
        plot.ghost.visible = aimed
        plot.pad.visible = !built[tool]
        plot.line.opacity = aimed ? 1 : next.editable && !next.placing ? 0.6 : 0.22
        plot.fill.opacity = aimed ? 0.45 : 0.16
      }
      const unsafe = model.cache === 'all' || model.cache === 'live'
      const jam = next.heat > 0
      cables.entry.set('live', CYAN)
      cables.cache.set(model.cache === 'none' ? 'none' : 'live', unsafe ? CORAL : CYAN)
      cables.database.set(model.databaseLinked ? 'live' : 'broken', jam ? AMBER : CYAN)
      for (const material of lots.units.cache.tint) material.color.copy(unsafe ? CORAL : CYAN)
      cross.visible = next.staleSeen
      cross.position.set(padAt.cache.x, 3.7, padAt.cache.z)
      cross.scale.setScalar(1.1)
      fans.count = model.queue ? Math.min(50, Math.ceil(model.queue.total / FANS_PER)) : 0
      gate.sign.color.set(model.gateOpen ? '#7dffd2' : next.missed ? '#ff9a6b' : '#ffd9a0')
      garland.visible = next.reward
      const target = next.selected
      halo.visible = target !== null
      if (target) {
        const { x, z } = nodeAt[target]
        halo.position.x = x
        halo.position.z = z
        halo.scale.setScalar({ gateway: 5.1, api: 3.3, cache: 2.6, database: 3.4 }[target])
      }
      const changed =
        !before ||
        before.apiUnits !== model.apiUnits ||
        before.cache !== model.cache ||
        before.databaseUpgraded !== model.databaseUpgraded
      last = next
      return changed
    },
    /** Eases visible levels towards the recorded ones. */
    animate(time: number, dt: number, still: boolean): boolean {
      if (!last) return false
      const { model, heat, growing } = last
      const goal = model.gateOpen ? 1 : 0
      gateLevel =
        still || Math.abs(goal - gateLevel) < 0.005
          ? goal
          : gateLevel + (goal - gateLevel) * (1 - Math.exp(-5 * dt))
      gate.open(gateLevel)
      let rising = false
      for (const tool of ['api', 'cache', 'database'] as const) {
        const plot = lots.plot[tool]
        if (plot.rise < 1) {
          plot.rise = still ? 1 : Math.min(1, plot.rise + dt * 1.9)
          rising = plot.rise < 1
          const t = 1 - (1 - plot.rise) ** 3
          plot.built.position.y = (1 - t) * 3.2
          plot.built.scale.setScalar(0.7 + 0.3 * t)
        }
        plot.pad.scale.setScalar(
          last.placing === tool && !still ? 1 + Math.sin(time * 5) * 0.025 : 1,
        )
      }
      // The rings pulse only while the line is still growing.
      const pulse = growing && !still ? 0.82 + Math.sin(time * 6) * 0.18 : 1
      tone
        .copy(AMBER)
        .lerp(HOT, Math.min(1, heat * 1.4))
        .multiplyScalar(pulse)
      for (const material of [...database.tint, ...lots.units.database.tint])
        material.color.copy(tone)
      heatPool.visible = heat > 0
      heatPool.scale.setScalar(10 + heat * 14)
      heatPool.material.color.set('#c25a12').multiplyScalar(heat)
      alarm.visible = heat > 0
      alarm.position.set(
        nodeAt.database.x + 3.3,
        4.4 + (still ? 0 : Math.sin(time * 2.4) * 0.12),
        nodeAt.database.z,
      )
      alarm.scale.setScalar(growing ? 1.25 : 0.95)
      const api$ = model.queue ? 1 : 0.75
      for (const material of [...api.tint, ...lots.units.api.tint])
        material.color.copy(CYAN).multiplyScalar(api$)
      return rising || gateLevel !== goal
    },
  }
}
export type Parts = ReturnType<typeof buildParts>
