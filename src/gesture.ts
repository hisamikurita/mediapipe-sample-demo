import { clamp } from './race.ts'

export type Point = { x: number; y: number; z?: number }
export type Grips = readonly [number, number]
export const holding: Grips = [1, 1]

export type PalmPositions = readonly [Point | null, Point | null]

// Model coordinates in the camera guide. Keep the hub fixed as hands move.
// Reach is half the distance between the grips in fractions of the image width.
// Bars are shallow enough to span more of a widescreen preview.
export const cameraReach = (aspect: number, bike: boolean) =>
  bike ? Math.min(0.25, 0.5 / aspect) : Math.min(0.24, 0.44 / aspect)
export const wheelGrip = { x: 0.952, y: 0.306, angle: 0.613 }
export const bikeGrip = { x: 1.426, y: 0.129, angle: 0.34 }

// Constrain released hands to the lower part of the HUD so the road stays clear.
export function freePalm(bike: boolean, side: number, point?: Point | null) {
  if (!point) return { x: side * (bike ? 1.67 : 1.32), y: 0.25 }
  const limit = bike ? 2.2 : 1.9
  return { x: Math.max(-limit, Math.min(limit, point.x)), y: Math.max(0.035, Math.min(0.77, point.y)) }
}

function palm(points: Point[]) {
  let x = 0,
    y = 0
  for (const i of [0, 5, 9, 13, 17]) {
    x += points[i].x
    y += points[i].y
  }
  return { x: 1 - x / 5, y: y / 5 }
}

// Mirrored camera coordinates, independent of MediaPipe's hand ordering.
export function wheelPose(hands: Point[][], aspect: number) {
  const points = hands
    .filter((hand) => hand.length >= 21 && hand.every(p => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z ?? 0)))
    .map(palm)
    .sort((a, b) => a.x - b.x)
  const [left, right] = points
  if (!right || right.x - left.x < 0.14) return { points, aspect, angle: null }
  return { points, aspect, angle: Math.atan2(right.y - left.y, (right.x - left.x) * aspect) }
}

// A detected palm holds its side throughout a turn. Only the outer strip of
// the camera image releases it. Re-enter a little further in to avoid flicker.
const releaseInset = 0.05
const regrabInset = 0.08
const trackingGrace = 165

export class PawTracker {
  readonly positions: [Point | null, Point | null] = [null, null]
  private seen = [-Infinity, -Infinity]
  private target = [0, 0]
  private current: [number, number] = [0, 0]
  private previous?: number
  private readonly bike: boolean

  constructor(bike = false) {
    this.bike = bike
  }

  update({ points, aspect }: ReturnType<typeof wheelPose>, now: number) {
    const grip = this.bike ? bikeGrip : wheelGrip
    const scale = grip.x / cameraReach(aspect, this.bike)
    const [left, right] = this.positions
    const split = left && right ? (left.x + right.x) / 2 : 0
    for (const [i, point] of points.entries()) {
      const x = (point.x - 0.5) * scale
      const y = grip.y + (0.5 - point.y) * scale / aspect
      const index = points.length === 1 ? Number(x > split) : i
      const dt = now - this.seen[index]
      const wasReleased = dt < trackingGrace && this.target[index] === 0
      const inset = Math.min(point.x, 1 - point.x, point.y, 1 - point.y)
      this.target[index] = Number(inset >= (wasReleased ? regrabInset : releaseInset))
      const last = this.positions[index]
      const ease = 1 - Math.exp(-Math.max(0, dt) / 44)
      this.positions[index] = last
        ? { x: last.x + ease * (x - last.x), y: last.y + ease * (y - last.y) }
        : { x, y }
      this.seen[index] = now
    }
  }

  sample(now: number): Grips {
    const alpha = this.previous === undefined ? 1 : 1 - Math.exp(-Math.max(0, now - this.previous) / 55)
    this.previous = now
    for (const i of [0, 1]) {
      const lost = now - this.seen[i] >= trackingGrace
      const target = lost ? 0 : this.target[i]
      this.current[i] += alpha * (target - this.current[i])
      if (lost && this.current[i] < 0.02) this.positions[i] = null
    }
    return this.current
  }
}

export function steering(angle: number) {
  const degrees = (Math.abs(angle) * 180) / Math.PI
  // Allow a few degrees of jitter around level.
  return Math.sign(angle) * clamp(Math.max(0, degrees - 4) / 23)
}
