import * as T from 'three'
import { Garage } from '../garage'
import { FrameBudget } from '../budget'
import { bindPaws } from './paws'
import { bikeGrip, holding, wheelGrip, type Grips, type PalmPositions } from '../gesture'
import { lightStage, dusk } from './festival'
import { studio, wind } from './light'
import { lift, tide } from './water'
import { Race, bank, clamp, rescuePose } from '../race'
import { type Assets, VehicleModel } from './assets'
import { orbitLight, roadAngles, roadEdgeAt, startLine, onSwell, rideMode, surfing, voyage } from '../track'
import { raceRevs } from '../engine'
import { PassGlance } from '../motion'
import { VictoryRun } from '../victory'
import { venueLight, catchAt } from '../story'
import { Relay } from './relay'
import { Parade } from './parade'
import { CameraFinish } from './finish'
import { Exhaust } from './exhaust'
import { twoWheels, vehicleIds, type Vehicle } from '../vehicles'
import { point } from './course'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

export class World {
  private relay: Relay
  private parade: Parade
  private finish?: CameraFinish
  private exhaust = new Exhaust()
  private glance = new PassGlance()
  private garage = new Garage()
  private previewing = false
  private lastRace?: Race
  private key: T.DirectionalLight
  private engine: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(52, 1, 0.32, 720)
  private wheel: T.Object3D
  private bars: T.Object3D
  private wheelPaws: ReturnType<typeof bindPaws>
  private handlebarPaws: ReturnType<typeof bindPaws>
  private needle: T.Object3D
  private players: Record<Vehicle, VehicleModel>
  private player: VehicleModel
  private rivals: VehicleModel[]
  private sky: T.Object3D
  private blocks: Assets['blocks']
  private orbit: Assets['orbit']
  private stage: Assets['stage']
  private scenery: Assets['scenery']
  private aspect = 1
  private zoom = 0
  private previous = 0
  private budget = new FrameBudget()
  private quality: { pixels: number; view: number; flowers: number }

  constructor(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, race: Race, assets: Assets, software = false) {
    this.engine = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false })
    if (!software) this.finish = new CameraFinish(this.engine, this.camera)
    this.sky = assets.sky
    this.blocks = assets.blocks
    this.stage = assets.stage
    this.orbit = assets.orbit
    this.scene.add(this.stage.group, this.orbit.group)
    this.scenery = assets.scenery
    this.quality = software
      ? { pixels: 360000, view: 93, flowers: 14 }
      : { pixels: 2100000, view: 260, flowers: 80 }
    this.wheel = assets.wheel
    this.bars = assets.bars
    this.wheelPaws = bindPaws(this.wheel)
    this.handlebarPaws = bindPaws(this.bars)
    this.needle = this.bars.getObjectByName('SpeedNeedle')!
    this.camera.add(this.wheel, this.bars)
    // Limit the six reflection views to the starting district.
    this.showBlocks(0, this.quality.view)
    this.scenery.update(0, this.quality.view, 0)
    const { key, probe } = studio(this.engine, this.scene, assets.harbour, this.quality.view, !software)
    this.key = key
    this.parade = new Parade(assets.crew)
    this.relay = new Relay(assets)
    this.scene.add(this.camera, this.parade.hearts, this.relay.group)
    this.players = Object.fromEntries(vehicleIds.map((id) => {
      const model = new VehicleModel(assets.vehicles[id], assets.board, assets.crew)
      model.group.visible = false
      this.scene.add(model.group)
      return [id, model]
    })) as Record<Vehicle, VehicleModel>
    this.player = this.players[race.vehicle]
    this.player.group.visible = true
    this.rivals = race.cars.map(({ paint, vehicle }) => {
      const rival = new VehicleModel(vehicle === 'racer' ? assets.traffic : assets.vehicles[vehicle], assets.board, assets.crew, paint)
      this.scene.add(rival.group)
      return rival
    })
    this.scene.traverse((node) => {
      if (node instanceof T.Mesh && node.material instanceof T.MeshStandardMaterial) {
        node.material.envMap = probe.texture
      }
    })
    this.resize()
  }

  get hardwareAccelerated() { return !!this.finish }

  adapt(dt: number) {
    if (this.budget.sample(dt)) {
      const level = this.budget.level
      if (this.finish) {
        this.quality.view = [260, 210, 165][level]
        this.quality.flowers = [80, 56, 36][level]
        ;(this.scene.fog as T.Fog).far = this.quality.view - 5
      }
      this.resize()
    }
    return this.budget.level
  }

  resize() {
    if (this.previewing) {
      const width = Math.min(Math.max(innerWidth, innerHeight * 16 / 9) * devicePixelRatio,
        Math.sqrt(this.quality.pixels * 16 / 9))
      this.engine.setPixelRatio(1)
      this.engine.setSize(Math.round(width), Math.round(width * 9 / 16), false)
      return
    }
    this.aspect = innerWidth / innerHeight
    this.camera.aspect = this.aspect
    this.engine.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(this.quality.pixels / (innerWidth * innerHeight))) * [1, .84, .7][this.budget.level],
    )
    this.engine.setSize(innerWidth, innerHeight, false)
  }

  private render() {
    if (this.finish && (this.previewing || this.budget.level < 2)) this.finish.draw(this.engine, this.scene, this.camera)
    else this.engine.render(this.scene, this.camera)
  }

  private showBlocks(s: number, behind: number) {
    for (const { object, start, end, detail, setDetail } of this.blocks) {
      const distance = detail ? this.quality.flowers : this.quality.view
      object.visible = start < s + distance && end > s - Math.min(behind, distance)
      if (object.visible) setDetail?.(start > s + 28 || end < s - 14)
    }
  }

  private positionCar(car: VehicleModel, s: number, x: number, steer: number, fall: number) {
    const ride = rideMode(s)
    const pose = rescuePose(fall, x, s)
    const { yaw, pitch } = roadAngles(s, x)
    const water = (along: number, across: number) => lift(s + along, x + across, tide.value)
    const rise = ride ? (water(1,0) - water(-1,0)) * .5 : 0
    const cant = ride ? (water(0,1) - water(0,-1)) * .5 : 0
    // The rigid deck skims over the lip before touching down. Its lift
    // compensates for the change from a high seat to the standing pad.
    const skim = ride * (1 - onSwell(s)) * .335
    car.group.position.copy(point(s, pose.x, .014 + pose.height + skim + (ride ? water(0,0) : 0)))
    car.group.rotation.set(pitch + rise, yaw - 0.18 * steer - onSwell(s) * .12, Math.atan(bank(s) + cant) + pose.roll, 'YXZ')
  }

  private select(id: Vehicle) {
    if (this.player === this.players[id]) return
    this.player.group.visible = false
    this.player = this.players[id]
    this.player.group.visible = true
    this.player.resetTail()
  }

  preview(id: Vehicle, seconds: number, revs: number, rotation = 0, revision = 0) {
    const motion = !reducedMotion.matches
    const pose = this.garage.sample(id, seconds, rotation, revision, motion)
    this.select(pose.current)
    if (!this.previewing) {
      this.parade.hearts.visible = false
      this.relay.group.visible = false
      this.stage.group.visible = false
      if (this.finish) this.finish.space.value = this.finish.cool.value = this.finish.warp.value = 0
      this.previewing = true
      this.resize()
      this.wheel.visible = this.bars.visible = false
      for (const car of this.rivals) car.group.visible = false
      this.showBlocks(0, 30)
      this.orbit.update(this.camera, 0, 0, 0, 0)
      this.sky.visible = true
      // Leave the title controls clear. The gate returns on the starting grid.
      lightStage(0, false, motion)
      for (const prefix of ['Arch_', 'Meter_']) this.scene.getObjectByName(prefix + startLine)!.visible = false
      this.key.intensity = 2.65
      this.key.color.setHex(0xffefd8)
      this.scene.fog!.color.setHex(0xd9e9ef)
      this.key.target.position.copy(point(5, 0))
      this.key.position.set(-13, 20, 8).add(this.key.target.position)
      this.camera.fov = 44
      this.camera.setViewOffset(2560, 1440, -0.247 * 2560, -0.081 * 1440, 2560, 1440)
      this.camera.position.set(-0.85, 2.11, 6.06)
      this.camera.lookAt(0, 1.07, 0)
      this.sky.position.copy(this.camera.position)
      this.player.resetTail()
    }
    tide.value = motion ? seconds : 0
    wind.value = 0
    this.scenery.update(0, this.quality.view, motion ? seconds : 0)
    for (const key of vehicleIds) this.players[key].group.visible = key === pose.current || key === pose.leaving
    this.player.balloon!.material.emissiveIntensity = 0
    if (pose.leaving) {
      const old = this.players[pose.leaving]
      old.group.position.set(-6 * pose.out, .014, -2 * pose.out ** 2)
      old.group.rotation.set(0, pose.exitYaw, 0)
      old.animate({ speed: 5, lateral: 0, distance: pose.out * 6, steer: -.28 * Math.sin(pose.out * Math.PI), x: 0 },
        0, seconds, motion, revs)
    }
    const offset = 1 - pose.t
    this.player.group.position.set(5.85 * offset, .014 + Math.max(0, pose.nod) * .021, -4.3 * offset)
    this.player.group.rotation.set(.024 * pose.nod, pose.yaw, 0, 'YXZ')
    this.player.animate({ speed: 9 * Math.sin(Math.PI * pose.t), lateral: 0, distance: -7.2 * offset, steer: pose.steer, x: 0 },
      0, seconds, motion, revs, holding, pose.glance, pose.joy, pose.salute)
    this.exhaust.update(pose.current, this.player.jets, seconds, revs, 0, motion)
    this.render()
  }

  draw(race: Race, turn: number, countdown = 0, grips: Grips = holding, palms?: PalmPositions) {
    this.select(race.vehicle)
    if (this.previewing || this.lastRace !== race) {
      if (this.previewing) {
        this.garage = new Garage()
        for (const id of vehicleIds) this.players[id].group.visible = id === race.vehicle
      }
      this.previewing = false
      this.lastRace = race
      this.camera.clearViewOffset()
      this.resize()
      this.player.resetTail()
      for (const car of this.rivals) car.resetTail()
      this.previous = race.elapsed
    }
    const run = race instanceof VictoryRun ? race : undefined
    const { distance: s, x, steer, elapsed } = race
    tide.value = reducedMotion.matches ? 0 : elapsed
    wind.value = reducedMotion.matches ? 0 : Math.min(1, race.speed / 64)
    const space = orbitLight(s)
    const ride = surfing(s)
    const dt = Math.max(0, elapsed - this.previous)
    this.previous = elapsed
    if (!elapsed) this.zoom = 0
    const motion = !reducedMotion.matches
    const target = motion ? (race.warp ? 6.5 : race.turbo ? 2.7 : 0) + race.speed * .02 : 0
    this.zoom += (target - this.zoom) * (1 - Math.exp(-dt * 6))
    const portrait = Math.max(0, clamp((1.15 - this.aspect) / 0.65))
    const camera = this.camera
    // One continuous dolly from the rear quarter into a shoulder view.
    // The car remains the pivot as the horizon sinks to reveal the planet.
    const intro = motion && !elapsed ? T.MathUtils.smoothstep(countdown, .07, 3) : 0
    const bike = twoWheels(race.vehicle)
    this.wheel.visible = !bike
    this.bars.visible = bike
    camera.fov = 45 + portrait * 20 + this.zoom + ride * 6 + space * 2
    camera.updateProjectionMatrix()
    const f = 1 / (2 * Math.tan((camera.fov * Math.PI) / 360))
    const pitch = Math.atan((.173 - space * .082 + ride * .032 - intro * .138) / f)
    const back = Math.max(6.12, 1.23 + 3.65 / this.aspect)
    const distance = back + 3.39 - ride * 2.98 - intro * 4.45
    const elevation = distance * Math.tan(pitch + Math.atan((.204 + intro*.137) / f))
    const { yaw } = roadAngles(s + (motion ? Math.min(race.speed * .145, 8) : 0), x)
    const swell = ride ? lift(s, x, tide.value) : 0
    const incline = roadAngles(s, x).pitch + (ride ? (lift(s + 3, x, tide.value) - swell) * .115 : 0)
    const rescue = rescuePose(race.fall, x, s)
    const followX = race.fall > 0 ? clamp(rescue.x, roadEdgeAt(race.distance)) : x
    const roll = motion ? bank(s) * .24 + steer * .006 : 0
    const impact = motion && race.obstacleHit
    const age = impact ? elapsed - impact.time : 0
    const recoil = impact ? impact.side * Math.exp(-6*age) * Math.sin(24*age) : 0
    const shake = impact ? -.19*recoil : motion ? race.hit * .077 * Math.sin(elapsed * 75) : 0
    const shoulder = (1.68 + space * .96 - intro * 5.92) * (1 - ride) * (1 - .7 * portrait)
    // Limit the shoulder offset on the wide decks. The pivot still follows the driver all the way out.
    const lateral = clamp(followX, 5.7) * (portrait * .115 - .21) + shake + ride * 1.95 + shoulder
    camera.position.copy(point(s, followX, elevation + swell * .87, lateral))
    camera.position.x += Math.sin(yaw) * distance
    camera.position.z += Math.cos(yaw) * distance
    camera.position.y -= distance * Math.tan(incline)
    const aim = Math.atan2(shoulder * (.51 + intro * .33), distance)
    camera.rotation.set(incline - pitch + Math.min(0, rescue.height) * .042, yaw + ride * .109 + aim, roll, 'YXZ')
    if (run) {
      this.bars.visible = this.wheel.visible = false
      this.parade.follow(run, camera, motion)
    } else this.parade.hearts.visible = false
    const tunnel = (a: number, b: number) => T.MathUtils.smoothstep(Math.min(s - a, b - s), -59, 58)
    const rose = tunnel(voyage.entry, voyage.sea)
    const blue = tunnel(voyage.shore, voyage.exit)
    this.scene.fog!.color.setHex(0xd9e9ef).lerp(new T.Color(0xffe1cd), rose).lerp(new T.Color(0x328cff), blue)
    this.key.color.setHex(0xffefd8).lerp(new T.Color(0xffcdbd), rose).lerp(new T.Color(0x9fdcff), blue)
    this.scene.fog!.color.lerp(new T.Color(0x151d59), space)
    this.key.color.lerp(new T.Color(0xffdec7), space)
    lightStage(s, !!run, motion)
    this.scene.fog!.color.lerp(new T.Color(0xb27bba), dusk.value)
    this.key.color.lerp(new T.Color(0xffaf93), dusk.value)
    this.key.intensity = 2.65 - dusk.value * .75
    const cool = run ? 0 : venueLight(s) * .38
    if (this.finish) {
      this.finish.space.value = space
      this.finish.cool.value = cool
      this.finish.warp.value = motion ? T.MathUtils.smoothstep(race.warp, 0, .3) : 0
      this.finish.time.value = tide.value
    }
    this.key.color.lerp(new T.Color(0xb0ccff), cool)
    this.sky.position.copy(camera.position)
    this.key.target.position.copy(point(s + 5, x))
    this.key.position.set(-13, 20, 8).add(this.key.target.position)
    this.showBlocks(s, run ? this.quality.view : 30)
    this.sky.visible = space < 1
    this.orbit.update(camera, s, space, this.quality.view, tide.value)
    this.scenery.update(s, this.quality.view, tide.value)
    this.stage.update(race, this.quality.view, motion)
    this.positionCar(this.player, s, x, steer, race.fall)
    this.player.group.rotateZ(.19 * recoil)
    this.player.group.rotateY(.14 * recoil)
    const time = elapsed || -Math.max(0, countdown)
    const revs = raceRevs(race.speed, race.turbo, countdown)
    const salute = run && motion ? T.MathUtils.smoothstep(run.seconds, .7, 1.7) : 0
    const glance = run ? salute * (.31 - .16 * Math.sin(run.seconds * .56)) : motion ? this.glance.sample(race) : 0
    const joy = run ? salute * (.63 + .37 * Math.cos(run.seconds * 2.48)) : motion ? this.glance.cheer : 0
    const caught = !run && motion ? 1 - T.MathUtils.smoothstep(Math.abs(s - catchAt), 6, 42) : 0
    this.player.animate(race, race.turbo, time, motion, revs, grips, glance - caught * .48, Math.max(joy, caught), salute, recoil)
    if (run) {
      this.relay.group.visible = false
      this.player.balloon!.material.emissiveIntensity = 0
    } else this.relay.follow(race, this.player.balloon!, camera, time, motion)
    this.exhaust.update(race.vehicle, this.player.jets, time, revs, race.speed, motion && !race.turbo && ride < .5 && race.fall <= 0)
    for (let i = race.cars.length; i < this.rivals.length; i++) this.rivals[i].group.visible = false
    for (const [i, bot] of race.cars.entries()) {
      const car = this.rivals[i]
      const behind = s - bot.distance
      car.group.visible = behind < 4 && behind > -this.quality.view
      if (!car.group.visible) continue
      car.setDistance(Math.abs(behind))
      const overlap = 1 - T.MathUtils.smoothstep(Math.abs(bot.x - x), 1, 2.5)
      const fade = run ? 1 - T.MathUtils.smoothstep(run.seconds, 0, 1.25) : 1
      car.setOpacity(fade * (1 - 0.9 * overlap * T.MathUtils.smoothstep(behind, 1.6, 3.05)))
      this.positionCar(car, bot.distance, bot.x, bot.steer, bot.fall)
      const glanceBack = motion && !run ? this.glance.rival(i, time) : 0
      car.animate(bot, bot.turbo, time, motion, countdown > 0 ? revs : raceRevs(bot.speed, bot.turbo, 0),
        holding, glanceBack, Math.abs(glanceBack))
    }
    const unit = 0.65 / f
    if (bike) {
      this.bars.position.set(0, (-.39 - .42*intro) * unit, -0.65)
      this.bars.scale.setScalar(unit * Math.min(0.187, 0.212 * this.aspect))
      this.bars.rotation.z = -turn * bikeGrip.angle + recoil * .14
      this.handlebarPaws(grips, palms)
      this.needle.rotation.z = 2.16 - 4.32 * Math.min(1, race.speed / 73)
    } else {
      this.wheel.position.set(0, (-.415 - .42*intro) * unit, -0.65)
      this.wheel.scale.setScalar(unit * Math.min(0.201, 0.252 * this.aspect))
      this.wheel.rotation.z = -turn * wheelGrip.angle + recoil * .14
      this.wheelPaws(grips, palms)
    }
    this.render()
  }
}
