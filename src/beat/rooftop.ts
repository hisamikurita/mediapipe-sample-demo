import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import decoderScript from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'
import { lights } from './lighting'

// All meshes come from art/rooftop.blend. Origin at the turntable surface,
// Y up, artist facing +Z. Use a separate context from the hand detector.
export async function rooftop(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const decoder = new DRACOLoader().setDecoderPath({ js: decoderScript, wasm: decoderWasm }).setWorkerLimit(2)
  const { scene } = await new GLTFLoader()
    .setDRACOLoader(decoder)
    .loadAsync('../models/rooftop.glb')
    .finally(() => decoder.dispose())
  const light = lights()
  scene.traverse((node) => {
    if (node instanceof T.Mesh) light.paint(node)
  })
  function part(name: string) {
    const node = scene.getObjectByName(name)
    if (!node) throw Error('Missing rooftop object ' + name)
    return node
  }
  const dancer = part('Dancer'),
    head = part('Head'),
    bounce = part('Bounce'),
    tail = part('Tail')
  const wheel = part('Wheel')
  const sides = ['L', 'R'].map((tag) => ({
    arm: part('Arm' + tag),
    foot: part('Foot' + tag),
    stack: part('Stack' + tag),
    truss: part('Truss' + tag),
    lamp: part('Spot' + tag),
    chime: part('Chime' + tag),
    bass: [part('Bass' + tag + '0'), part('Bass' + tag + '1')],
  }))
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
  })
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 120)
  const u = light.uniforms
  let last = -1
  let lost = false
  canvas.addEventListener('webglcontextlost', () => {
    lost = true
    // Remove the old buffers' disposal listeners before a restored context
    // uploads the same geometry again. CPU-side vertex data remains intact.
    releaseBuffers()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    last = -1
  })
  camera.position.set(0, 1.43, 4.2)
  camera.lookAt(0, 1.1, 0)
  await renderer.compileAsync(scene, camera)
  function draw(
    t: number,
    beat: number,
    song: number,
    menu: boolean,
    reduced: boolean,
    live: boolean,
    struck: number[],
  ) {
    if (lost) return false
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return false
    // The music clock, lanes and hand input still update on every refresh.
    const ratio = Math.min(devicePixelRatio, Math.sqrt((menu ? 1950000 : 1140000) / (w * h)))
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio)
    const resized = width !== canvas.width || height !== canvas.height
    const solo = menu ? 1 : 0
    if (!resized && song === last && solo === u.solo.value && (reduced || t - u.time.value < 0.031))
      return true
    if (resized) {
      renderer.setSize(width, height, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    if (last !== song) light.select(song)
    last = song
    const time = reduced ? 0 : t
    const b = reduced ? 0 : beat
    const sway = Math.sin(b * Math.PI)
    const kick = reduced ? 0 : Math.exp(-5 * (b - Math.floor(b)))
    const drift = menu ? 0.147 * Math.sin(time * 0.86) : 0
    camera.position.set(drift, 1.43 + 0.025 * solo * Math.sin(time * 0.94), 4.2)
    camera.lookAt(0, 1.1, 0)
    u.solo.value = solo
    u.beat.value = b
    u.kick.value = kick
    u.time.value = time
    wheel.rotation.z = -time * 0.115
    // Move the stage equipment to the clear strips outside the camera.
    const halfWidth = 1.39 * camera.aspect
    const stackX = menu ? Math.min(1.53, 0.735 * halfWidth) : halfWidth * (live ? 0.83 : 0.817)
    const scale = menu ? Math.min(1, halfWidth * 0.53) : Math.min(1, halfWidth * (live ? 0.354 : 0.397))
    u.stackX.value = stackX
    dancer.scale.setScalar(menu ? Math.min(0.925, halfWidth * 0.53) : scale * 0.37)
    dancer.position.set(menu ? 0 : -stackX, menu ? 0 : 1.31 * scale - 0.1, menu ? 0 : -0.32)
    dancer.rotation.y = menu ? 0.095 * sway : Math.atan2(stackX, 4.52) + 0.067 * sway
    bounce.position.set(0.04 * sway, 0.43 - 0.039 * kick, 0)
    bounce.rotation.z = 0.055 * sway
    head.rotation.set(0.05 + 0.075 * kick, 0.084 * Math.sin(b * Math.PI * 0.5), 0.047 * sway)
    tail.rotation.z = -0.07 + 0.056 * Math.sin(b * Math.PI - 0.7)
    for (const [i, side] of sides.entries()) {
      const s = i ? 1 : -1
      const flash = reduced || menu ? 0 : Math.max(0, 1 - (t - struck[i]) * 4.5)
      u.hit.value.setComponent(i, flash)
      const step = Math.max(0, s * sway)
      side.stack.position.set(s * stackX, -0.1, -0.32)
      side.stack.rotation.y = -s * (Math.atan2(stackX, 4.52) - 0.29)
      side.stack.scale.setScalar(scale)
      side.bass.forEach((cone, j) => {
        cone.position.z = 0.325 + 0.017 * (kick + flash) * (j ? 0.52 : 1)
      })
      side.chime.visible = menu && camera.aspect > 1.53
      side.chime.position.y = 1.385 + 0.025 * Math.sin(time * 3 + i * 2)
      side.chime.scale.setScalar(0.87)
      side.chime.rotation.set(0.1, 0.38 * Math.cos(time * 2.4 + i), -0.25 + 0.17 * sway * s)
      side.truss.position.x = s * (menu ? 1.435 : 1.638) * camera.aspect
      side.lamp.rotation.z = -s * (0.38 + 0.23 * Math.sin(time * 1.46 + i * 3))
      side.arm.rotation.z = s * (0.083 + 0.36 * sway * s + 0.48 * flash)
      side.arm.rotation.x = -0.11 * step - 0.21 * flash
      side.foot.position.set(s * (0.158 + 0.043 * step), 0.19 + 0.083 * step, 0.031 * step)
      side.foot.rotation.z = s * 0.124 * step
    }
    renderer.render(scene, camera)
    return true
  }
  function releaseBuffers() {
    const materials = new Set<T.Material>()
    scene.traverse((node) => {
      if (node instanceof T.Mesh) {
        node.geometry.dispose()
        materials.add(node.material)
      }
    })
    materials.forEach((material) => material.dispose())
  }
  function dispose() {
    releaseBuffers()
    renderer.dispose()
  }
  return { draw, dispose }
}
