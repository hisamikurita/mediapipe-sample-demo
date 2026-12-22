// Offline social card, photographed with the game’s own vehicle rig and lighting.
import { World } from '../src/three/scene.ts'
import { loadAssets } from '../src/three/assets.ts'
import { Race } from '../src/race.ts'

export async function poster() {
  const w = 1200, h = 630, scale = 2
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
  const assets = await loadAssets()
  const world = new World(canvas, gl, new Race(), assets)
  const { camera, engine, scene, players, sky } = world
  world.preview('racer', 0, .45)
  const car = players.racer
  world.exhaust.plume.visible = false
  car.group.position.set(0, .014, 0)
  car.group.rotation.set(0, 2.42, 0)
  car.animate({ speed: 23, lateral: 0, distance: 1, steer: -.5, x: 0 }, 0, .61, true, .36, undefined, -.29, 0, 1)

  engine.setPixelRatio(1)
  engine.setSize(w * scale, h * scale, false)
  engine.setClearAlpha(0)
  camera.fov = 34
  camera.setViewOffset(w, h, -247, 22, w, h)
  camera.position.set(-.95, 1.84, 6.16)
  camera.lookAt(0, 1.23, 0)
  camera.rotateZ(-.105)
  sky.position.copy(camera.position)
  const card = document.createElement('canvas')
  card.width = w * scale
  card.height = h * scale
  const c = card.getContext('2d')
  c.scale(scale, scale)

  // Give the front bumper room to break across the diagonal.
  car.group.visible = false
  engine.render(scene, camera)
  // A shallow depth of field separates the driver from the grandstand.
  c.drawImage(canvas, 0, 0, w, h)
  c.save()
  c.globalAlpha = .14
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5
    c.drawImage(canvas, 1.8 * Math.sin(a), 1.8 * Math.cos(a), w, h)
  }
  c.restore()
  c.save()
  c.transform(1, 0, -.21, 1, 0, 0)
  const blue = c.createLinearGradient(0, 0, 600, h)
  blue.addColorStop(0, '#0889e9')
  blue.addColorStop(1, '#064cbb')
  c.fillStyle = blue
  c.fillRect(0, 0, 658, h)
  const check = c.createLinearGradient(0, 0, 0, h)
  check.addColorStop(0, '#ffffff1e')
  check.addColorStop(.24, '#ffffff00')
  check.addColorStop(.73, '#07399200')
  check.addColorStop(1, '#07399264')
  c.fillStyle = check
  for (let row = 0; row < 11; row++)
    for (let col = row % 2; col < 11; col += 2)
      c.fillRect(col * 60, row * 60 - 8, 60, 60)
  c.fillStyle = '#34c5ff'
  c.fillRect(658, 0, 8, h)
  c.restore()

  const logo = document.querySelector('h1 img')
  await logo.decode()
  c.drawImage(logo, 58, 164, 490, 490 * 217 / 528)
  // The stage symbol embeds the same heart as the vehicle badge. Keep that
  // reference inside the standalone SVG so it also survives JPEG export.
  const heart = document.querySelector('#i-heart').outerHTML
  const icons = [...document.querySelectorAll('.mission use')]
  for (const [i, icon] of icons.entries()) {
    const svg = document.querySelector(icon.getAttribute('href'))
    const image = new Image()
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs>' + heart + '</defs>' + svg.innerHTML + '</svg>')
    await image.decode()
    const x = 97 + i * 112
    c.drawImage(image, x, 402, 54, 54)
    if (i < icons.length - 1) {
      c.fillStyle = '#b6e5ff'
      for (let j = 0; j < 3; j++) c.fillRect(x + 64 + 14*j, 428, 8, 3)
    }
  }
  assets.harbour.visible = false
  car.group.visible = true
  engine.render(scene, camera)
  c.drawImage(canvas, 0, 0, w, h)
  engine.dispose()
  const output = document.createElement('canvas')
  output.width = w
  output.height = h
  output.getContext('2d').drawImage(card, 0, 0, w, h)
  return output.toDataURL('image/jpeg', .95)
}
