import { rivalGrid, specs, type Vehicle } from './vehicles.ts'
import { bend, divider, forkAt, forks, openEdge, roadEdgeAt, onWater } from './track.ts'
import { features, featureX, impactDuration, type ObstacleHit, undertow, warpDuration, warpSpeed } from './stage.ts'
import { advance, touchesObstacle, type Body } from './collision.ts'
import { RacingLine } from './racing-line.ts'
import course from '../art/course.json' with { type: 'json' }
export { bank, bend, center, roadEdge, slope } from './track.ts'

// Distances in metres, times in seconds. X increases towards the driver's right.
export const finish = 3000
export const lane = course.road.lane
export const rescueTime = 1.52

function landingX(s: number, x: number) {
  return forkAt(s) ? Math.sign(x) * roadEdgeAt(s) / 2 : 0
}

export function rescuePose(fall: number, x: number, s = 0) {
  const side = Math.sign(x)
  const t = Math.max(0, fall)
  // Drop under gravity, fire the jets, then arc back above the deck.
  const ease = (f: number) => {
    const v = Math.max(0, Math.min(1, f))
    return v * v * (3 - 2 * v)
  }
  const rise = ease((t - 0.55) / 0.52)
  const land = ease((t - 1.07) / (rescueTime - 1.07))
  return {
    x: x + (side * 2.5 * ease(t / .58)) * (1 - rise) + (t > .95 ? (landingX(s, x) - x) * ease((t - .95) / (rescueTime - .95)) : 0),
    height: -9 * Math.min(t, 0.58) ** 2 * (1 - rise) + 1.55 * (rise - land),
    roll: -side * ease(t / 0.65) * (1 - rise) * 0.91,
  }
}
export const boosts = course.boostLanes.map((side, i) => {
  const distance = 98 + i * 303
  const line = forkAt(distance) ? (roadEdgeAt(distance) + divider(distance)) / 2 : lane
  return { distance, x: side * line, paired: !!forkAt(distance) }
})

export const clamp = (n: number, limit = 1) => Math.max(-limit, Math.min(limit, n))

// The same pickup, timer and boost acceleration apply to every vehicle.
type Driver = Body & { line: RacingLine; nextFeature: number; warp: number; fall: number; x: number; distance: number; speed: number; turbo: number; padCount: number; nextPad: number }

function accelerate(car: Driver, dt: number, cruise: number, acceleration: number) {
  car.turbo = Math.max(0, car.turbo - dt)
  car.warp = Math.max(0, car.warp - dt)
  const spec = specs[car.vehicle ?? 'racer']
  const extra = car.line.kick ? 17 + (spec.mass - 1) * 7 : car.turbo ? 9 : 0
  // A fast machine needs a deliberate lean to carry its straight-line
  // speed through a bend. A correctly timed turn preserves momentum.
  const curve = bend(car.distance)
  const corner = Math.max(0, Math.min(1, (Math.abs(curve) - .006) * 78))
  const lean = Math.max(0, Math.min(1, Math.sign(curve) * car.steer * 3.5))
  const scrub = corner * (1 - lean) * Math.max(0, spec.speed - 49) * spec.drift * 1.52
  const target = car.warp ? warpSpeed : cruise + extra - (extra ? 0 : scrub)
  car.speed += Math.min((car.warp ? 74 : extra ? 39 : acceleration) * dt, Math.max(-dt * (car.speed > 73 ? 52 : 21), target - car.speed))
}

function collectPad(car: Driver) {
  const pad = boosts[car.nextPad]
  if (!pad || car.distance < pad.distance) return
  const aim = pad.paired ? Math.abs(pad.x) * (Math.sign(car.x) || 1) : pad.x
  if (Math.abs(aim - car.x) <= 1.6) {
    car.turbo = Math.max(car.turbo, .87)
    car.padCount++
  }
  car.nextPad++
}

function passFeature(car: Driver, elapsed: number) {
  while (car.nextFeature < features.length && car.distance > features[car.nextFeature].s + 4)
    car.nextFeature++
  const item = features[car.nextFeature]
  if (!item || item.s - car.distance > 4) return false
  const x = featureX(item, elapsed)
  if (item.kind === 'ring') {
    if (car.distance < item.s) return false
    car.nextFeature++
    if (Math.abs(x - car.x) <= item.radius) {
      car.warp = warpDuration
      car.turbo = Math.max(car.turbo, warpDuration)
    }
    return false
  }
  if (!touchesObstacle(car, x, item.s, item.radius, item.kind === 'ball')) return false
  car.nextFeature++
  car.warp = car.turbo = 0
  const speed = car.speed
  car.speed *= item.kind === 'ball' ? .73 : .64
  const side = car.x < x ? 1 : -1
  car.lateral -= side * 3.6
  return { feature: item, x, side, time: elapsed, speed: car.speed, loss: speed - car.speed }
}

// Lap splits, in m/s relative to each model's own cruise speed.
// A quick starter need not be the fastest driver on the return leg.
const grid = [
  { side: -1, distance: .6,  pace: [ 3, -3,  1], launch:  2.1, targets: [2, 7] },
  { side:  1, distance: 1.1, pace: [-1,  4,  3], launch: -.5,  targets: [3, 9] },
  { side: -1, distance: 5.6, pace: [-5,  0, -6], launch:  0,   targets: [1, 6] },
  { side:  0, distance: 6,   pace: [-4,  1,  4], launch: -.9,  targets: [4, 7] },
  { side:  1, distance: 6.4, pace: [ 0,  3, -2], launch:   .6, targets: [3, 8] },
  { side: -1, distance: 10.9,pace: [ 4, -1,  5], launch:  2,   targets: [4, 7, 9] },
  { side:  1, distance: 11.5,pace: [-2, -7, -3], launch: -.7,  targets: [2, 5, 9] },
]

export function forkHint(s: number) {
  return forks.some(f => f.start > s && f.start - s <= 135) ? '左右のどちらにも加速帯' : ''
}

export function formatTime(seconds: number) {
  const ticks = Math.floor(seconds * 100)
  const two = (n: number) => String(n).padStart(2, '0')
  return two(Math.floor(ticks / 6000)) + ':' + two(Math.floor(ticks / 100) % 60) + '.' + two(ticks % 100)
}

export class Race {
  readonly vehicle: Vehicle

  constructor(vehicle: Vehicle = 'racer') {
    this.vehicle = vehicle
  }

  fall = 0
  falls = 0
  x = 0
  lateral = 0
  steer = 0
  speed = 0
  distance = 0
  elapsed = 0
  turbo = 0
  warp = 0
  nextFeature = 0
  hit = 0
  obstacleHit?: ObstacleHit
  readonly line = new RacingLine()
  padCount = 0
  nextPad = 0
  slide = 0
  private driveLateral = 0
  readonly cars = grid.map(({ side, distance, pace, launch, targets }, i) => {
    const vehicle = rivalGrid[i]
    const spec = specs[vehicle]
    return {
      distance, targets, vehicle, line: new RacingLine(),
      cruise: spec.speed + pace[0],
      acceleration: spec.acceleration + launch,
      fall: 0,
      x: side * lane,
      laneX: side * lane,
      slide: 0,
      steer: 0,
      lateral: 0,
      speed: 0,
      turbo: 0,
      warp: 0,
      nextFeature: 0,
      nextPad: 0,
      padCount: 0,
      paint: (i % rivalGrid.length) + 1,
    }
  })

  // Paint 0 belongs to the player. Hold the first finisher even if the
  // other cars keep driving while the player is on the home straight.
  private winner?: number
  get leader() {
    if (this.winner !== undefined) return this.winner
    let first = 0, progress = this.distance
    for (const car of this.cars) {
      if (car.distance > progress) {
        first = car.paint
        progress = car.distance
      }
    }
    return first
  }

  get position() {
    return 1 + this.cars.filter((c) => c.distance > this.distance).length
  }

  get finished() {
    return this.distance >= finish
  }

  step(dt: number, turn: number) {
    // Bound the change of heading, slope and tyre forces within each sweep.
    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps && !this.finished; i++) this.integrate(dt / steps, clamp(turn))
  }

  private targetLane(i: number, drivers: Driver[]) {
    const car = this.cars[i]
    const pad = boosts[car.nextPad]
    const fork = forkAt(car.distance)
    let goal = car.laneX
    // Drivers favour different pads, but any car crossing one gets the boost.
    if (pad && car.targets.includes(car.nextPad)) {
      const approach = forkAt(pad.distance)?.start ?? pad.distance
      if (approach - car.distance < 100)
        goal = pad.paired ? (Math.sign(car.x) || (i % 2 ? 1 : -1)) * Math.abs(pad.x) : pad.x
    }
    if (fork) {
      const side = Math.sign(car.x) || 1
      // Take the free half of a branch while overtaking. Leave the main
      // line for cars targeting the pad instead of stacking at the median.
      const width = roadEdgeAt(car.distance)
      const line = goal * side > 0 ? goal : side * (width - 3.45)
      for (const other of drivers) {
        const gap = other.distance - car.distance
        if (other === car || other.fall || other.x * side <= 0 || gap < 0 || gap > 18) continue
        if (car.speed > other.speed + 1 && Math.abs(other.x - line) < 2.65)
          return side * (Math.abs(other.x) < width / 2 ? width - 3.45 : 3.45)
      }
      return line
    }
    const item = features[car.nextFeature]
    if (item && item.s > car.distance && item.s - car.distance < 75) {
      const aim = featureX(item, this.elapsed + (item.s - car.distance) / Math.max(car.speed, 25))
      if (item.kind === 'ring' && Math.abs(aim - car.x) < 3.7) goal = aim
      else if (item.kind !== 'ring' && Math.abs(goal - aim) < 2.7)
        goal = aim > 0 ? Math.min(-1.4, aim - 3) : Math.max(1.4, aim + 3)
    }
    // Leave room to pass a slower bumper and avoid cutting across a neighbour.
    for (const other of drivers) {
      if (other.fall || other === car) continue
      const gap = other.distance - car.distance
      if (gap > 0 && gap < 19 && car.speed > other.speed + 1.5 && Math.abs(other.x - goal) < 2.5) {
        goal = Math.abs(other.x) > 2.5 ? 0 : (car.x < other.x ? -lane : lane)
      }
    }
    for (const other of drivers) {
      if (other.fall || other === car || Math.abs(other.distance - car.distance) > 5) continue
      const ahead = (other.x - car.x) * Math.sign(goal - car.x)
      if (ahead > 0 && ahead < Math.abs(goal - car.x) + 2.6) return car.x
    }
    return goal
  }

  private integrate(dt: number, turn: number) {
    const grip = 1 - Math.exp(-dt * 12)
    const surfGrip = 1 - Math.exp(-dt * 6.4)
    const spec = specs[this.vehicle]
    const steering = 1 - Math.exp(-dt * (onWater(this.distance) ? 6.4 : 12) * spec.response)
    this.steer += (turn - this.steer) * steering
    this.hit = Math.max(0, this.hit - dt)
    accelerate(this, dt, spec.speed, spec.acceleration)
    // Limit outward drift so the player retains steering authority at full boost.
    const drift = clamp(bend(this.distance) * this.speed ** 2 * 0.18, 3.4) * spec.drift
    // Keep the original steering response and let tyre grip absorb only
    // the extra sideways velocity introduced by contact.
    const slip = this.lateral - this.driveLateral
    // Preserve time to change lanes as the two decks fan out.
    const traverse = roadEdgeAt(this.distance) / course.road.halfWidth
    this.driveLateral = this.steer * Math.min(7.5 * spec.response * traverse, this.speed * 0.48) - drift + undertow(this.distance, this.x, this.elapsed)
    // Ease off a sustained turn into the median. Keep the velocity from an
    // actual impact so an opponent can still push us into the barrier.
    const median = divider(this.distance)
    if (Number.isFinite(median) && this.driveLateral * this.x < 0) {
      this.driveLateral *= Math.max(0, clamp(Math.abs(this.x) - median - 1.42))
    }
    this.slide = Math.max(0, this.slide - dt)
    this.lateral = this.driveLateral + slip * (this.slide ? Math.exp(-dt * 3.6) : 1 - grip)
    const drivers = [this, ...this.cars]
    for (const [i, car] of this.cars.entries()) {
      const [start, middle, end] = grid[car.paint - 1].pace
      const leg = car.distance < course.voyage.sea ? 0 : car.distance < course.voyage.shore ? middle - start : end - start
      accelerate(car, dt, car.cruise + leg, car.acceleration)
      const target = clamp((this.targetLane(i, drivers) - car.x) * 3, Math.min(6 * specs[car.vehicle].response, car.speed * 0.48))
      car.slide = Math.max(0, car.slide - dt)
      const response = car.slide ? 1 - Math.exp(-dt * 2.35) : onWater(car.distance) ? surfGrip : grip
      car.steer += (target / 7.5 - car.steer) * response
      car.lateral += (target + undertow(car.distance, car.x, this.elapsed) - car.lateral) * response
    }
    // Keep every racer in the simulation during rescue. A positive timer
    // means airborne, a negative one protects the landing from rear impacts.
    for (const car of drivers) {
      if (car.fall > 0) {
        car.speed = car.lateral = car.steer = car.slide = 0
        if (car === this) this.driveLateral = 0
      } else if (car.fall < 0) car.fall = Math.min(0, car.fall + dt)
    }
    let crashed: Set<Body> | undefined
    const { duration, impact, firstAcross } = advance(drivers, dt, finish, body => {
      crashed ??= new Set()
      crashed.add(body)
    })
    this.elapsed += duration
    if (this.winner === undefined) {
      if (firstAcross >= 0) this.winner = firstAcross ? this.cars[firstAcross - 1].paint : 0
      else if (drivers.some(car => car.distance >= finish)) this.winner = this.leader
    }
    if (this.obstacleHit && this.elapsed - this.obstacleHit.time >= impactDuration) this.obstacleHit = undefined
    if (impact >= 1.25) this.hit = Math.max(this.hit, Math.min(0.55, 0.11 + impact * 0.023))
    for (const car of drivers) {
      if (car.fall > 0) {
        car.fall += duration
        if (car.fall >= rescueTime) {
          car.fall = -0.7
          car.x = landingX(car.distance, car.x)
          car.speed = 32
        }
        continue
      }
      if (openEdge(car.distance) && Math.abs(car.x) > roadEdgeAt(car.distance)) {
        car.fall = duration
        car.warp = car.turbo = 0
        car.line.cancel()
        if (car === this) {
          this.hit = 0
          this.falls++
        }
        continue
      }
      collectPad(car)
      const contact = passFeature(car, this.elapsed)
      if (contact && car === this) {
        this.obstacleHit = contact
        this.hit = Math.max(.37, this.hit)
      }
      const crash = crashed?.has(car) ?? false
      if (crash) car.warp = car.turbo = 0
      const kick = car.line.kick
      car.line.update(car, drivers, duration, crash || !!contact || !!car.warp || car.slide > 0)
      if (car.line.kick > kick) car.turbo = Math.max(car.turbo, car.line.kick)
    }
  }
}
