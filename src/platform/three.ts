import WebGL from 'three/addons/capabilities/WebGL.js'

// Call only when entering a 3D view. The caller owns the canvas and renderer lifetime.
export async function loadThree() {
  if (!WebGL.isWebGL2Available()) return null
  const { Scene, OrthographicCamera, WebGLRenderer } = await import('three')
  return { Scene, OrthographicCamera, WebGLRenderer }
}
