// From the Vite /02/ page, render the actual concert dancer without the stage.
// The square cells share one camera and a fixed foot anchor at (44%, 88%).
import { WebGLRenderer, PerspectiveCamera, Scene } from 'three'
import { loadStage } from '../src/beat/rooftop.ts'

export async function renderDancer() {
  const { dancer, light } = await loadStage()
  const scene = new Scene()
  scene.add(dancer.root)
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  const camera = new PerspectiveCamera(28.5, 1, 0.1, 12)
  camera.position.set(0, 1.36, 4.6)
  camera.lookAt(0, 0.89, 0)
  const cell = 384,
    columns = 6,
    rows = 4
  camera.setViewOffset(cell, cell, 0.06 * cell, 0, cell, cell)
  const sheet = document.createElement('canvas')
  sheet.width = cell * columns
  sheet.height = cell * rows
  const ctx = sheet.getContext('2d')
  renderer.setSize(cell * 2, cell * 2)
  light.select(0)
  const anchor = document.createElement('canvas')
  anchor.width = anchor.height = cell
  for (let i = 0; i < columns * rows; i++) {
    const beat = (4 * i) / (columns * rows)
    dancer.pose(beat, 0, 0, 0)
    light.uniforms.kick.value = Math.exp(-5 * (beat % 1))
    renderer.render(scene, camera)
    ctx.drawImage(renderer.domElement, (i % columns) * cell, Math.floor(i / columns) * cell, cell, cell)
    if (!i) anchor.getContext('2d').drawImage(renderer.domElement, 0, 0, cell, cell)
  }
  // Keep transparent gutters to prevent adjacent poses bleeding into a frame.
  for (let x = 0; x < columns; x++)
    for (let y = 0; y < rows; y++) {
      const rgba = ctx.getImageData(x * cell, y * cell, cell, cell).data
      for (let i = 0; i < cell; i++)
        for (const j of [0, 1, cell - 2, cell - 1]) {
          if (rgba[4 * (i * cell + j) + 3] || rgba[4 * (j * cell + i) + 3])
            throw Error('Clipped dancer at ' + x + ',' + y)
        }
    }
  renderer.dispose()
  return { pose: anchor.toDataURL(), dance: sheet.toDataURL() }
}
