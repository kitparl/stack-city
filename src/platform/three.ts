import WebGL from 'three/addons/capabilities/WebGL.js'

/** True when the browser can create a WebGL2 context. The 2D map is complete without it. */
export const supports3D = (): boolean => WebGL.isWebGL2Available()

/** Resolves a renderer module only where it can run, so other browsers never download it. */
export async function load3D<T>(load: () => Promise<T>): Promise<T | null> {
  return supports3D() ? load() : null
}
