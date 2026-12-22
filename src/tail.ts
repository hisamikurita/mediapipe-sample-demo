import { CatmullRomCurve3, Vector3 } from 'three'
import guides from '../art/tails.json' with { type: 'json' }
import { bend, grade, slope } from './track.ts'
import type { Body } from './collision.ts'

// Blender +Y forward becomes -Z in glTF. Match the clamped end tangents
// of smooth_profile() in art/patchy.py, including all eight rings per span.
const local = ([x, y, z]: number[]) => new Vector3(x, z, -y)
const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v))

function restShape(guide: typeof guides.short) {
  const p = guide.points.map(local)
  const spans = p.length - 1
  const curve = new CatmullRomCurve3([p[0], ...p, p[spans]], false, 'catmullrom')
  const rings = Array.from({ length: spans * 8 + 1 }, (_, i) => curve.getPoint((1 + i / 8) / (spans + 2)))
  const nodes = rings.filter((_, i) => i % 4 === 0)
  nodes.push(local(guide.anchor))
  return { rings, nodes }
}
const short = restShape(guides.short)
const long = restShape(guides.tandem)

export class Tail {
  readonly rest: Vector3[]
  readonly rings: Vector3[]
  readonly points: Vector3[]
  private velocities: Vector3[]
  private previous: Vector3[]
  private lengths: number[]
  private weights: number[]
  private delta = new Vector3()
  private time?: number
  private speed = 0
  private lateral = 0
  private steering = 0

  constructor(tandem: boolean) {
    const shape = tandem ? long : short
    this.rings = shape.rings
    this.rest = shape.nodes
    this.points = this.rest.map((p) => p.clone())
    this.previous = this.rest.map((p) => p.clone())
    this.velocities = this.rest.map(() => new Vector3())
    this.lengths = this.rest.map((p, i) => i ? p.distanceTo(this.rest[i - 1]) : 0)
    // Inverse masses. Pin the eyelet and let the heavier balloon pull on the cord.
    this.weights = this.rest.map((_, i) => !i ? 0 : i === this.rest.length - 1 ? 0.42 : 1)
  }

  reset() {
    this.time = undefined
    for (let i = 0; i < this.points.length; i++) {
      this.points[i].copy(this.rest[i])
      this.velocities[i].set(0, 0, 0)
    }
  }

  advance(time: number, body: Body, revs: number) {
    const dt = this.time === undefined ? 0 : time - this.time
    if (dt < 0 || dt > 0.25) this.reset()
    const { speed, lateral, steer, distance } = body
    if (dt > 0 && dt <= 0.25) {
      // Velocity jumps carry the direction of a collision, including a hit
      // from behind. Spread a frame's impulse over its integration steps.
      const side = limit((lateral - this.lateral) * 0.33 + (steer - this.steering) * 0.65, 3.2)
      const forward = limit((speed - this.speed) * 0.23, 3.4)
      const curve = speed * speed * bend(distance) / Math.hypot(1, slope(distance))
      const rise = speed * speed * (grade(distance + 1) - grade(distance - 1)) * 0.5
      const wind = (speed / 51) ** 2
      const ax = -side / dt - limit(curve * 0.26, 10)
      const ay = -limit(rise * 0.52, 7)
      const az = forward / dt + 4.3 * wind
      const n = Math.ceil(dt * 120 - 1e-8) || 1
      for (let i = 0; i < n; i++) {
        const t = time - dt + (i + 1) * dt / n
        this.integrate(dt / n, ax, ay, az, wind, revs, t)
      }
    }
    this.time = time
    this.speed = speed
    this.lateral = lateral
    this.steering = steer
  }

  private integrate(dt: number, ax: number, ay: number, az: number, wind: number, revs: number, t: number) {
    const p = this.points
    const end = p.length - 1
    const d = this.delta
    // Wind gusts and engine pulses act as forces, never as prescribed poses.
    const gust = wind * (Math.sin(t * 8.7) + 0.6 * Math.sin(t * 13.5))
    const pulse = (0.48 + revs * 3.8) * Math.sin(t * 10.9)
    for (let i = 1; i <= end; i++) {
      const heart = i === end
      const u = i / end
      const v = this.velocities[i]
      this.previous[i].copy(p[i])
      // A curved elastic cord, lightly buoyant heart and a stiffer root.
      const stiffness = heart ? 31 : 60 + 155 * (1 - u) ** 2
      v.addScaledVector(d.subVectors(this.rest[i], p[i]), stiffness * dt)
      v.x += (ax + (gust * 2.3 + pulse) * u) * dt
      v.y += (ay - 9.81 + (heart ? 15.6 : 8.8) + (pulse + 1.6 * gust) * u) * dt
      v.z += (az * (heart ? 1.55 : 1) + gust) * dt
      v.multiplyScalar(Math.exp(-dt * (heart ? 3.3 : 5.5)))
      p[i].addScaledVector(v, dt)
    }

    // Mass-weighted distance constraints retain the model's arc length.
    // Limit displacement near the seat, especially beside the pillion rider.
    for (let pass = 0; pass < 8; pass++) {
      for (let i = 1; i <= end; i++) {
        const a = this.weights[i - 1], b = this.weights[i]
        const length = d.subVectors(p[i], p[i - 1]).length()
        if (length < 1e-8) continue
        d.multiplyScalar((length - this.lengths[i]) / (length * (a + b)))
        p[i - 1].addScaledVector(d, a)
        p[i].addScaledVector(d, -b)
      }
      for (let i = 1; i < end; i++) {
        const u = i / end
        const reach = 0.42 * u * u
        d.subVectors(p[i], this.rest[i])
        if (d.lengthSq() > reach * reach) p[i].copy(this.rest[i]).add(d.setLength(reach))
      }
      // Keep the heart above the knot even after a hard stop.
      const knot = p[end - 1]
      d.subVectors(p[end], knot)
      d.y = Math.max(d.y, 0.108, 1.24 * Math.hypot(d.x, d.z))
      p[end].copy(knot).add(d.setLength(this.lengths[end]))
    }
    for (let i = 1; i <= end; i++) {
      this.velocities[i].subVectors(p[i], this.previous[i]).multiplyScalar(1 / dt)
    }
  }
}
