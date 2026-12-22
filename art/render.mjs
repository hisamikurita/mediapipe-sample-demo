// Offline stills from the Blender meshes, using the same toon lighting as the game.
// Load this module from Vite in a desktop browser. See ARTWORK.md for export steps.
import { vehicleIds, titleAngles as angles, titleImage, rearImage, rivalGrid } from '../src/vehicles.ts'
import { Box3, OrthographicCamera, Vector3 } from 'three'
import { bindPaws } from '../src/three/paws.ts'
import { World } from '../src/three/scene.ts'
import { loadAssets } from '../src/three/assets.ts'
import { Race } from '../src/race.ts'
import { startLine } from '../src/track.ts'

// Render only the sky and flying props. The flat renderer projects the
// fork and the competitors over this plate using the live race coordinates.
export function orbitPlate(world) {
  const { camera, scene, engine, orbit } = world
  const view = new Race()
  view.distance = 535
  view.elapsed = 10
  view.speed = 53
  world.draw(view, 0)
  const hidden = scene.children.filter(obj => obj.visible && !obj.isLight && obj !== orbit.group)
  for (const obj of hidden) obj.visible = false
  engine.setPixelRatio(1)
  engine.setSize(1600, 900, false)
  engine.render(scene, camera)
  const plate = engine.domElement.toDataURL('image/webp', .92)
  for (const obj of hidden) obj.visible = true
  return plate
}

export async function render(venueOnly = false) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true, preserveDrawingBuffer: true })
  const race = new Race()
  const assets = await loadAssets()
  const world = new World(canvas, context, race, assets)
  const { camera, scene, engine, sky, wheel, bars, players, rivals } = world
  world.draw(race, 0)
  engine.setPixelRatio(1)
  engine.setClearAlpha(0)
  const files = { 'backdrop-orbit.webp': orbitPlate(world) }
  world.draw(race, 0)
  function photograph(name, width, height, fov, position, target, dx = 0, dy = 0) {
    engine.setSize(width, height, false)
    camera.fov = fov
    camera.setViewOffset(width, height, -dx * width, -dy * height, width, height)
    camera.position.set(...position)
    camera.lookAt(...target)
    sky.position.copy(camera.position)
    world.relay.group.visible = world.stage.group.visible = false
    engine.render(scene, camera)
    if (name) files[name + '.webp'] = canvas.toDataURL('image/webp', width > 2400 ? 0.91 : 0.96)
  }

  // Clean plates for the Canvas fallback, with the same Blender scenery.
  for (const [name, station] of [['pearl', 905], ['sea', 1464], ['azure', 2120]]) {
    const view = new Race()
    view.distance = station
    world.draw(view, 0)
    players.racer.group.visible = wheel.visible = false
    world.stage.group.visible = world.relay.group.visible = world.exhaust.plume.visible = false
    for (const { object } of assets.blocks) {
      if (/^(Causeway|Buoy|Lip|Turbo|Arch|Route_board|Split|Fork_sign)/.test(object.name)) object.visible = false
    }
    camera.rotation.x -= .015
    camera.rotation.z = 0
    engine.render(scene, camera)
    files['backdrop-' + name + '.webp'] = canvas.toDataURL('image/webp', .92)
  }
  world.draw(race, 0)
  wheel.visible = false
  world.exhaust.plume.visible = false
  for (const prefix of ['Arch_', 'Meter_']) scene.getObjectByName(prefix + startLine).visible = false
  for (const rival of rivals) rival.group.visible = false
  for (const id of vehicleIds) {
    const vehicle = players[id].group
    vehicle.visible = true
    if (id === 'tandem') vehicle.getObjectByName('PassengerHead').rotation.set(0, 0.3, -0.14)
    vehicle.position.set(0, 0.014, 0)
    vehicle.rotation.set(0, angles[id], 0)
    photograph(titleImage(id), 2560, 1440, 44,
      [-0.85, 2.11, 6.06], [0, 1.07, 0], 0.247, 0.081)
    vehicle.visible = false
  }

  // Transparent thumbnails and compatibility sprites share the in-game meshes.
  for (const { object } of assets.blocks) {
    if (/^(Causeway|Chequered|Turbo|Route_board)/.test(object.name) || object.material?.name === 'Audience')
      object.visible = false
  }
  photograph('sky', 2400, 780, 31, [0, 2.4, 7], [1.4, 4.3, -8])
  // The leader badge uses the same face and costume as each live driver.
  assets.harbour.visible = false
  for (const [id, car] of [players.racer, ...rivals].entries()) {
    const model = car.group
    model.visible = true
    model.position.set(0, 0, 0)
    model.rotation.set(0, Math.PI, 0)
    model.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(model.getObjectByName('PatchyHead'))
    const focus = bounds.getCenter(new Vector3())
    const span = bounds.getSize(new Vector3()).x
    const eye = focus.clone().add(new Vector3(0, .08, 4.1).multiplyScalar(span))
    photograph('driver-' + id, 152, 152, 14.7, eye.toArray(), focus.toArray())
    model.visible = false
  }
  if (venueOnly) {
    engine.dispose()
    return files
  }
  for (const id of vehicleIds) {
    const vehicle = players[id].group
    vehicle.visible = true
    vehicle.rotation.set(0, id === 'tandem' ? 1.97 : angles[id] - 0.15, 0)
    photograph('select-' + id, 300, 196, 20, [0, 2.66, 9.1], [0, 1.1, 0])
    vehicle.rotation.set(0, 0, 0)
    photograph(rearImage(id), 512, 448, 14.5, [0, 2.3, 11.5], [0, 1.12, 0])
    players[id].animate({ distance: 1500, speed: 48, steer: 0, lateral: 0, x: 0 }, 0, 0, false, .4)
    photograph('foil-' + id, 512, 448, 16, [3.45, 3.2, 10.1], [0, .94, 0])
    // Canvas-only pose sheet. Four land glances, four board glances, then a
    // weight-transfer cycle, all rendered through the real player rig.
    const sheet = document.createElement('canvas')
    sheet.width = 4 * 256
    sheet.height = 6 * 224
    const ctx = sheet.getContext('2d')
    for (let i = 0; i < 24; i++) {
      const phase = Math.max(0, i - 8) * Math.PI / 8
      const glance = i < 8 ? [-1, -.5, .5, 1][i % 4] : 0
      const distance = i < 4 ? 0 : 480 * Math.PI + phase * 24
      players[id].animate({distance, speed: 48, steer: 0, lateral: 0, x: 0}, 0, phase / 2.2, i >= 8, .4, undefined, glance, Math.abs(glance))
      if (i < 4) photograph(null, 256, 224, 14.5, [0, 2.3, 11.5], [0, 1.12, 0])
      else photograph(null, 256, 224, 16, [3.45, 3.2, 10.1], [0, .94, 0])
      ctx.drawImage(canvas, i % 4 * 256, Math.floor(i / 4) * 224)
    }
    files['motion-' + id + '.webp'] = sheet.toDataURL('image/webp', .9)
    vehicle.visible = false
  }
  for (const [i, car] of rivals.slice(0, rivalGrid.length).entries()) {
    car.group.visible = true
    car.group.position.set(0, 0, 0)
    car.group.rotation.set(0, 0, 0)
    photograph('car-' + (i + 1), 512, 448, 14.5, [0, 2.3, 11.5], [0, rivalGrid[i] === 'racer' ? 1 : 1.12, 0])
    car.animate({ distance: 1500, speed: 43, steer: 0, lateral: 0, x: 0 }, 0, 2, true, .4)
    photograph('board-' + (i + 1), 512, 448, 16, [3.45, 3.2, 10.1], [0, .94, 0])
    car.group.visible = false
  }
  // The camera guide and Canvas renderer use the same rig as the live 3D HUD.
  // An orthographic pass keeps the grip centres registered to the palm coordinates.
  for (const [control, name, width, height] of [[wheel, 'wheel', 840, 840], [bars, 'bars', 1050, 520]]) {
    const drawPaws = bindPaws(control)
    const lens = new OrthographicCamera(-width / 500, width / 500, height / 500, -height / 500, .01, 10)
    lens.position.z = 4
    engine.setSize(width, height, false)
    control.visible = true
    scene.attach(control)
    control.position.set(0, 0, 0)
    control.rotation.set(0, 0, 0)
    control.scale.setScalar(1)
    for (const [suffix, grip] of [['', 1], ['-loose', .5], ['-open', 0], ['-empty', 0]]) {
      drawPaws([grip, grip])
      for (const side of ['L', 'R']) control.getObjectByName('DriverPaw' + side).visible = suffix !== '-empty'
      engine.render(scene, lens)
      files[name + suffix + '.webp'] = canvas.toDataURL('image/webp', .96)
    }
    control.visible = false
    if (name === 'wheel') {
      const palm = control.getObjectByName('DriverPawR')
      scene.attach(palm)
      palm.visible = true
      palm.position.set(0, 0, 0)
      engine.setSize(200, 200, false)
      const closeUp = new OrthographicCamera(-.4, .4, .4, -.4, .01, 10)
      closeUp.position.z = 4
      engine.render(scene, closeUp)
      files['wheel-palm.webp'] = canvas.toDataURL('image/webp', .96)
      scene.remove(palm)
    }
  }
  engine.dispose()
  return files
}
