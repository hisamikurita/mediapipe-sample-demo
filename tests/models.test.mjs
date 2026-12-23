import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Object3D, PropertyBinding, Vector3 } from 'three'
import { bindDancer } from '../src/beat/dancer.ts'
import { SurfRig, posePaw } from '../src/three/surf.ts'
import { surfBalance } from '../src/motion.ts'
import { boosts, center, finish } from '../src/race.ts'
import { deck, heading, roadEdgeAt, forks, orbit, startLine, voyage } from '../src/track.ts'

// GLB accessor bounds and node transforms are available even without Web Workers.
// The browser uses DRACOLoader to expand the indexed geometry at play time.
async function loadModel(name) {
  const file = await readFile(new URL('../public/models/' + name + '.glb', import.meta.url))
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(8), file.length)
  const header = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  const { asset, meshes, materials, accessors, nodes, bufferViews } = header
  assert.match(asset.generator, /Blender/)
  let triangles = 0
  for (const mesh of meshes)
    for (const part of mesh.primitives) {
      const { POSITION, NORMAL, COLOR_0 } = part.attributes
      const compressed = part.extensions.KHR_draco_mesh_compression
      assert.ok(bufferViews[compressed.bufferView].byteLength > 0)
      const count = accessors[POSITION].count
      assert.ok(count > 0, mesh.name)
      assert.equal(accessors[COLOR_0]?.count, count, mesh.name + ' needs Palette colours')
      assert.equal(accessors[NORMAL]?.count, count, mesh.name + ' needs normals')
      triangles += accessors[part.indices].count / 3
    }
  const byName = new Map(nodes.map((n) => [n.name, n]))
  function node(label) {
    const result = byName.get(label)
    assert.ok(result, label)
    return result
  }
  const primitive = (label) => meshes[node(label).mesh].primitives[0]
  const bounds = (label) => accessors[primitive(label).attributes.POSITION]
  return { node, nodes, meshes, accessors, triangles, bounds, bytes: file.length, material: (label) => materials[primitive(label).material].name }
}

test('the PAW BEAT stage has its own movable dancer, lights and stereo cabinets', async () => {
  const kit = await loadModel('rooftop')
  assert.ok(kit.bytes < 1000000 && kit.triangles <= 100000)
  assert.equal(kit.material('Sky'), 'Twilight')
  assert.equal(kit.material('Skyline'), 'Windows')
  const children = name => kit.node(name).children.map(i => kit.nodes[i].name)
  assert.ok(children('Dancer').includes('Bounce'))
  for (const part of ['Head', 'Tail', 'ArmL', 'ArmR']) assert.ok(children('Bounce').includes(part))
  for (const tag of ['L', 'R']) {
    for (const part of ['Bass' + tag + '0', 'Bass' + tag + '1'])
      assert.ok(children('Stack' + tag).includes(part))
    assert.ok(children('Truss' + tag).includes('Spot' + tag))
    assert.equal(kit.material('Beam' + tag), 'Beam')
    assert.ok(kit.node('Chime' + tag))
    const foot = 'Foot' + tag
    assert.ok(Math.abs(kit.bounds(foot).min[1] + kit.node(foot).translation[1]) < .001)
    assert.ok(Math.abs(kit.bounds('Cabinet' + tag).max[1] - 1.31) < .001)
  }
})

test('Patchy turns in 3D, plants a foot on each step and raises the matching paw', async () => {
  const kit = await loadModel('rooftop')
  const objects = kit.nodes.map(node => {
    const part = new Object3D()
    part.name = node.name
    if (node.translation) part.position.fromArray(node.translation)
    if (node.rotation) part.quaternion.fromArray(node.rotation)
    return part
  })
  for (const [i, node] of kit.nodes.entries())
    for (const child of node.children ?? []) objects[i].add(objects[child])
  const part = name => objects.find(o => o.name === name)
  const { pose, root } = bindDancer(part)
  const paw = tag => part('Paw' + tag).localToWorld(new Vector3(tag === 'L' ? -.169 : .169, -.13, .35))
  pose(0, 0, 0, 0)
  const idle = paw('L')
  pose(0, 0, 1, 0)
  assert.ok(paw('L').y > idle.y && paw('R').y === idle.y)
  pose(0, 0, 0, 1)
  assert.ok(paw('R').y > idle.y && paw('L').y === idle.y)
  pose(0, 0, 0, 0, .5)
  assert.ok(root.getWorldDirection(new Vector3()).z < -.99)
  pose(0, 0, 0, 0, 1)
  assert.ok(paw('L').distanceTo(idle) < .0001)
  for (let i = 0; i <= 48; i++) {
    pose(i / 12, 0, 0, 0)
    const floor = Math.min(...['FootL', 'FootR'].map(foot => part(foot).position.y + kit.bounds(foot).min[1]))
    assert.ok(Math.abs(floor) < .001)
  }
})

test('the orbital kit covers the full gap between the harbour and the first tunnel', async () => {
  const kit = await loadModel('orbit')
  assert.ok(kit.bytes < 1000000 && kit.triangles <= 70000)
  for (const part of ['Celestial', 'Night', 'Earth', 'Dawn', 'Satellite moon', 'Relay station',
    'Meteor 0', 'Meteor 1', 'Meteor 2', 'Ice chip']) kit.node(part)
  for (let s = orbit.start; s < voyage.entry; s += 120) {
    const id = String(s).padStart(4, '0')
    const { min, max } = kit.bounds('Causeway ' + id)
    const ends = [s, s + 120].flatMap(q => [-1, 1].map(side => -q - deck(q,side * (roadEdgeAt(q) + .2)).offset * Math.sin(heading(q))))
    assert.ok(Math.abs(max[2] - Math.max(...ends)) < .001 && Math.abs(min[2] - Math.min(...ends)) < .001)
    kit.node('Guidance ' + id)
  }
  const plate = await readFile(new URL('../public/backdrop-orbit.webp', import.meta.url))
  assert.equal(plate.toString('ascii', 8, 12), 'WEBP')
})

test('crew kit contains the face, tailored accessories and a raised paper heart', async () => {
  const kit = await loadModel('crew')
  assert.ok(kit.triangles < 30000 && kit.bytes < 250000)
  for (const name of ['Muzzle', 'Eyes', 'Nose', 'Squeeze', 'Spark', 'Tongue', 'Spectacles', 'Lapels', 'Ribs', 'Paper heart'])
    kit.node(name)
  const { rivalGrid } = await import('../src/vehicles.ts')
  for (const [i] of rivalGrid.entries()) {
    for (const kind of ['car', 'board']) {
      const bytes = await readFile(new URL(`../public/${kind}-${i+1}.webp`, import.meta.url))
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    }
  }
})

test('Blender car and lighter rivals have independent suspension, tyre and exhaust pivots', async () => {
  const racer = await loadModel('racer')
  const traffic = await loadModel('traffic')
  assert.ok(racer.triangles > traffic.triangles * 3)
  assert.ok(racer.triangles <= 180000)
  assert.ok(traffic.triangles <= 30000)
  assert.ok(racer.bounds('Controller').count)
  assert.equal(racer.material('Polished edging'), 'Alloy')
  assert.equal(racer.material('Tinted glass'), 'Glass')
  for (const { node, nodes, material } of [racer, traffic]) {
    const children = node('Honey').children.map((i) => nodes[i].name)
    for (const name of ['Suspension', 'Boost', 'FrontL', 'FrontR', 'RearL', 'RearR'])
      assert.ok(children.includes(name))
    for (const name of ['FrontL', 'FrontR']) assert.ok(node(name).translation[2] < 0)
    assert.equal(material('Lemon paint'), 'Paint')
  }
})

test('Patchy sits facing forward in the player convertible with both paws on the wheel', async () => {
  const { nodes, node, bounds, material, bytes } = await loadModel('racer')
  const children = (name) => node(name).children.map((id) => nodes[id].name)
  const cockpit = children('Suspension')
  for (const name of ['Patchy', 'PatchyGrip', 'Leather cockpit', 'Windshield'])
    assert.ok(cockpit.includes(name))
  assert.ok(children('Patchy').includes('PatchyHead'))
  assert.ok(children('PatchyHead').includes('Patchy ears'))
  assert.ok(children('PatchyTail').includes('Heart balloon'))
  assert.equal(material('Windshield'), 'Windscreen')
  assert.equal(material('Patchy coat'), 'Plush')
  // GLB forward is -Z. The muzzle sits ahead of the head, above the glass.
  assert.ok(bounds('Patchy muzzle').max[2] < 0)
  assert.ok(node('PatchyHead').translation[1] + bounds('Patchy muzzle').min[1] > bounds('Windshield').max[1])
  assert.ok(node('PatchyTail').translation[2] > 0)
  for (const name of ['Cockpit wheel', 'Patchy paws']) assert.ok(children('PatchyGrip').includes(name))
  assert.deepEqual(node('Cockpit wheel').translation, node('Patchy paws').translation)
  assert.ok(bytes < 1_000_000)
  const traffic = await loadModel('traffic')
  assert.ok(!traffic.nodes.some((n) => n.name.startsWith('Patchy')))
})

test('Blender board, surf and tunnels match the playable regions', async () => {
  const { voyage, openEdge, onWater } = await import('../src/track.ts')
  const { node, nodes, material, bytes, triangles } = await loadModel('voyage')
  assert.ok(bytes < 2_000_000 && triangles < 450_000)
  const parts = node('Surfboard').children.map(index => nodes[index].name)
  for (const name of ['Porcelain', 'Impellers', 'Stance', 'Pulse', 'Wake']) assert.ok(parts.includes(name))
  assert.equal(material('Peach shell ' + voyage.entry), 'Portal')
  assert.equal(material('Azure shell ' + voyage.shore), 'Portal')
  assert.equal(material('Barrel ' + voyage.sea), 'Surf')
  const road = await loadModel('harbour')
  for (let s = 0; s < finish; s += 120) {
    const station = String(s).padStart(4, '0')
    const tunnel = openEdge(s) && s >= voyage.entry
    const expected = onWater(s) ? 'Surf' : tunnel ? (s < voyage.sea ? 'Opal' : 'Midnight') : 'Road'
    assert.equal(road.material('Causeway ' + station), expected)
    assert.equal(road.nodes.some(o => o.name === 'Lip ' + station), tunnel)
  }
})

test('surfing plants one pair of short paws and restores the seated pose on land', async () => {
  // Rebuild the exported pivots without decoding mesh buffers or starting WebGL.
  function hierarchy(model, node) {
    const obj = new Object3D()
    obj.name = PropertyBinding.sanitizeNodeName(node.name)
    if (node.translation) obj.position.fromArray(node.translation)
    if (node.rotation) obj.quaternion.fromArray(node.rotation)
    if (node.scale) obj.scale.fromArray(node.scale)
    for (const index of node.children ?? []) obj.add(hierarchy(model, model.nodes[index]))
    return obj
  }
  const voyage = await loadModel('voyage')
  const board = hierarchy(voyage, voyage.node('Surfboard'))
  const sole = voyage.bounds('Stance').min[1]
  const { vehicleIds } = await import('../src/vehicles.ts')
  for (const id of vehicleIds) {
    const model = await loadModel(id)
    const car = hierarchy(model, model.node('Honey'))
    const rider = car.getObjectByName('Patchy')
    const rig = new SurfRig(car, board)
    const feet = rider.getObjectByName('Stance')
    const seat = rider.getObjectByName('SeatedFeet')
    const foil = car.getObjectByName('Surfboard')
    const arm = car.getObjectByName('RiderPawL')
    const head = rider.getObjectByName('PatchyHead')
    const rest = head.getWorldPosition(new Vector3())
    let previous
    for (const [ride, s] of [[0, 0], [0, 1197], [1, 1410], [1, 1470], [1, 2027], [0, 2090]]) {
      const pose = ride ? surfBalance(s, 1, s / 50, 0) : undefined
      rig.update(ride, 1, s / 50, 0, pose)
      posePaw(arm, ride, 1, 0, pose)
      const location = head.getWorldPosition(new Vector3())
      if (ride === 1) {
        if (previous) assert.ok(previous.distanceTo(location) > .1, id)
        previous = location
      }
      assert.equal(foil.visible, !!ride)
      assert.deepEqual(foil.scale.toArray(), [1, 1, 1])
      assert.equal(feet.visible, ride > 0)
      assert.equal(seat.visible, !ride)
      if (!ride) {
        assert.ok(rest.distanceTo(location) < 1e-6)
        assert.equal(arm.scale.z, 1)
        assert.ok(Math.abs(rider.position.y) < 1e-9)
        assert.equal(seat.scale.y, 1)
      } else if (!seat.visible) {
        assert.ok(arm.scale.z < .75)
        const contact = foil.worldToLocal(feet.localToWorld(new Vector3(0, sole, 0)))
        assert.ok(Math.abs(contact.y - .337) < .002, id)
        assert.equal(feet.scale.y, 1)
      }
    }
  }
})

test('Blender track, arches and boost pads line up with race physics', async () => {
  const { node, bounds, nodes } = await loadModel('harbour')
  for (const name of [
    'Sky',
    'Cherry',
    'Sky wheel',
    'Marquee 0', 'Fans 0', 'Sound system', 'Firework',
    'Balloon',
    'Meter 14', 'Meter 3000', 'Heart receiver',
    'Festival span',
    'Chequered line ' + finish,
  ])
    node(name)
  for (let s = 0; s < finish; s += 120) {
    const { min, max } = bounds('Causeway ' + String(s).padStart(4, '0'))
    assert.ok(min[2] <= -s - 120 && max[2] >= -s, 'track at ' + s)
  }
  node('Chequered line ' + startLine)
  for (const { start } of forks) {
    node('Split ' + start)
    node('Fork sign ' + start)
    const sign = 'Route board ' + start
    // Leave a second to choose a branch after going under the sign at boost speed.
    const station = -node(sign).translation[2]
    assert.ok(station < start - 73 && station > start - 160)
    assert.ok(Math.abs(node(sign).translation[0] - center(station)) < .001)
  }
  for (const s of [startLine, 1000, 2000, finish]) {
    const [x, , z] = node('Arch ' + s).translation
    assert.ok(Math.abs(z + s) < 0.001 && Math.abs(x - center(s)) < 0.001)
  }
  assert.equal(nodes.filter((n) => n.name.startsWith('Turbo ')).length, boosts.length + forks.length)
  for (const pad of boosts) for (const other of pad.paired ? [false, true] : [false]) {
    const distance = pad.distance
    const x = other ? -pad.x : pad.x
    const { min, max } = bounds('Turbo ' + distance + (other ? ' alternate' : ''))
    // The whole 12 m pad follows the bend, including its white border.
    const xs = [], zs = []
    for (let s = distance - 3; s <= distance + 9; s += .5) {
      for (const dx of [-1.58, 1.58]) {
        const { offset } = deck(s, x + dx)
        xs.push(center(s) + offset * Math.cos(heading(s)))
        zs.push(-s - offset * Math.sin(heading(s)))
      }
    }
    for (const [axis, coords] of [[0, xs], [2, zs]]) {
      assert.ok(Math.abs(min[axis] - Math.min(...coords)) < .001, 'pad start ' + distance)
      assert.ok(Math.abs(max[axis] - Math.max(...coords)) < .001, 'pad end ' + distance)
    }
  }
})

test('Festival structures and close-up foliage stay registered on their linked models', async () => {
  const { node, nodes, material, bytes } = await loadModel('harbour')
  assert.ok(bytes <= 5_000_000, 'compressed scenery budget')
  assert.equal(material('Bay'), 'Bay')
  for (const [prefix, count] of [['Fans ', 3], ['Marquee ', 4]]) {
    const copies = nodes.filter(n => n.name.startsWith(prefix))
    assert.equal(new Set(copies.map(n => n.mesh)).size, count)
    assert.ok(copies.length > count * 10)
  }
  for (const [base, detail, layer] of [
    ['Marquee ', 'Kiosk ', 'Kiosk'],
    ['Terrace ', 'Awning ', 'Canopy'],
    ['Terrace ', 'Stage display ', 'Screen'],
    ['Sky wheel', 'Wheel lights', 'Bulbs'],
    ['Festival span', 'Pennants', 'Canvas'],
    ['Festival span', 'Fairy lights', 'Bulbs'],
    ['Cherry', 'Petals', 'Spray'],
    ['Maple', 'Leaves', 'Spray'],
    ['Verge', 'Wildflowers', 'Spray'],
  ]) {
    const objects = nodes.filter((n) => n.name.startsWith(base))
    assert.ok(objects.length > 0)
    const unique = new Set(objects.map((n) => n.mesh)).size
    assert.ok(objects.length > unique, base + ' should reuse linked meshes')
    for (const object of objects) {
      const overlay = node(detail + object.name.slice(base.length))
      assert.equal(material(overlay.name), layer)
      for (const key of ['translation', 'rotation', 'scale'])
        assert.deepEqual(overlay[key], object[key], overlay.name)
    }
  }
})

test('Stands, tents, audio stacks and Ferris wheels stay clear of the racing surface', async () => {
  const { nodes, bounds } = await loadModel('harbour')
  for (const { name, translation, scale = [1, 1, 1] } of nodes) {
    if (!/^(Terrace |Awning |Stage display |Marquee |Kiosk |Sound system|Sky wheel)/.test(name)) continue
    const [x, , z] = translation
    const { min, max } = bounds(name)
    // Enclose the rotated footprint in a circle and include the guard rails.
    const extent = (i) => Math.max(Math.abs(min[i]), Math.abs(max[i])) * scale[i]
    const radius = Math.hypot(extent(0), extent(2))
    const reach = Math.max(...forks.map(f => f.spread * (1 + Math.abs(f.skew)))) + 7 + radius
    for (let s = Math.max(0, Math.floor(-z - reach)); s <= Math.min(finish, -z + reach); s++) {
      for (const side of [-1, 1]) {
        const lane = side * roadEdgeAt(s) / 2
        const offset = deck(s, lane).offset, a = heading(s)
        const d = Math.hypot(center(s) + offset*Math.cos(a) - x, s + z + offset*Math.sin(a))
        assert.ok(d > radius + roadEdgeAt(s) / 2 + .32, name + ' at ' + s + ' m')
      }
    }
  }
})

test('garage models have the correct axles, controls and forward-facing riders', async () => {
  const { vehicleIds, twoWheels, outlines } = await import('../src/vehicles.ts')
  for (const id of vehicleIds) {
    const { node, nodes, meshes, accessors, bytes, triangles, material } = await loadModel(id)
    assert.ok(bytes < 1_000_000 && triangles < 200000, id)
    const children = (name) => node(name).children.map((i) => nodes[i].name)
    const two = twoWheels(id)
    const chassis = children(two ? 'Lean' : 'Honey')
    for (const name of ['Suspension', 'Boost', ...(two ? ['Front', 'Rear'] : ['FrontL', 'FrontR', 'RearL', 'RearR'])])
      assert.ok(chassis.includes(name), id + ' ' + name)
    assert.ok(children('PatchyGrip').includes(two ? 'Handlebar' : 'Cockpit wheel'))
    assert.ok(children('PatchyGrip').includes('Patchy paws'))
    for (const side of ['L', 'R']) {
      assert.ok(children('Patchy paws').includes('RiderPaw' + side))
      if (id !== 'racer' && id !== 'bike') continue
      const hand = 'DriverPaw' + side
      assert.ok(children(id === 'bike' ? 'BikeController' : 'Controller').includes(hand))
      assert.deepEqual(children(hand), ['PalmPrint' + side])
      assert.equal(node(hand).mesh, node('DriverPawR').mesh)
      assert.ok(!nodes.some(n => /^(Wrist|Finger|ClawTip|Dewclaw)/.test(n.name)))
      for (const label of [hand, 'PalmPrint' + side]) {
        assert.equal(material(label), 'Plush')
        const mesh = meshes[node(label).mesh]
        assert.deepEqual(mesh.extras.targetNames, ['Uncurl', 'Release'])
        const [part] = mesh.primitives
        assert.equal(part.targets.length, 2)
        for (const target of part.targets) {
          assert.equal(accessors[target.POSITION].count, accessors[part.attributes.POSITION].count)
          assert.equal(accessors[target.NORMAL].count, accessors[part.attributes.NORMAL].count)
        }
      }
    }
    assert.ok(!node('PatchyTail').scale?.some((value) => value < 0))
    if (two) {
      const [x, radius, z] = node('Front').translation
      assert.equal(x, 0)
      assert.ok(Math.abs(radius - z - outlines[id][0][1]) < 0.01)
      assert.ok(node('Rear').translation[2] > 0)
      assert.ok(chassis.includes('Fork'))
      assert.deepEqual(node('Fork').translation, node('Front').translation)
      for (const part of ['Front mudguard', 'Fork sliders', 'Brake and gaiters'])
        assert.ok(children('Fork').includes(part), id + ' ' + part)
      assert.equal(material('Air cooled twin'), 'Alloy')
    }
    if (id === 'bike') assert.ok(children('BikeController').includes('SpeedNeedle'))
    if (id === 'tandem') {
      assert.equal(material('Saddlebags and blanket'), 'Upholstery')
      assert.ok(children('Passenger').includes('PassengerHead'))
      assert.ok(node('Passenger').translation[2] > node('Rider').translation[2])
    } else assert.ok(!nodes.some((n) => n.name === 'Passenger'))
    for (const image of ['motion-' + id, 'foil-' + id, 'select-' + id, id === 'racer' ? 'harbour' : 'title-' + id, id === 'racer' ? 'car-0' : 'rear-' + id]) {
      const data = await readFile(new URL('../public/' + image + '.webp', import.meta.url))
      assert.equal(data.toString('ascii', 8, 12), 'WEBP')
    }
  }
})
