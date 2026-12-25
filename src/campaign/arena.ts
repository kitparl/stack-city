import {
  Scene,
  WebGLRenderer,
  OrthographicCamera,
  HemisphereLight,
  DirectionalLight,
  Texture,
  type Mesh,
} from 'three'
import { buildStadium } from '../world/city3d/stadium'
import { glowTexture } from '../world/city3d/kit'
import { stadium } from '../world/city3d/layout'

/** A still view of the same arena. No animation loop or synthetic traffic. */
export function mountArena(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new Scene()
  const glow = glowTexture()
  const arena = buildStadium(glow)
  const sun = new DirectionalLight('#ffd3a2', 2)
  sun.position.set(-8, 16, 12)
  scene.add(arena.group, sun, new HemisphereLight('#bfd8ff', '#5d6498', 1.6))
  const camera = new OrthographicCamera(-20, 20, 12, -12, 0.1, 160)
  camera.position.set(stadium.x + 12, 30, stadium.z + 36)
  camera.lookAt(stadium.x, 3, stadium.z)
  renderer.setSize(800, 480, false)
  return {
    paint(lit: boolean) {
      arena.power(lit ? 1 : 0)
      arena.lamps(lit)
      arena.seats(() => (lit ? 1 : 0))
      arena.score(lit ? 3 : null, 3)
      renderer.render(scene, camera)
    },
    dispose() {
      scene.traverse((obj) => {
        const { geometry, material } = obj as Partial<Mesh>
        geometry?.dispose()
        for (const mat of [material ?? []].flat()) {
          for (const prop of Object.values(mat)) if (prop instanceof Texture) prop.dispose()
          mat.dispose()
        }
      })
      glow.dispose()
      renderer.dispose()
    },
  }
}
