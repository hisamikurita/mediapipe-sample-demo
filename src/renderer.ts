import { FlatRenderer } from './flat'
import type { Race } from './race'
import { loadAssets } from './three/assets'
import { World } from './three/scene'

export type Renderer = World | FlatRenderer

export async function createRenderer(canvas: HTMLCanvasElement, race: Race): Promise<Renderer> {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true })
  canvas.dataset.renderer = context ? 'webgl2' : 'canvas'
  document.getElementById('wheel')!.hidden = !!context
  if (!context) return FlatRenderer.load(canvas)
  // Software rasterisation competes with MediaPipe for the same CPU cores.
  const info = context.getExtension('WEBGL_debug_renderer_info')
  const software = !!info && /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
    context.getParameter(info.UNMASKED_RENDERER_WEBGL),
  )
  const world = new World(canvas, context, race, await loadAssets(), software)
  // Compile shaders and upload the opening view before hand tracking starts.
  world.draw(race, 0, 3)
  return world
}
