import { iceAngle } from './stage.ts'
import { outlines, specs, type Vehicle } from './vehicles.ts'
import { bend, carHeading, divider, forkAt, heading, metresPerStation, openEdge, roadEdgeAt, rideMode, slope } from './track.ts'

export interface Body {
  readonly vehicle?: Vehicle
  fall?: number
  slide?: number // grip recovery time in seconds after a sideways hit
  x: number
  distance: number
  lateral: number
  speed: number
  steer: number
}

const gap = 0.0005 // Half a millimetre of clearance after resolving a contact
const maxPasses = 24

type Contact = {
  a: Body
  b?: Body // A missing second body is a fixed rail.
  time: number
  depth: number
  nx: number
  nz: number
  scale: number
}

const foilBeam = [0.08, 0.39, 0.675, 0.68, 0.49, 0.39]
const foilLength = [1.91, 1.58, 0.74, -0.88, -1.66, -1.91]

function footprint(yaw: number, vehicle: Vehicle = 'racer', ride = 0) {
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  return outlines[vehicle].map(([x, z], i) => {
    // Use the board's footprint from the first frame it is visible.
    if (ride) {
      const j = i < 6 ? i : 11 - i
      x = Math.sign(x) * foilBeam[j]
      z = foilLength[j]
    }
    return { x: x * c + z * s, z: z * c - x * s }
  })
}

// Test a round buoy or a square ice block against the same rotated hull
// used in car contacts. With 120 Hz substeps even a warp travels at most
// .8 m per test, less than half the narrowest object's length.
export function touchesObstacle(car: Body, x: number, s: number, radius: number, ball: boolean) {
  const offset = x - car.x, along = (s - car.distance) * metresPerStation(s, x)
  if (Math.abs(offset) > radius + 2.6 || Math.abs(along) > radius + 2.6) return false
  const angle = ball ? 0 : iceAngle
  const dx = offset * Math.cos(angle) + along * Math.sin(angle)
  const dz = along * Math.cos(angle) - offset * Math.sin(angle)
  const hull = footprint(heading(s) + angle - carHeading(car.distance, car.steer, car.x), car.vehicle, rideMode(car.distance))
  if (!ball) {
    const across = project(hull, 1, 0), along = project(hull, 0, 1)
    if (across.min > dx + radius || across.max < dx - radius ||
        along.min > dz + radius || along.max < dz - radius) return false
  }
  let inside = true
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length]
    const vx = b.x - a.x, vz = b.z - a.z
    const px = dx - a.x, pz = dz - a.z
    const side = vx * pz - vz * px
    if (side > 0) inside = false
    if (!ball) {
      if (side > radius * (Math.abs(vx) + Math.abs(vz))) return false
    } else {
      const length2 = vx * vx + vz * vz
      if (!length2) continue
      const u = Math.max(0, Math.min(1, (px * vx + pz * vz) / length2))
      if ((px - u * vx) ** 2 + (pz - u * vz) ** 2 <= radius * radius) return true
    }
  }
  return !ball || inside
}

function project(points: ReturnType<typeof footprint>, nx: number, nz: number) {
  let min = Infinity
  let max = -Infinity
  for (const p of points) {
    const d = p.x * nx + p.z * nz
    min = Math.min(min, d)
    max = Math.max(max, d)
  }
  return { min, max }
}

// Swept separating axes. Overlap has to occur on *all* face normals during
// the same time interval. Recompute the road tangent and steering each substep.
export function sweep(a: Body, b: Body, dt: number): Contact | undefined {
  if (a.fall || b.fall) return
  const dx = b.x - a.x
  const ds = b.distance - a.distance
  const vx = a.lateral - b.lateral
  const vs = a.speed - b.speed
  if (Math.abs(ds) > 5 + Math.abs(vs) * dt || Math.abs(dx) > 5 + Math.abs(vx) * dt) return

  const mid = (a.distance + b.distance) / 2
  if (a.x * b.x < 0 && forkAt(mid)) return
  const yaw = carHeading(mid, 0, (a.x + b.x) / 2)
  const scale = metresPerStation(mid, (a.x + b.x) / 2)
  const first = footprint(yaw - carHeading(a.distance, a.steer, a.x), a.vehicle, rideMode(a.distance))
  const second = footprint(yaw - carHeading(b.distance, b.steer, b.x), b.vehicle, rideMode(b.distance))
  let enter = -Infinity
  let exit = dt
  let depth = Infinity
  let axisX = 0
  let axisZ = 0
  let pushX = 0
  let pushZ = 0
  for (const hull of [first, second]) {
    let prev = hull[hull.length - 1]
    for (const p of hull) {
      const x = p.z - prev.z
      const z = prev.x - p.x
      prev = p
      const length = Math.hypot(x, z)
      const nx = x / length
      const nz = z / length
      const left = project(first, nx, nz)
      const right = project(second, nx, nz)
      const centre = dx * nx + ds * scale * nz
      const speed = vx * nx + vs * scale * nz
      const low = centre + right.min - left.max
      const high = centre + right.max - left.min
      // If already intersecting, choose the shortest way out even at rest.
      if (Math.min(-low, high) < depth) {
        depth = Math.min(-low, high)
        const sign = -low < high ? 1 : -1
        pushX = sign * nx
        pushZ = sign * nz
      }
      if (Math.abs(speed) < 1e-9) {
        if (low >= 0 || high <= 0) return
        continue
      }
      const near = (speed > 0 ? low : high) / speed
      const far = (speed > 0 ? high : low) / speed
      if (near > enter) {
        enter = near
        axisX = Math.sign(speed) * nx
        axisZ = Math.sign(speed) * nz
      }
      exit = Math.min(exit, far)
      if (enter > exit || exit < 0) return
    }
  }
  if (depth > 1e-9) return { a, b, time: 0, depth, nx: pushX, nz: pushZ, scale }
  if (enter >= 0 && enter <= dt && exit > 0)
    return { a, b, time: enter, depth: 0, nx: axisX, nz: axisZ, scale }
}

// The leading and trailing corners see a different rail position on a curve.
function rail(a: Body, dt: number): Contact | undefined {
  if ((a.fall ?? 0) > 0) return
  const median = divider(a.distance)
  const x = Math.abs(a.x)
  const reachLimit = 2.25 + Math.abs(a.lateral) * dt
  const inner = x - median < reachLimit
  const edge = roadEdgeAt(a.distance)
  if (!inner && (openEdge(a.distance) || edge - x > reachLimit + .2)) return
  const side = (Math.sign(a.x) || Math.sign(a.lateral) || 1) * (inner ? -1 : 1)
  const curvature = bend(a.distance) / Math.hypot(1, slope(a.distance)) ** 3
  const hull = footprint(heading(a.distance) - carHeading(a.distance, a.steer), a.vehicle, rideMode(a.distance))
  let reach = 0
  const scale = metresPerStation(a.distance, a.x)
  for (const p of hull) {
    // A taper can reach the nose before it reaches the centre of the car.
    const taper = inner ? 0 : edge - roadEdgeAt(a.distance + p.z / scale)
    reach = Math.max(reach, side * (p.x - 0.5 * curvature * p.z ** 2) + taper)
  }
  const clearance = (inner ? -median : edge) - reach - side * a.x
  const closing = side * a.lateral
  if (clearance >= 0 && (closing <= 0 || clearance > closing * dt)) return
  const time = clearance < 0 ? 0 : clearance / closing
  return { a, time, depth: Math.max(0, -clearance), nx: side, nz: 0, scale }
}

// Split impulse and overlap correction in proportion to inverse mass.
// A fixed rail takes no displacement or velocity.
// The normal impulse only resists closing motion. Friction is limited by that
// impulse, so a light sideswipe preserves most of the forward speed.
function resolve({ a, b, nx, nz, scale, depth }: Contact) {
  const ma = specs[a.vehicle ?? 'racer'].mass
  const mb = b ? specs[b.vehicle ?? 'racer'].mass : 0
  const shareA = b ? mb / (ma + mb) : 1
  const shareB = 1 - shareA
  const correction = depth + gap
  a.x -= nx * correction * shareA
  a.distance -= nz * correction * shareA / scale
  if (b) {
    b.x += nx * correction * shareB
    b.distance += nz * correction * shareB / scale
  }
  const vx = a.lateral - (b?.lateral ?? 0)
  const vz = (a.speed - (b?.speed ?? 0)) * scale
  const closing = vx * nx + vz * nz
  if (closing <= 0) return 0
  // Keep the arcade kick on a fast bumper hit. Low-speed contacts settle
  // instead of repeatedly bouncing while a car is held against the rail.
  const sideHit = b ? nx * nx * Math.min(1, Math.max(0, (closing - 1.25) / 6)) : 0
  const bounce = closing < 1.25 ? 0 : 0.18 + .54 * sideHit + 0.66 * nz ** 2 * Math.min(1, closing / 24)
  const impulse = closing * (1 + bounce)
  const limit = impulse * (b ? 0.14 : 0.32)
  const friction = Math.max(-limit, Math.min(limit, vz * nx - vx * nz))
  const lateral = impulse * nx - friction * nz
  const forward = (impulse * nz + friction * nx) / scale
  a.lateral -= lateral * shareA
  a.speed = Math.max(0, a.speed - forward * shareA)
  if (b) {
    b.lateral += lateral * shareB
    b.speed = Math.max(0, b.speed + forward * shareB)
    // Both cars lose lateral grip briefly. Keep the actual post-impact
    // velocity, so a second hit or a guard rail can stop the slide.
    if (sideHit > 0) {
      const recovery = .46 * sideHit
      a.slide = Math.max(a.slide ?? 0, recovery)
      b.slide = Math.max(b.slide ?? 0, recovery)
    }
  }
  return closing
}

function earliest(bodies: Body[], dt: number) {
  let next: Contact | undefined
  for (let i = 0; i < bodies.length; i++) {
    next = rail(bodies[i], next?.time ?? dt) ?? next
    for (let j = i + 1; j < bodies.length; j++)
      next = sweep(bodies[i], bodies[j], next?.time ?? dt) ?? next
  }
  return next
}

// Move to the earliest contact, apply its impulse, then sweep again with
// the new velocities. The cap bounds work in a pile-up against a rail.
export function advance(bodies: Body[], dt: number, finish: number, onImpact?: (body: Body) => void) {
  const player = bodies[0]
  let remaining = dt
  let impact = 0
  let firstAcross = -1
  let firstTime = Infinity
  function apply(contact: Contact) {
    const closing = resolve(contact)
    if (closing >= 4 && onImpact) {
      onImpact(contact.a)
      if (contact.b) onImpact(contact.b)
    }
    if (contact.a === player) impact = Math.max(impact, closing)
  }
  for (let pass = 0; remaining > 0; pass++) {
    const toFinish = player.speed > 0 ? (finish - player.distance) / player.speed : Infinity
    const limit = Math.max(0, Math.min(remaining, toFinish))
    // Finish a crowded substep with the constrained velocities, then settle
    // any residual overlap below. Never drop simulation time on a busy frame.
    const next = pass < maxPasses ? earliest(bodies, limit) : undefined
    const time = next?.time ?? limit
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i]
      const end = body.distance + body.speed * time
      // Two CPUs can finish in one 120 Hz tick. Compare crossing times
      // within each constant-velocity segment, before the next impact.
      if (end >= finish && body.distance < finish) {
        const arrival = dt - remaining + (finish - body.distance) / body.speed
        if (arrival < firstTime) {
          firstTime = arrival
          firstAcross = i
        }
      }
      body.x += body.lateral * time
      body.distance = end
    }
    remaining -= time
    if (time >= toFinish) {
      player.distance = finish
      return { duration: dt - remaining, impact, firstAcross }
    }
    if (!next) break
    apply(next)
  }
  // The road tangent changes slightly during a sweep. Check the final poses
  // together so pushing one car away cannot leave its neighbour inside a rail.
  for (let pass = 0; pass < maxPasses; pass++) {
    let moved = false
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]
      for (let j = i + 1; j < bodies.length; j++) {
        const overlap = sweep(a, bodies[j], 0)
        if (!overlap) continue
        apply(overlap)
        moved = true
      }
      const wall = rail(a, 0)
      if (wall) {
        apply(wall)
        moved = true
      }
    }
    if (!moved) break
  }
  player.distance = Math.min(finish, player.distance)
  return { duration: dt, impact, firstAcross }
}
