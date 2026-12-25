import WebGL from 'three/addons/capabilities/WebGL.js'

let known = false
/**
 * True when the browser can create a WebGL2 context. The 2D map is complete without it.
 * Each probe opens a context and browsers allow only a few, so a yes is remembered.
 */
export const supports3D = (): boolean => {
  known ||= WebGL.isWebGL2Available()
  return known
}

/** Resolves a renderer module only where it can run, so other browsers never download it. */
export async function load3D<T>(load: () => Promise<T>): Promise<T | null> {
  return supports3D() ? load() : null
}
