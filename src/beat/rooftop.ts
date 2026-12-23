import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import decoderScript from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'
import { lights } from './lighting'
import { bindDancer } from './dancer'

// All meshes come from art/rooftop.blend. Origin at the turntable surface,
// Y up, artist facing +Z. Use a separate context from the hand detector.
export async function loadStage() {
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
  return { scene, light, part, dancer: bindDancer(part) }
}

export async function rooftop(canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
  const { scene, light, part, dancer } = await loadStage()
  const wheel = part('Wheel')
  const sides = ['L', 'R'].map((tag) => ({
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
  let turnAt = -Infinity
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
    if (last !== song) {
      // Finish a turn even if several tracks are skipped in quick succession.
      if (last >= 0 && menu && t - turnAt >= 0.94) turnAt = t
      light.select(song)
    }
    if (!menu || reduced) turnAt = -Infinity
    const turn = Math.min(1, (t - turnAt) / 0.94)
    const jump = turn < 1 ? Math.sin(turn * Math.PI) ** 2 : 0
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
    u.jump.value = jump
    const blink = (time + 0.2) % 4.23
    u.blink.value = reduced ? 0 : Math.max(jump, Math.max(0, 1 - Math.abs(blink - 3.16) * 12))
    u.time.value = time
    wheel.rotation.z = -time * 0.115
    // Move the stage equipment to the clear strips outside the camera.
    const halfWidth = 1.39 * camera.aspect
    const stackX = menu ? Math.min(1.53, 0.735 * halfWidth) : halfWidth * (live ? 0.83 : 0.817)
    const scale = menu ? Math.min(1, halfWidth * 0.53) : Math.min(1, halfWidth * (live ? 0.354 : 0.397))
    u.stackX.value = stackX
    dancer.root.scale.setScalar(menu ? Math.min(0.925, halfWidth * 0.53) : scale * 0.392)
    dancer.root.position.set(menu ? 0 : -stackX, menu ? 0.063 * jump : 1.31 * scale - 0.1, menu ? 0 : -0.32)
    for (const [i, side] of sides.entries()) {
      const s = i ? 1 : -1
      const flash = reduced || menu ? 0 : Math.max(0, 1 - (t - struck[i]) * 4.5)
      u.hit.value.setComponent(i, flash)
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
    }
    dancer.pose(b, menu ? 0 : Math.atan2(stackX, 4.52), u.hit.value.x, u.hit.value.y, turn)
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
