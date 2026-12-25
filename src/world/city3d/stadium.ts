// The cricket ground. Every seat belongs to one recorded request and lights when it is answered.
import {
  BoxGeometry,
  type CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  PointLight,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three'
import {
  additive,
  drawn,
  glowMaterial,
  Paint,
  type Place,
  paintMaterial,
  setInstance,
  skin,
} from './kit'
import { SEATS, seatSpot, stadium } from './layout'

const { x: CX, z: CZ, rx: RX, rz: RZ } = stadium
const TOTAL = SEATS.rows * SEATS.columns

const EMPTY = new Color('#22386e')
const SERVED = new Color('#7fd0ff')
const STALE = new Color('#ff5a55')

/** A band swept around the bowl. Each profile point is [share of radius, height]. */
const band = (profile: readonly (readonly [number, number])[], columns = 96) =>
  skin(profile.length - 1, columns, (r, c) => {
    const a = (c / columns) * Math.PI * 2
    const [share, y] = profile[r] ?? [1, 0]
    return [CX + Math.cos(a) * RX * share, y, CZ + Math.sin(a) * RZ * share]
  })

export type Stadium = {
  group: Group
  /** Paints seats from request answers. Returns true when something changed. */
  seats: (answer: (id: number) => 0 | 1 | 2) => boolean
  score: (correct: number | null, total: number) => void
  /** 0 is match-night idle, 1 is the opened gate. */
  power: (level: number) => void
  lamps: (on: boolean) => void
  players: (on: boolean) => void
}

export function buildStadium(glowMap: Texture): Stadium {
  const group = new Group()
  // A shallower bowl shows more of the field from the usual camera.
  group.scale.y = 0.82

  const turf = drawn(512, (ink, size) => {
    for (let i = 0; i < 14; i++) {
      ink.fillStyle = i % 2 ? '#4fae3f' : '#61c14a'
      ink.fillRect((i * size) / 14, 0, size / 14 + 1, size)
    }
    ink.strokeStyle = '#f4fff0'
    ink.lineWidth = 4
    ink.beginPath()
    ink.arc(size / 2, size / 2, size * 0.455, 0, Math.PI * 2)
    ink.stroke()
    ink.setLineDash([10, 12])
    ink.lineWidth = 2.5
    ink.beginPath()
    ink.arc(size / 2, size / 2, size * 0.25, 0, Math.PI * 2)
    ink.stroke()
    ink.fillStyle = '#d9bd84'
    ink.fillRect(size * 0.41, size * 0.465, size * 0.18, size * 0.07)
  })
  const field = new Mesh(
    new CircleGeometry(1, 72).rotateX(-Math.PI / 2).scale(RX * 0.64, 1, RZ * 0.64),
    new MeshBasicMaterial({ map: turf, color: '#c4d6b0' }),
  )
  field.position.set(CX, 0.35, CZ)
  group.add(field)

  const paint = new Paint()
  const glow = new Paint()
  // Terraces, concourse, outer wall
  paint.add(
    band([
      [0.64, 0.35],
      [0.65, 0.72],
      [0.79, 1.85],
      [0.8, 2.5],
    ]),
    '#2c3f6d',
  )
  paint.add(
    band([
      [0.8, 2.5],
      [0.945, 3.75],
      [1.0, 3.8],
      [1.0, 0],
    ]),
    '#33487a',
  )
  paint.add(
    band([
      [1.0, 3.8],
      [1.05, 3.8],
      [1.05, 3.3],
      [1.0, 3.3],
    ]),
    '#d9cdb8',
  )
  paint.add(
    band([
      [1.0, 1.9],
      [1.04, 1.9],
      [1.04, 1.6],
      [1.0, 1.6],
    ]),
    '#b9ad9c',
  )
  // Advertising boards without any brand, and lit concourses between the ribs.
  glow.add(
    band([
      [0.645, 0.36],
      [0.645, 0.62],
    ]),
    '#7fb4e8',
  )
  glow.add(
    band([
      [0.803, 2.12],
      [0.803, 2.4],
    ]),
    '#ffcf8a',
  )
  glow.add(
    band([
      [1.002, 0.35],
      [1.002, 1.5],
    ]),
    '#a5662c',
  )
  glow.add(
    band([
      [1.002, 2.05],
      [1.002, 3.1],
    ]),
    '#c27a34',
  )
  const ribs = 44
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2
    const at: Place = [CX + Math.cos(a) * RX * 1.035, 0, CZ + Math.sin(a) * RZ * 1.035]
    paint.box([0.3, 4.4, 0.42], '#cfc3b2', at, -a)
  }
  // Tensile canopy, one peak per bay
  const peaks = 26
  const canopy = skin(5, peaks * 6, (r, c) => {
    const a = (c / (peaks * 6)) * Math.PI * 2
    const t = r / 5
    const wave = Math.abs(Math.sin((a * peaks) / 2))
    const share = 0.83 + t * 0.29 + (t === 1 ? 0.018 * wave : 0)
    const y =
      5.5 -
      t * 0.35 -
      Math.sin(Math.PI * t) * 0.3 +
      (1 - wave) * 0.55 * Math.sin(Math.PI * (0.2 + t * 0.7))
    return [CX + Math.cos(a) * RX * share, y, CZ + Math.sin(a) * RZ * share]
  })
  const roof = new Mesh(
    canopy,
    new MeshLambertMaterial({
      color: '#f3ead9',
      emissive: '#8a5526',
      emissiveIntensity: 0.5,
      side: DoubleSide,
    }),
  )
  roof.castShadow = true
  group.add(roof)
  for (let i = 0; i < peaks; i++) {
    const a = (i / peaks) * Math.PI * 2
    const at = (share: number, y: number): Place => [
      CX + Math.cos(a) * RX * share,
      y,
      CZ + Math.sin(a) * RZ * share,
    ]
    paint.add(new CylinderGeometry(0.05, 0.07, 2.6, 5), '#e9e2d4', at(1.02, 5.1))
    paint.add(new ConeGeometry(0.07, 0.6, 5), '#ffffff', at(1.02, 6.6))
  }

  // Floodlight towers
  const heads: Place[] = [
    [CX - 13.6, 11.4, CZ - 5.4],
    [CX - 5.4, 12.2, CZ - 11.4],
    [CX + 8.4, 12.2, CZ - 11],
    [CX + 14.6, 11.4, CZ - 4.4],
  ]
  const halos: Sprite[] = []
  const beams = new MeshBasicMaterial({
    color: '#ffe3ae',
    opacity: 0.05,
    side: DoubleSide,
    ...additive,
  })
  for (const [x, y, z] of heads) {
    const turn = Math.atan2(CX - x, CZ - z)
    paint.drum(0.13, 0.26, y, '#aeb6cc', [x, 0, z], 8)
    paint.add(new BoxGeometry(2.3, 1.5, 0.22), '#8e97b0', [x, y + 0.5, z], [0.42, turn, 0])
    for (let i = 0; i < 12; i++) {
      const px = ((i % 4) - 1.5) * 0.52
      const py = (Math.floor(i / 4) - 1) * 0.44
      glow.add(new BoxGeometry(0.36, 0.3, 0.1), '#fff4d4', [
        x + Math.cos(turn) * px + Math.sin(turn) * (0.16 - py * 0.42),
        y + 0.5 + py * 0.9,
        z - Math.sin(turn) * px + Math.cos(turn) * (0.16 - py * 0.42),
      ])
    }
    const halo = new Sprite(new SpriteMaterial({ map: glowMap, color: '#ffd9a0', ...additive }))
    halo.position.set(x + Math.sin(turn) * 0.4, y + 0.5, z + Math.cos(turn) * 0.4)
    halos.push(halo)
    group.add(halo)
    const reach = Math.hypot(CX - x, y, CZ - z)
    const beam = new Mesh(
      new CylinderGeometry(0.8, 5, reach, 20, 1, true).translate(0, -reach / 2, 0),
      beams,
    )
    beam.position.set(x, y + 0.4, z)
    const tilt = Math.acos(y / reach)
    beam.rotation.set(0, turn, 0)
    beam.rotateX(-tilt)
    group.add(beam)
  }

  // Players stand still. They are not a counter.
  const players = new InstancedMesh(
    new CylinderGeometry(0.07, 0.1, 0.42, 6),
    new MeshBasicMaterial({ color: '#ffffff' }),
    13,
  )
  const slots = [
    [0.02, 0],
    [-0.06, 0.02],
    [0.2, 0.12],
    [-0.3, 0.2],
    [0.35, -0.2],
    [-0.1, -0.32],
    [0.12, 0.36],
    [-0.42, -0.1],
    [0.46, 0.08],
    [0, 0.2],
    [-0.2, -0.18],
    [0.28, -0.36],
    [-0.12, 0.05],
  ]
  slots.forEach(([dx = 0, dz = 0], i) => {
    setInstance(players, i, [CX + dx * RX, 0.58, CZ + dz * RZ])
  })
  group.add(players)

  const solid = new Mesh(paint.bake(), paintMaterial())
  ;(solid.material as MeshLambertMaterial).side = DoubleSide
  solid.castShadow = true
  const lit = new Mesh(glow.bake(), glowMaterial())
  ;(lit.material as MeshBasicMaterial).side = DoubleSide
  group.add(solid, lit)

  // One seat per request
  const seats = new InstancedMesh(
    new BoxGeometry(0.42, 0.24, 0.24),
    new MeshBasicMaterial({ toneMapped: false }),
    TOTAL,
  )
  const seat = { x: 0, y: 0, z: 0, angle: 0 }
  for (let id = 1; id <= TOTAL; id++) {
    seatSpot(id, seat)
    setInstance(seats, id - 1, [seat.x, seat.y, seat.z], 1, Math.PI / 2 - seat.angle)
    seats.setColorAt(id - 1, EMPTY)
  }
  group.add(seats)
  const painted = new Uint8Array(TOTAL + 1)

  // Scoreboard with the recorded number of correct answers
  let board: CanvasTexture | null = null
  const boardMesh = new Mesh(
    new PlaneGeometry(4.6, 1.9),
    new MeshBasicMaterial({ toneMapped: false }),
  )
  boardMesh.position.set(CX, 5.35, CZ - RZ * 0.82)
  const frame = new Mesh(
    new BoxGeometry(4.9, 2.2, 0.2),
    new MeshLambertMaterial({ color: '#10182c' }),
  )
  frame.position.copy(boardMesh.position).setZ(boardMesh.position.z - 0.14)
  group.add(boardMesh, frame)
  let shown = ''

  const flood = new PointLight('#ffe2b0', 420, 34, 2)
  flood.position.set(CX, 9, CZ + 1)
  group.add(flood)

  return {
    group,
    seats(answer) {
      let changed = false
      for (let id = 1; id <= TOTAL; id++) {
        const next = answer(id)
        if (painted[id] === next) continue
        painted[id] = next
        seats.setColorAt(id - 1, next === 0 ? EMPTY : next === 1 ? SERVED : STALE)
        changed = true
      }
      if (changed && seats.instanceColor) seats.instanceColor.needsUpdate = true
      return changed
    },
    score(correct, total) {
      const text = correct === null ? '–' : `${correct}`
      if (text === shown) return
      shown = text
      const next = drawn(
        256,
        (ink) => {
          ink.fillStyle = '#0b1a3a'
          ink.fillRect(0, 0, 256, 106)
          ink.textAlign = 'center'
          ink.fillStyle = '#8ff0cf'
          ink.font = '700 58px "DIN Alternate", "Bahnschrift", system-ui, sans-serif'
          ink.fillText(text, 128, 62)
          ink.fillStyle = '#a9c0ea'
          ink.font = '600 24px system-ui, sans-serif'
          ink.fillText(`/ ${total}`, 128, 94)
        },
        106,
      )
      boardMesh.material.map = next
      boardMesh.material.needsUpdate = board === null
      board?.dispose()
      board = next
    },
    power(level) {
      for (const halo of halos) halo.scale.setScalar(7 + level * 5)
      beams.opacity = 0.035 + level * 0.05
      flood.intensity = 420 + level * 380
      roof.material.emissiveIntensity = 0.5 + level * 0.45
    },
    lamps(on) {
      flood.visible = on
    },
    players(on) {
      players.visible = on
    },
  }
}
