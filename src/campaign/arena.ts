import { Scene, WebGLRenderer, OrthographicCamera, HemisphereLight, DirectionalLight } from 'three'
import { buildStadium } from '../world/city3d/stadium'
import { clearScene, glowTexture } from '../world/city3d/kit'
import { stadium } from '../world/city3d/layout'

/** A still view of the same arena. No animation loop or synthetic traffic. */
export function mountArena(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new Scene()
  const glow = glowTexture()
  const arena = buildStadium(glow)
  const sun = new DirectionalLight('#ffd3a2', 2)
  sun.position.set(-8, 16, 12)
  const sky = new HemisphereLight('#bfd8ff', '#5d6498', 1.6)
  scene.add(arena.group, sun, sky)
  const camera = new OrthographicCamera(-20, 20, 12, -12, 0.1, 160)
  camera.position.set(stadium.x + 12, 30, stadium.z + 36)
  camera.lookAt(stadium.x, 3, stadium.z)
  renderer.setSize(800, 480, false)
  return {
    paint(lit: boolean) {
      // Before the last recheck the ground waits in the dark.
      arena.power(lit ? 1 : -0.65)
      sun.intensity = lit ? 2 : 0.7
      sky.intensity = lit ? 1.6 : 0.75
      arena.lamps(lit)
      arena.seats(() => (lit ? 1 : 0))
      arena.score(lit ? 3 : null, 3)
      renderer.render(scene, camera)
    },
    dispose() {
      clearScene(scene)
      glow.dispose()
      renderer.dispose()
      // Browsers keep only a few contexts, so this one is returned at once.
      if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
    },
  }
}
