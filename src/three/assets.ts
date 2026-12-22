import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import decoderScript from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url'
import decoderWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url'

import { vehicleIds, type Vehicle } from '../vehicles'
import type { Body } from '../collision'
import { fitDriver, outfits } from './crew'
import { TailRig } from './tail'
import { holding, type Grips } from '../gesture'
import { posePaw, SurfRig } from './surf'
import { onSwell, rideMode } from '../track'
import { surfBalance } from '../motion'
import { ears, surface } from './light'
import { detailSwitch, prepareMeshes } from './detail'
import { installOrbit, Orbit } from './orbit'
import { StageObjects } from './features'
import { SceneryMotion } from './portals'

function required(root: T.Object3D, name: string) {
  const node = root.getObjectByName(name)
  if (!node) throw new Error('Missing Blender object ' + name)
  return node
}

// Rake of the front sliders in art/moto.py, converted to glTF's Y-up coordinates.
const steeringAxis = new T.Vector3(0, 0.703, 0.254).normalize()

export class VehicleModel {
  readonly group: T.Object3D
  readonly balloon?: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  private body: T.Object3D
  private tires: { tire: T.Object3D; radius: number }[]
  readonly jets: T.Object3D
  private lean?: T.Object3D
  private fork?: T.Object3D
  private passenger?: T.Object3D
  private driver?: { head: T.Object3D; tail: TailRig; grip: T.Object3D; arms: T.Object3D[] }
  private finishes: { material: T.Material; alpha: number; blend: boolean }[] = []

  private details: ReturnType<typeof detailSwitch>[] = []
  private expression: ReturnType<typeof fitDriver>
  private surf: SurfRig

  constructor(source: T.Object3D, board: T.Object3D, crew: T.Group, paint = 0) {
    this.group = source.clone()
    this.body = required(this.group, 'Suspension')
    this.jets = required(this.group, 'Boost')
    if (this.group.getObjectByName('Patchy')) {
      this.balloon = required(this.group, 'Heart_balloon') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
      if (!paint) {
        this.balloon.material = this.balloon.material.clone()
        this.balloon.material.emissive.setHex(0xff463d)
      }
      this.balloon.geometry.computeBoundingBox()
      this.driver = {
        head: required(this.group, 'PatchyHead'),
        tail: new TailRig(
          required(this.group, 'Patchy_cord') as T.Mesh,
          this.balloon,
          !!this.group.getObjectByName('Passenger'),
        ),
        grip: required(this.group, 'PatchyGrip'),
        arms: ['RiderPawL', 'RiderPawR'].map(name => required(this.group, name)),
      }
    }
    this.lean = this.group.getObjectByName('Lean')
    if (this.lean) this.fork = required(this.lean, 'Fork')
    this.passenger = this.group.getObjectByName('PassengerHead')
    const axles = this.lean ? ['Front', 'Rear'] : ['FrontL', 'FrontR', 'RearL', 'RearR']
    this.tires = axles.map((name) => {
      const tire = required(this.group, name)
      return { tire, radius: tire.position.y }
    })
    this.surf = new SurfRig(this.group, board)
    this.expression = fitDriver(this.group, crew, outfits[paint - 1])
    this.group.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      const name = node.material.name
      if (paint !== 0 && name !== 'Shadow') {
        // A trailing rival can sit between the camera and the player after
        // a rear impact. Keep its opacity independent of every other car.
        if (name === 'Paint') node.material = surface(name, paint)
        this.finishes.push({ material: node.material, alpha: node.material.opacity, blend: node.material.transparent })
      }
      if (node.name === 'Patchy_ears') {
        if (!paint) node.material = node.material.clone()
        node.material.onBeforeCompile = ears
      }
      node.castShadow = !['Shadow', 'Decals', 'Windscreen'].includes(name)
      node.receiveShadow = node.castShadow
      if (paint) {
        if (node.geometry.index?.count >= 2700 && node.name !== 'Patchy_cord')
          this.details.push(detailSwitch(node))
        // The large silhouettes suffice for a rival's contact shadow.
        node.castShadow = ['Paint', 'Rubber'].includes(name) || node.name === 'Patchy_coat'
      }
    })
    this.jets.visible = false
  }

  setDistance(metres: number) {
    for (const change of this.details) change(metres > 9)
  }

  setOpacity(opacity: number) {
    for (const { material, alpha, blend } of this.finishes) {
      material.opacity = opacity * alpha
      if (material.transparent !== (blend || opacity < 1)) {
        material.transparent = blend || opacity < 1
        material.needsUpdate = true
      }
    }
  }

  resetTail() {
    this.driver?.tail.reset()
  }

  animate(body: Body, turbo: number, t: number, motion: boolean, revs: number, grips: Grips = holding, glance = 0, joy = 0, salute = 0, recoil = 0) {
    const { distance, steer } = body
    const ride = rideMode(distance)
    const carve = onSwell(distance)
    const balance = motion && ride ? surfBalance(distance, steer, t, turbo) : undefined
    this.surf.update(ride, steer, motion ? t : 0, turbo, balance, carve)
    if (this.lean) {
      // The lean pivot is at the tyre contact line. The shadow stays on the road.
      this.lean.rotation.z = -steer * (0.29 - carve * 0.14)
    } else this.body.rotation.z = steer * (0.041 - carve * 0.19)
    const rumble = motion ? (0.003 + 0.014 * revs) * Math.sin(t * 47) : 0
    this.body.position.y = (0.006 * Math.sin(distance * 1.3) + rumble) * (1 - ride)
    this.body.rotation.x = motion ? (0.011 * revs + rumble * 0.45) * (1 - ride) : 0
    this.fork?.quaternion.setFromAxisAngle(steeringAxis, -steer * 0.23)
    for (const { tire, radius } of this.tires) {
      const front = tire.position.z < 0
      tire.rotation.set(-distance / radius, front && !this.fork ? -steer * 0.23 : 0, 0, 'YXZ')
      if (front && this.fork) tire.quaternion.premultiply(this.fork.quaternion)
    }
    this.jets.visible = (turbo > 0 || (body.fall ?? 0) > .56) && ride < .5
    this.jets.scale.z = 0.77 + 0.23 * Math.sin(t * 43)
    if (this.driver) {
      const { head, grip, tail, arms } = this.driver
      for (const i of [0, 1]) posePaw(arms[i], ride, steer, 1 - grips[i], balance)
      this.expression(joy, t, Math.abs(recoil))
      const raised = Math.max(joy, salute)
      if (raised) {
        const arm = arms[glance < 0 ? 0 : 1]
        const sign = Math.sign(arm.position.x)
        // Open out from the shoulder first so the paw clears the cheek.
        arm.rotation.y -= sign * raised * 1.22 * (1 - ride)
        arm.rotation.z += sign * raised * (.92 + .25 * Math.sin(t * 13))
        arm.rotation.x += .73 * raised
      }
      const sway = motion ? Math.sin(t * 4.4) : 0
      const pitch = (balance?.pitch ?? 0) * ride
      const roll = (balance?.roll ?? 0) * ride
      const gaze = -steer * .24 - carve * (.62 + .17 * sway)
      head.rotation.set(Math.abs(recoil) * .26 + sway * .019 - pitch * .64 + .08 * Math.abs(glance) + .14 * joy,
        gaze * (1 - Math.abs(glance)) - glance * (1.85 + joy * .42),
        -steer * .084 - recoil * .32 - roll * .61 - glance * (.13 + joy * .12), 'YXZ')
      tail.update(t, body, revs, motion)
      const handle = steer * (1 - ride)
      if (this.lean) grip.rotation.y = -handle * 0.23
      else grip.rotation.set(0, -handle * 0.062, -handle * 0.222)
      if (this.passenger) this.passenger.rotation.set(.046 * sway - pitch * .47, .22 - steer * .18 - glance * .52, -.16 + sway * .05 - roll * .45)
    }
  }
}

// Placement and meshes come from harbour.blend. Batch linked objects per block
// so the browser can skip entire neighbourhoods outside the viewing frustum.
function batchLinkedMeshes(root: T.Group) {
  const blocks = new Map<string, T.Mesh[]>()
  for (const mesh of root.children) {
    if (!(mesh instanceof T.Mesh)) continue
    const length = mesh.material.name === 'Spray' ? 30 : 90
    const key = mesh.geometry.uuid + ':' + Math.floor(mesh.position.z / length)
    const batch = blocks.get(key) ?? []
    batch.push(mesh)
    blocks.set(key, batch)
  }
  for (const meshes of blocks.values()) {
    if (meshes.length < 2) continue
    const batch = new T.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length)
    meshes.forEach((mesh, i) => {
      mesh.updateMatrix()
      batch.setMatrixAt(i, mesh.matrix)
      root.remove(mesh)
    })
    batch.castShadow = meshes[0].castShadow
    batch.receiveShadow = meshes[0].receiveShadow
    root.add(batch)
  }
}

export async function loadAssets() {
  // Finish fetching before creating decoder workers, so a network retry cannot
  // leave a partially loaded model submitting work to a disposed decoder.
  const buffers = await Promise.all(
    ['harbour', 'traffic', 'voyage', 'crew', 'orbit', ...vehicleIds].map(async (name) => {
      const response = await fetch(import.meta.env.BASE_URL + 'models/' + name + '.glb')
      if (!response.ok) throw new Error('Unable to load ' + name + ' (' + response.status + ')')
      return response.arrayBuffer()
    }),
  )
  const decoder = new DRACOLoader().setDecoderPath({ js: decoderScript, wasm: decoderWasm }).setWorkerLimit(3)
  const loader = new GLTFLoader().setDRACOLoader(decoder)
  const [harbour, traffic, voyage, crew, orbitKit, ...models] = await Promise.all(
    buffers.map(async (buffer) => {
      const gltf = await loader.parseAsync(buffer, '')
      return gltf.scene
    }),
  ).finally(() => decoder.dispose())
  const board = required(voyage, 'Surfboard')
  board.removeFromParent()
  installOrbit(harbour, orbitKit)
  harbour.add(...voyage.children)
  const track = new Map<T.BufferGeometry, boolean>()
  const detail = new Set<T.BufferGeometry>()
  const materials = new Map<string, T.Material>()
  for (const root of [harbour, traffic, board, crew, ...models]) {
    root.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      let name = node.material.name
      if (node.name.startsWith('Buoy_')) name = 'Buoy'
      if (node.name === 'Sky_dome') name = 'Atmosphere'
      const ribbon = /^(Peach|Azure)_ribbons_/.test(node.name)
      if (ribbon || ['Portal','Road','Orbital deck','Midnight','Opal','Surf','Foam','Buoy'].includes(name))
        track.set(node.geometry, ribbon)
      else if ((root !== harbour || ['Foliage', 'Spray', 'Audience', 'Kiosk', 'Cabinet', 'Festival cloth'].includes(name) || /^(Terrace_|Sky_wheel)/.test(node.name)) && node.geometry.index?.count >= 2700 &&
        !node.geometry.morphAttributes.position && node.name !== 'Patchy_cord') detail.add(node.geometry)
      if (name === 'Portal') node.renderOrder = -2
      if (!materials.has(name)) materials.set(name, surface(name))
      node.material = materials.get(name)
      if (root === harbour) {
        node.castShadow = ['Foliage', 'Festival cloth', 'Audience', 'Canopy', 'Canvas', 'Kiosk', 'Cabinet'].includes(name) ||
          (name === 'Scenery' && !/^Balloon/.test(node.name))
        node.receiveShadow = name === 'Road' || name === 'Orbital deck' || name === 'Paving' || node.castShadow
      }
    })
  }
  const ready = prepareMeshes(track, detail)
  const cockpit = required(traffic, 'Suspension')
  for (const part of ['Leather_cockpit', 'Windshield', 'Patchy', 'PatchyGrip'])
    cockpit.add(required(models[0], part).clone())
  await ready
  const stage = new StageObjects(harbour, orbitKit)
  const scenery = new SceneryMotion(harbour)
  batchLinkedMeshes(harbour)
  const sky = required(harbour, 'Sky')
  // Keep the sky dome visible while skipping blocks beyond the fog bank.
  const blocks = harbour.children
    .filter((object) => object !== sky)
    .map((object) => {
      const bounds = new T.Box3().setFromObject(object)
      const spray = object instanceof T.Mesh && object.material.name === 'Spray'
      const variableDetail = object instanceof T.Mesh && detail.has(object.geometry)
      // Everything except the sky and the moving props is baked in Blender.
      object.matrixAutoUpdate = false
      object.matrixWorldAutoUpdate = false
      return { object, start: -bounds.max.z, end: -bounds.min.z, detail: spray,
        setDetail: variableDetail ? detailSwitch(object as T.Mesh) : undefined }
    })
  harbour.add(scenery.group)
  const sources = Object.fromEntries(vehicleIds.map((id, i) => [id, models[i]])) as Record<Vehicle, T.Group>
  return {
    harbour,
    stage,
    orbit: new Orbit(orbitKit, harbour),
    scenery,
    sky,
    blocks,
    vehicles: Object.fromEntries(vehicleIds.map((id, i) => [id, required(models[i], 'Honey')])) as Record<Vehicle, T.Object3D>,
    board,
    crew,
    traffic: required(traffic, 'Honey'),
    bars: required(sources.bike, 'BikeController'),
    wheel: required(sources.racer, 'Controller'),
  }
}
export type Assets = Awaited<ReturnType<typeof loadAssets>>
