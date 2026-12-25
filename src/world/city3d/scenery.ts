// The coastal city around the plaza. All of this is scenery. None of it reports a measurement.
import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type Texture,
  Vector3,
} from 'three'
import {
  additive,
  blob,
  curveOf,
  drawn,
  glowMaterial,
  Paint,
  type Place,
  paintMaterial,
  ribbon,
  seeded,
  setInstance,
  skin,
} from './kit'
import { coast, rail, stadium } from './layout'

export const SKY = { top: '#071230', middle: '#17336b', low: '#4f6296', fog: '#22396b' }

export type Scenery = {
  group: Group
  /** Moves trains, autos, boats and water by scenery time. */
  drift: (time: number) => void
  /** Draws only a share of the distant detail. */
  density: (share: number, clouds: boolean) => void
}

const coastline = curveOf(coast)
const shore = coastline.getSpacedPoints(260)

/** Positive on land, negative at sea, in world units. */
function inland(x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY
  let side = 1
  for (let i = 1; i < shore.length; i++) {
    const a = shore[i - 1]
    const b = shore[i]
    if (!a || !b) continue
    const dx = b.x - a.x
    const dz = b.z - a.z
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    const px = x - a.x - dx * t
    const pz = z - a.z - dz * t
    const far = Math.hypot(px, pz)
    if (far < best) {
      best = far
      // The coast runs north to south with land on its west side.
      side = dx * pz - dz * px >= 0 ? 1 : -1
    }
  }
  return best * side
}

const track = curveOf(rail, 3.4)
const trackPoints = track.getSpacedPoints(200)
const nearRail = (x: number, z: number) =>
  trackPoints.reduce((best, p) => Math.min(best, Math.hypot(p.x - x, p.z - z)), 1e9)

function open(x: number, z: number, room: number) {
  if (inland(x, z) < 6.4 + room) return false
  if (x > -21 - room && x < 17 + room && z > -9.5 - room && z < 15.5 + room) return false
  const ex = (x - stadium.x) / (stadium.rx + 4.5 + room)
  const ez = (z - stadium.z) / (stadium.rz + 4 + room)
  if (ex * ex + ez * ez < 1) return false
  return nearRail(x, z) > 2.2 + room
}

/** Lambert boxes with a lit-window pattern worked out per pixel. One draw call for the city. */
function facade() {
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float seed;\nvarying vec3 vBox;\nvarying vec3 vFace;\nvarying float vSeed;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBox = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vFace = normal;
        vSeed = seed;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBox;
        varying vec3 vFace;
        varying float vSeed;
        float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float wall = 1.0 - step(0.5, abs(vFace.y));
        vec2 cell = vec2((abs(vFace.x) > 0.5 ? vBox.z : vBox.x) + 40.0, vBox.y) / vec2(0.82, 0.95);
        vec2 soft = clamp(fwidth(cell), 0.001, 0.5);
        vec2 f = fract(cell);
        vec2 edge = smoothstep(vec2(0.2, 0.26) - soft, vec2(0.2, 0.26) + soft, f)
          * (1.0 - smoothstep(vec2(0.8, 0.82) - soft, vec2(0.8, 0.82) + soft, f));
        float pane = edge.x * edge.y * wall;
        float chance = dice(floor(cell) + vSeed * 91.0);
        float lit = step(0.42 + 0.3 * fract(vSeed * 7.0), chance);
        vec3 lamp = mix(vec3(1.0, 0.40, 0.09), vec3(1.0, 0.62, 0.26), dice(floor(cell).yx + vSeed));
        diffuseColor.rgb *= 1.0 - 0.62 * pane;
        diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0.0, 2.6, vBox.y);
        // Balcony slabs between floors.
        diffuseColor.rgb *= 1.0 - 0.22 * wall * smoothstep(0.93 - soft.y, 0.95, f.y);
        totalEmissiveRadiance += lamp * lit * pane * (0.65 + 0.55 * dice(vec2(chance, vSeed)));`,
      )
  }
  return material
}

function buildings() {
  const random = seeded(77)
  const spots: { at: Place; size: Place; tint: Color; seed: number }[] = []
  const palette = ['#c7a988', '#b08a72', '#a89a90', '#8c8c98', '#d3bb9c', '#a07c6c', '#857f88']
  for (let gx = -104; gx < 46; gx += 6.2)
    for (let gz = -112; gz < 34; gz += 6) {
      const x = gx + (random() - 0.5) * 2.4
      const z = gz + (random() - 0.5) * 2.2
      const roll = random()
      const pick = random()
      const far = Math.hypot(x, z + 6)
      const w = 3 + random() * 2.1
      const d = 3 + random() * 1.7
      if (!open(x, z, Math.max(w, d) * 0.55)) continue
      // Keep gaps for trees near the plaza and low roofs between it and the camera.
      if (far < 34 && pick < 0.24) continue
      let h = 2.6 + roll * 3
      if (z > 8) h = 1.8 + roll * 1.3
      else if (z < -48) h = roll > 0.9 ? 13 + random() * 15 : 3 + roll * 5.5
      else if (x < -44) h = 3.5 + roll * 6
      spots.push({
        at: [x, 0, z],
        size: [h > 15 ? w * 0.95 : w, h, h > 15 ? d * 0.95 : d],
        tint: new Color(palette[Math.floor(pick * palette.length)]),
        seed: random(),
      })
    }
  // Nearest first, so a lower density drops the far skyline before the neighbourhood.
  spots.sort((a, b) => Math.hypot(a.at[0], a.at[2]) - Math.hypot(b.at[0], b.at[2]))

  const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  box.setAttribute(
    'seed',
    new InstancedBufferAttribute(new Float32Array(spots.map((s) => s.seed)), 1),
  )
  const bodies = new InstancedMesh(box, facade(), spots.length)
  const roofs = new InstancedMesh(
    new Paint()
      .box([1.05, 0.14, 1.05], '#a3968c', [0, 0, 0])
      .box([0.95, 0.15, 0.95], '#6b645f', [0, 0.02, 0])
      .bake(),
    paintMaterial(),
    spots.length,
  )
  const tanks = new InstancedMesh(
    new Paint()
      .box([1.1, 0.7, 0.9], '#8c8a94', [0.5, 0, 0])
      .drum(0.32, 0.32, 0.6, '#1e2436', [-0.55, 0.1, 0.1], 10)
      .drum(0.32, 0.32, 0.6, '#1e2436', [-0.55, 0.1, -0.62], 10)
      .bake(),
    paintMaterial(),
    spots.length,
  )
  spots.forEach((s, i) => {
    setInstance(bodies, i, s.at, s.size)
    bodies.setColorAt(i, s.tint)
    setInstance(roofs, i, [s.at[0], s.size[1], s.at[2]], [s.size[0], 1, s.size[2]])
    setInstance(
      tanks,
      i,
      [s.at[0] + 0.3, s.size[1] + 0.12, s.at[2]],
      0.75 + s.seed * 0.4,
      s.seed * 6,
    )
  })
  for (const mesh of [bodies, roofs, tanks]) mesh.castShadow = true
  bodies.receiveShadow = true
  return { meshes: [bodies, roofs, tanks], count: spots.length }
}

function palmShape() {
  const paint = new Paint()
  const bend = (t: number): Place => [0.5 * t * t, t * 3.1, 0]
  for (let i = 0; i < 4; i++) {
    const [x, y] = bend(i / 4)
    paint.add(
      new CylinderGeometry(0.1, 0.13, 0.86, 5),
      '#6b5848',
      [x + 0.06, y + 0.39, 0],
      [0, 0, -0.12 * i],
    )
  }
  const [cx, cy] = bend(1)
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * Math.PI * 2 + (i % 2) * 0.2
    const lift = i % 2 ? 0.5 : 0.2
    const leaf = skin(4, 2, (r, c) => {
      const t = r / 4
      const reach = t * 1.75
      const side = (c - 1) * 0.27 * Math.sin(Math.PI * (0.12 + t * 0.85))
      const y = lift * reach - 0.62 * reach * reach - Math.abs(c - 1) * 0.1
      return [
        Math.cos(turn) * reach - Math.sin(turn) * side,
        y,
        Math.sin(turn) * reach + Math.cos(turn) * side,
      ]
    })
    paint.add(leaf, i % 2 ? '#3f7a3c' : '#578f44', [cx, cy, 0])
  }
  return paint.bake()
}

function treeShape(leaves: readonly string[]) {
  const [dark = '#2c5a30', middle = '#3f7436', light = '#5b8d40'] = leaves
  return new Paint()
    .drum(0.12, 0.17, 0.9, '#4b3d36', [0, 0, 0], 5)
    .add(blob(0.95), dark, [0, 1.35, 0])
    .add(blob(0.7), middle, [0.62, 1.5, 0.3])
    .add(blob(0.66), middle, [-0.55, 1.6, -0.2])
    .add(blob(0.6), light, [0.05, 2.02, 0.1])
    .bake()
}

function plants() {
  const random = seeded(19)
  const trees: [number, number, number][] = []
  const palms: [number, number, number][] = [
    [-20.5, 7, 1.25],
    [-18.8, 12.6, 1.35],
    [-9.4, 15.2, 1.2],
    [15.4, 13.6, 1.1],
    [16.3, -5.6, 1.1],
    [-19.8, -5.4, 1.1],
    [-7.4, -8.6, 1],
    [7.6, -9.2, 1.05],
  ]
  const flowers: [number, number, number][] = [
    [-21.6, 3.2, 0.95],
    [-22.4, 5, 1.1],
    [-16.4, 15.4, 0.95],
    [-14.6, 16.2, 0.8],
    [9.8, 15.6, 0.85],
    [-24, 13, 1.2],
  ]
  for (let i = 0; i < 1500 && trees.length < 330; i++) {
    const near = i < 700
    const x = near ? -34 + random() * 60 : -90 + random() * 125
    const z = near ? -20 + random() * 48 : -80 + random() * 105
    if (open(x, z, near ? 0.3 : 1)) trees.push([x, z, 0.75 + random() * 0.65])
  }
  for (let i = 4; i < 118; i += 3) {
    const p = coastline.getPointAt(i / 130)
    const d = coastline.getTangentAt(i / 130)
    palms.push([p.x - d.z * 6.3, p.z + d.x * 6.3, 0.95 + random() * 0.4])
  }
  const make = (shape: BufferGeometry, list: [number, number, number][]) => {
    const mesh = new InstancedMesh(shape, paintMaterial(), list.length)
    list.forEach(([x, z, s], i) => {
      setInstance(mesh, i, [x, 0, z], [s, s * (0.9 + (i % 5) * 0.06), s], i * 2.4)
    })
    mesh.castShadow = true
    return mesh
  }
  const palmMesh = make(palmShape(), palms)
  ;(palmMesh.material as MeshLambertMaterial).side = DoubleSide
  return {
    trees: make(treeShape([]), trees),
    palms: palmMesh,
    flowers: make(treeShape(['#8f2c72', '#c23f93', '#e065b4']), flowers),
  }
}

function sea() {
  const shape = new PlaneGeometry(280, 260, 90, 84).rotateX(-Math.PI / 2).translate(70, -0.9, -20)
  const position = shape.attributes.position
  const count = position?.count ?? 0
  const near = new Float32Array(count)
  for (let i = 0; i < count; i++)
    near[i] = position ? Math.max(0, -inland(position.getX(i), position.getZ(i))) : 0
  shape.setAttribute('offshore', new BufferAttribute(near, 1))
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, fog: { value: new Color(SKY.fog) } },
    vertexShader: `attribute float offshore; varying float vOff; varying vec3 vAt; varying float vFar;
      void main() { vOff = offshore; vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0);
        vFar = -p.z; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float time; uniform vec3 fog; varying float vOff; varying vec3 vAt; varying float vFar;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      void main() {
        float swell = noise(vAt.xz * 0.55 + vec2(time * 0.35, time * 0.2));
        float chop = noise(vAt.xz * vec2(1.5, 3.4) - vec2(time * 0.5, time * 0.7));
        float detail = 1.0 - smoothstep(60.0, 150.0, vFar);
        vec3 color = mix(vec3(0.012, 0.045, 0.13), vec3(0.03, 0.11, 0.25), swell);
        color += vec3(0.05, 0.12, 0.24) * smoothstep(0.62, 0.95, chop) * detail;
        // Shore lamps stretch towards the viewer and break up on the waves.
        float shine = exp(-vOff * 0.16) * smoothstep(0.45, 0.85, noise(vec2(vAt.x * 1.1 + vAt.z * 0.35, vAt.z * 0.16)));
        color += vec3(1.0, 0.52, 0.16) * shine * (0.25 + chop) * 0.42;
        float foam = smoothstep(1.7, 0.5, vOff + swell * 1.1 + sin(time * 0.8 + vAt.x) * 0.15);
        color = mix(color, vec3(0.5, 0.62, 0.78), foam * smoothstep(0.35, 0.75, chop) * 0.75);
        color = mix(color, fog, 1.0 - exp(-pow(vFar * 0.0072, 2.0)));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  return { mesh: new Mesh(shape, material), time: material.uniforms.time as { value: number } }
}

function sky() {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new Color(SKY.top) },
      middle: { value: new Color(SKY.middle) },
      low: { value: new Color(SKY.low) },
      clouds: { value: 1 },
    },
    vertexShader:
      'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 middle; uniform vec3 low; uniform float clouds; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(0.0, d.y);
        vec3 color = mix(low, middle, smoothstep(0.0, 0.1, h));
        color = mix(color, top, smoothstep(0.06, 0.5, h));
        if (clouds > 0.5) {
          vec2 p = vec2(atan(d.x, -d.z) * 6.0, d.y * 26.0);
          float puff = noise(p) * 0.6 + noise(p * 2.3) * 0.3 + noise(p * 5.0) * 0.1;
          color = mix(color, low * 0.95, smoothstep(0.5, 0.8, puff) * (1.0 - smoothstep(0.05, 0.4, h)) * 0.55);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  return {
    mesh: new Mesh(new SphereGeometry(230, 24, 16), material),
    clouds: material.uniforms.clouds,
  }
}

function seafrontArch(paint: Paint, glow: Paint) {
  const [x, z] = [31.5, -47]
  const stone = '#c9a273'
  const wall = new Shape()
  wall.moveTo(-4.6, 0).lineTo(4.6, 0).lineTo(4.6, 6).lineTo(-4.6, 6).lineTo(-4.6, 0)
  const cut = (cx: number, half: number, rise: number) => {
    const hole = new Path()
    hole.moveTo(cx - half, 0.01).lineTo(cx - half, rise)
    hole.quadraticCurveTo(cx - half * 0.7, rise + half * 0.95, cx, rise + half * 1.25)
    hole.quadraticCurveTo(cx + half * 0.7, rise + half * 0.95, cx + half, rise)
    hole.lineTo(cx + half, 0.01)
    wall.holes.push(hole)
  }
  cut(0, 1.25, 2.9)
  cut(-3, 0.7, 1.9)
  cut(3, 0.7, 1.9)
  const body = new ExtrudeGeometry(wall, { depth: 3, bevelEnabled: false, curveSegments: 6 })
  paint.box([14, 0.8, 8], '#8a7a6b', [x, 0, z])
  paint.add(body, stone, [x, 0.8, z - 1.5])
  paint.box([9.7, 0.35, 3.5], '#e0be8c', [x, 6.7, z])
  paint.box([3.6, 1.3, 3.2], stone, [x, 7, z])
  paint.drum(1.1, 1.5, 0.7, '#d8b27e', [x, 8.3, z], 12)
  for (const dx of [-4.4, -1.8, 1.8, 4.4])
    for (const dz of [-1.5, 1.5]) {
      paint.drum(0.36, 0.44, 7.9, '#d8b27e', [x + dx, 0.8, z + dz], 8)
      paint.add(blob(0.5), '#e8cc9c', [x + dx, 8.9, z + dz])
    }
  for (const dx of [-3, 0, 3]) glow.box([dx ? 1.1 : 2, 0.06, 2.6], '#ffb765', [x + dx, 0.84, z])
}

function seaLink(paint: Paint, group: Group) {
  const deck = curveOf(
    [
      [42, -92],
      [60, -88],
      [84, -84],
      [120, -82],
    ],
    2.4,
  )
  for (let i = 0; i < 30; i++) {
    const a = deck.getPointAt(i / 30)
    const b = deck.getPointAt((i + 1) / 30)
    paint.box(
      [a.distanceTo(b) + 0.1, 0.5, 2.2],
      '#8593b8',
      [(a.x + b.x) / 2, 2.2, (a.z + b.z) / 2],
      -Math.atan2(b.z - a.z, b.x - a.x),
    )
    if (i % 3 === 0) paint.box([0.8, 3.4, 1.6], '#5a6788', [a.x, -1, a.z])
  }
  const cables: number[] = []
  for (const t of [0.42, 0.62]) {
    const p = deck.getPointAt(t)
    for (const s of [-1, 1])
      paint.add(new BoxGeometry(0.7, 15, 0.7), '#aeb9d6', [p.x, 9, p.z + s * 0.9], [s * 0.1, 0, 0])
    for (let i = 1; i <= 7; i++)
      for (const side of [-1, 1]) {
        const end = deck.getPointAt(Math.min(1, Math.max(0, t + side * i * 0.0135)))
        cables.push(p.x, 16.5 - (7 - i) * 0.5, p.z, end.x, 2.7, end.z)
      }
  }
  const lines = new BufferGeometry()
  lines.setAttribute('position', new BufferAttribute(new Float32Array(cables), 3))
  group.add(
    new LineSegments(
      lines,
      new LineBasicMaterial({ color: '#cdd8f2', transparent: true, opacity: 0.6 }),
    ),
  )
  return Array.from({ length: 34 }, (_, i) => deck.getPointAt(i / 33).setY(3.3))
}

function lights(points: { at: Vector3; color: string; size: number }[], map: Texture) {
  const shape = new BufferGeometry().setFromPoints(points.map((p) => p.at))
  const colors = new Float32Array(points.length * 3)
  points.forEach((p, i) => {
    new Color(p.color).toArray(colors, i * 3)
  })
  shape.setAttribute('color', new BufferAttribute(colors, 3))
  const size = points[0]?.size ?? 1
  return new Points(shape, new PointsMaterial({ map, size, vertexColors: true, ...additive }))
}

/** Warm light on the ground under a lamp. */
export function pools(spots: readonly Place[], size: number, color: string, map: Texture) {
  const mesh = new InstancedMesh(
    new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      map,
      color,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      ...additive,
    }),
    spots.length,
  )
  spots.forEach((at, i) => {
    setInstance(mesh, i, at, size)
  })
  return mesh
}

export function buildScenery(glowMap: Texture): Scenery {
  const group = new Group()
  const paint = new Paint()
  const glow = new Paint()

  // Land, promenade and road
  const outline = new Shape()
  outline.moveTo(-150, -150)
  outline.lineTo(shore[0]?.x ?? 0, -150)
  for (const p of shore) outline.lineTo(p.x, p.z)
  outline.lineTo(-150, 60)
  const ground = new Mesh(
    new ShapeGeometry(outline).rotateX(Math.PI / 2).translate(0, -0.03, 0),
    new MeshLambertMaterial({ color: '#33463c', side: BackSide }),
  )
  // The outline is drawn in x and z, so its face points down until flipped by BackSide.
  ground.receiveShadow = true
  const water = sea()
  const dome = sky()
  const wall = skin(1, 200, (r, c) => {
    const p = coastline.getPointAt(c / 200)
    return [p.x, r ? 0.12 : -1.6, p.z]
  })
  const asphalt = new Mesh(
    ribbon(coastline, 1.9, 5.3, 0.02, 220),
    new MeshStandardMaterial({ color: '#2b3247', roughness: 0.34, metalness: 0.1 }),
  )
  const walkway = new Mesh(
    ribbon(coastline, 0, 1.9, 0.06, 220),
    new MeshLambertMaterial({ color: '#7d7f93' }),
  )
  const parapet = new Mesh(wall, new MeshLambertMaterial({ color: '#6f7389', side: DoubleSide }))
  const lineMap = drawn(
    16,
    (ink) => {
      ink.clearRect(0, 0, 16, 64)
      ink.fillStyle = '#ffd58a'
      ink.fillRect(0, 0, 16, 26)
    },
    64,
  )
  lineMap.repeat.set(1, 0.45)
  const dashes = new Mesh(
    ribbon(coastline, 3.55, 3.66, 0.045, 220),
    new MeshBasicMaterial({ map: lineMap, transparent: true, opacity: 0.8 }),
  )
  const kerb = new Mesh(ribbon(coastline, 5.3, 5.6, 0.08, 220), walkway.material)
  for (const mesh of [asphalt, walkway, kerb]) mesh.receiveShadow = true
  group.add(dome.mesh, water.mesh, ground, asphalt, walkway, kerb, parapet, dashes)

  // Tide-breaking rocks
  const random = seeded(5)
  const rocks = new InstancedMesh(
    new DodecahedronGeometry(0.62),
    new MeshLambertMaterial({ color: '#59617a', flatShading: true }),
    330,
  )
  for (let i = 0; i < 330; i++) {
    const t = 0.16 + (i / 330) * 0.66
    const p = coastline.getPointAt(t)
    const d = coastline.getTangentAt(t)
    const out = 0.35 + random() * 1.5
    setInstance(
      rocks,
      i,
      [p.x + d.z * out, -0.35 - out * 0.32, p.z - d.x * out],
      [0.7 + random() * 0.7, 0.6 + random() * 0.5, 0.7 + random() * 0.6],
      random() * 6,
    )
  }
  group.add(rocks)

  // Street lamps
  const lampSpots: Place[] = []
  for (let i = 0; i < 46; i++) {
    const t = 0.1 + i * 0.0165
    const p = coastline.getPointAt(t)
    const d = coastline.getTangentAt(t)
    const side = i % 2 ? 1.65 : 5.75
    lampSpots.push([p.x - d.z * side, 0, p.z + d.x * side])
  }
  const town: Place[] = [
    [-20.6, 0, -8.6],
    [-20.6, 0, 1.6],
    [-20.4, 0, 14.8],
    [-10, 0, 14.9],
    [0, 0, 15.2],
    [9, 0, 14.6],
    [16.3, 0, 8.4],
    [16.4, 0, 0.6],
    [16, 0, -8.8],
    [6.4, 0, -9],
    [-10, 0, -8.9],
  ]
  lampSpots.push(...town)
  const posts = new InstancedMesh(
    new Paint()
      .drum(0.05, 0.08, 2.5, '#39425c', [0, 0, 0], 5)
      .box([0.34, 0.08, 0.34], '#39425c', [0, 2.62, 0])
      .bake(),
    paintMaterial(),
    lampSpots.length,
  )
  const bulbs = new InstancedMesh(
    blob(0.13, 1),
    new MeshBasicMaterial({ color: '#ffe2ad', toneMapped: false }),
    lampSpots.length,
  )
  lampSpots.forEach((at, i) => {
    setInstance(posts, i, at)
    setInstance(bulbs, i, [at[0], 2.55, at[2]])
  })
  group.add(
    posts,
    bulbs,
    pools(
      lampSpots.map(([x, , z]) => [x, 0.1, z]),
      7.5,
      '#a45f1e',
      glowMap,
    ),
  )
  group.add(
    lights(
      lampSpots.map(([x, , z]) => ({ at: new Vector3(x, 2.55, z), color: '#ffb35c', size: 2.6 })),
      glowMap,
    ),
  )

  // Streets glow between the houses.
  const alleys: Place[] = []
  for (let i = 0; i < 700 && alleys.length < 170; i++) {
    const x = -92 + random() * 128
    const z = -96 + random() * 122
    if (open(x, z, 0)) alleys.push([x, 0.05, z])
  }
  group.add(pools(alleys, 9, '#6d3b14', glowMap))

  // Railway
  const deckLeft = skin(1, 150, (r, c) => {
    const p = track.getPointAt(c / 150)
    const d = track.getTangentAt(c / 150)
    const o = r ? 1.05 : -1.05
    return [p.x - d.z * o, 3.4, p.z + d.x * o]
  })
  const deckSides = [-1.05, 1.05].map((o) =>
    skin(1, 150, (r, c) => {
      const p = track.getPointAt(c / 150)
      const d = track.getTangentAt(c / 150)
      return [p.x - d.z * o, r ? 3.75 : 2.8, p.z + d.x * o]
    }),
  )
  paint.add(deckLeft, '#747b92')
  for (const side of deckSides) paint.add(side, '#8d94aa')
  for (let i = 1; i < 34; i++) {
    const p = track.getPointAt(i / 34)
    paint.box([0.9, 2.9, 0.9], '#6a7189', [p.x, 0, p.z], 0.5)
  }
  const cars = 7
  const train = new InstancedMesh(
    new Paint()
      .box([2.9, 0.95, 1.15], '#5d4a9c', [0, 0.18, 0])
      .box([2.92, 0.2, 1.17], '#e9e4f2', [0, 0.2, 0])
      .box([2.8, 0.14, 1], '#b9b6cf', [0, 1.13, 0])
      .bake(),
    paintMaterial(),
    cars,
  )
  const trainGlass = new Paint()
  for (let i = 0; i < 5; i++)
    trainGlass.box([0.4, 0.34, 1.2], '#ffd58f', [-1.12 + i * 0.56, 0.62, 0])
  const windows = new InstancedMesh(trainGlass.bake(), glowMaterial(), cars)
  group.add(train, windows)

  // Autos on the sea road
  const autoCount = 18
  const autos = new InstancedMesh(
    new Paint()
      .box([1.05, 0.34, 0.62], '#1f7a44', [0, 0.12, 0])
      .box([0.7, 0.3, 0.6], '#142030', [-0.08, 0.44, 0])
      .box([0.92, 0.12, 0.66], '#ffc233', [-0.08, 0.72, 0])
      .box([0.24, 0.3, 0.5], '#ffc233', [0.5, 0.3, 0])
      .bake(),
    paintMaterial(),
    autoCount,
  )
  const beams = new InstancedMesh(
    new PlaneGeometry(2.6, 1.3).rotateX(-Math.PI / 2).translate(1.7, 0.07, 0),
    new MeshBasicMaterial({ map: glowMap, color: '#c98c3f', ...additive }),
    autoCount,
  )
  group.add(autos, beams)

  // Fishing boats
  const boat = new Paint()
    .box([2.6, 0.5, 0.95], '#2c4f86', [0, 0, 0])
    .box([2.7, 0.12, 1.02], '#d9d4c8', [0, 0.46, 0])
    .box([0.9, 0.7, 0.7], '#c9684a', [-0.5, 0.55, 0])
    .box([1.05, 0.08, 0.85], '#efe6d2', [-0.5, 1.25, 0])
    .drum(0.04, 0.05, 1.8, '#5b4a40', [0.45, 0.5, 0], 5)
  boat.add(new BoxGeometry(0.5, 0.42, 0.5), '#2c4f86', [1.4, 0.38, 0], [0, Math.PI / 4, 0])
  const moorings: Place[] = [
    [30.5, -0.85, 8],
    [27, -0.85, 18],
    [38, -0.85, -8],
    [33, -0.85, -20],
    [46, -0.85, 14],
    [18, -0.85, 31],
  ]
  const boats = new InstancedMesh(boat.bake(), paintMaterial(), moorings.length)
  group.add(boats)
  group.add(
    lights(
      moorings.map(([x, , z]) => ({ at: new Vector3(x - 0.4, 0.7, z), color: '#ffa24a', size: 3 })),
      glowMap,
    ),
  )

  // Landmarks
  const stone = new Paint()
  seafrontArch(stone, glow)
  const linkLamps = seaLink(paint, group)
  group.add(
    lights(
      linkLamps.map((at) => ({ at, color: '#ffc36e', size: 3.2 })),
      glowMap,
    ),
  )
  group.add(
    pools(
      [
        [31.5, 0.9, -43],
        [31.5, 5, -44.4],
      ],
      15,
      '#b8722c',
      glowMap,
    ),
  )

  // Uplighters keep the landmark readable against the dark bay.
  const landmark = new Mesh(stone.bake(), paintMaterial())
  ;(landmark.material as MeshLambertMaterial).emissive.set('#6b3a14')
  landmark.castShadow = true
  group.add(landmark)

  const city = buildings()
  const green = plants()
  group.add(...city.meshes, green.trees, green.palms, green.flowers)
  const solid = new Mesh(paint.bake(), paintMaterial())
  ;(solid.material as MeshLambertMaterial).side = DoubleSide
  solid.castShadow = true
  group.add(solid, new Mesh(glow.bake(), glowMaterial()))

  const treeCount = green.trees.count
  const wrap = (value: number) => ((value % 1) + 1) % 1
  const p = new Vector3()
  const d = new Vector3()
  return {
    group,
    drift(time) {
      water.time.value = time
      for (let i = 0; i < cars; i++) {
        const t = wrap(time * 0.021 + 0.3 - i * 0.0162)
        track.getPointAt(t, p)
        track.getTangentAt(t, d)
        const turn = Math.atan2(-d.z, d.x)
        setInstance(train, i, [p.x, 3.42, p.z], 1, turn)
        setInstance(windows, i, [p.x, 3.42, p.z], 1, turn)
      }
      for (let i = 0; i < autoCount; i++) {
        const back = i % 2 === 1
        const t = 0.1 + wrap((back ? -1 : 1) * time * 0.009 + i / autoCount) * 0.8
        coastline.getPointAt(t, p)
        coastline.getTangentAt(t, d)
        const lane = back ? 4.45 : 2.75
        const at: Place = [p.x - d.z * lane, 0.04, p.z + d.x * lane]
        const turn = Math.atan2(-d.z, d.x) + (back ? Math.PI : 0)
        setInstance(autos, i, at, 1.1, turn)
        setInstance(beams, i, at, 1, turn)
      }
      moorings.forEach(([x, y, z], i) => {
        setInstance(
          boats,
          i,
          [x, y + Math.sin(time * 0.9 + i * 2) * 0.09, z],
          1.15,
          2.2 + i * 1.1 + Math.sin(time * 0.3 + i) * 0.06,
        )
      })
      for (const mesh of [train, windows, autos, beams, boats])
        mesh.instanceMatrix.needsUpdate = true
    },
    density(share, clouds) {
      for (const mesh of city.meshes) mesh.count = Math.ceil(city.count * Math.max(0.7, share))
      green.trees.count = Math.ceil(treeCount * share)
      if (dome.clouds) dome.clouds.value = clouds ? 1 : 0
    },
  }
}
