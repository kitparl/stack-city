// Small building kit: painted geometry merged into few draw calls, and generated textures.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  type ColorRepresentation,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export type Place = readonly [x: number, y: number, z: number]

/** Collects coloured shapes and bakes them into one geometry. */
export class Paint {
  private parts: BufferGeometry[] = []

  add(
    shape: BufferGeometry,
    color: ColorRepresentation,
    at: Place = [0, 0, 0],
    turn: Place = [0, 0, 0],
  ) {
    const part = shape.index ? shape.toNonIndexed() : shape.clone()
    for (const name of Object.keys(part.attributes))
      if (name !== 'position' && name !== 'normal') part.deleteAttribute(name)
    part.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn)),
        new Vector3(1, 1, 1),
      ),
    )
    const tint = new Color(color)
    const count = part.attributes.position?.count ?? 0
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
    part.setAttribute('color', new BufferAttribute(colors, 3))
    this.parts.push(part)
    return this
  }

  box(size: Place, color: ColorRepresentation, at: Place, turnY = 0) {
    return this.add(
      new BoxGeometry(...size),
      color,
      [at[0], at[1] + size[1] / 2, at[2]],
      [0, turnY, 0],
    )
  }

  drum(
    top: number,
    bottom: number,
    height: number,
    color: ColorRepresentation,
    at: Place,
    sides = 24,
  ) {
    const shape = new CylinderGeometry(top, bottom, height, sides)
    return this.add(shape, color, [at[0], at[1] + height / 2, at[2]])
  }

  bake(): BufferGeometry {
    const merged = mergeGeometries(this.parts)
    for (const part of this.parts) part.dispose()
    this.parts = []
    return merged ?? new BufferGeometry()
  }
}

export const paintMaterial = () =>
  new MeshLambertMaterial({ vertexColors: true, flatShading: true })
export const glowMaterial = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false })

/** Repeatable numbers, so the city is the same on every visit. */
export function seeded(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return value / 2147483647
  }
}

const helper = new Object3D()
export function setInstance(
  mesh: InstancedMesh,
  index: number,
  at: Place,
  scale: number | Place = 1,
  turn = 0,
) {
  helper.position.set(...at)
  helper.rotation.set(0, turn, 0)
  if (typeof scale === 'number') helper.scale.setScalar(scale)
  else helper.scale.set(...scale)
  helper.updateMatrix()
  mesh.setMatrixAt(index, helper.matrix)
}

export const curveOf = (points: readonly (readonly [number, number])[], y = 0) =>
  new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, y, z)))

/** A flat strip beside a curve, between two sideways offsets. */
export function ribbon(curve: CatmullRomCurve3, from: number, to: number, y: number, steps = 160) {
  const positions: number[] = []
  const uvs: number[] = []
  const index: number[] = []
  const length = curve.getLength()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = curve.getPointAt(t)
    const d = curve.getTangentAt(t)
    for (const [side, offset] of [from, to].entries()) {
      positions.push(p.x - d.z * offset, y, p.z + d.x * offset)
      uvs.push(side, t * length)
    }
    if (i) {
      const n = i * 2
      index.push(n - 2, n, n - 1, n - 1, n, n + 1)
    }
  }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  // Offsets may run either way round. Strips are always seen from above.
  const normals = shape.attributes.normal
  if (normals && normals.getY(0) < 0) {
    shape.setIndex(index.map((_, i) => index[i - (i % 3) + (2 - (i % 3))] ?? 0))
    shape.computeVertexNormals()
  }
  return shape
}

/** Skin a grid of points: rings along one axis, segments along the other. */
export function skin(rows: number, columns: number, point: (row: number, column: number) => Place) {
  const positions: number[] = []
  const index: number[] = []
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= columns; c++) {
      positions.push(...point(r, c))
      if (r && c) {
        const d = r * (columns + 1) + c
        const b = d - columns - 1
        index.push(b - 1, b, d - 1, b, d, d - 1)
      }
    }
  const shape = new BufferGeometry()
  shape.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
}

type Draw = (ink: CanvasRenderingContext2D, size: number) => void
export function drawn(size: number, draw: Draw, height = size): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = height
  const ink = canvas.getContext('2d')
  if (ink) draw(ink, size)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  return texture
}

/** Soft round light. Shared by lamp pools, floodlights and markers. */
export const glowTexture = () =>
  drawn(128, (ink, size) => {
    const half = size / 2
    const fade = ink.createRadialGradient(half, half, 0, half, half, half)
    fade.addColorStop(0, 'rgba(255,255,255,1)')
    fade.addColorStop(0.18, 'rgba(255,255,255,.55)')
    fade.addColorStop(0.5, 'rgba(255,255,255,.14)')
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    ink.fillStyle = fade
    ink.fillRect(0, 0, size, size)
  })

export const additive = {
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  toneMapped: false,
} as const

export const blob = (radius: number, detail = 1) => new IcosahedronGeometry(radius, detail)

/** Frees every shape, material and texture under a scene. */
export function clearScene(scene: Object3D) {
  scene.traverse((object) => {
    const { geometry, material } = object as Partial<Mesh>
    geometry?.dispose()
    for (const item of [material ?? []].flat()) {
      for (const value of Object.values(item)) if (value instanceof Texture) value.dispose()
      item.dispose()
    }
  })
}
