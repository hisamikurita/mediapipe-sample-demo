import { voyage, onWater, onSwell } from './track.ts'

const { entry, sea, shore } = voyage
// Radius is the clear opening for a gate, half-width for an obstacle.
// All hazards are on undivided track, with room to pass on at least one side.
export const features = [
  { kind: 'ring', s: entry + 93, x: -2.1, range: 0, radius: 2.45 },
  { kind: 'ice', s: entry + 273, x: 2.85, range: .73, radius: 1.03 },
  { kind: 'ball', s: sea + 603, x: 2.38, range: 1.27, radius: 1.27 },
  { kind: 'ball', s: sea + 711, x: -3.07, range: 1.22, radius: 1.38 },
  { kind: 'ring', s: shore + 114, x: 2.1, range: 0, radius: 2.45 },
  { kind: 'ice', s: shore + 283, x: -3.55, range: .68, radius: .94 },
] as const
export type Feature = typeof features[number]
export type ObstacleHit = {
  feature: Exclude<Feature, { kind: 'ring' }>
  time: number
  x: number
  side: number
  loss: number
  speed: number
}
export const impactDuration = 1.1

// Apply the same ballistic path to the 3D prop and the Canvas fallback.
export function rebound(hit: ObstacleHit, age: number) {
  return {
    s: hit.feature.s + age * (hit.speed * .88 + 10),
    x: hit.x + hit.side * (age * 8.5 + age * age * 3),
    rise: age * (12.4 - age * 10),
  }
}
export const shardCount = 36
export const shatterDuration = .69

// Large pieces keep some momentum while fine slivers tumble behind the rider.
export function shardPose(hit: ObstacleHit, age: number, i: number) {
  const a = i * 2.39996
  const u = i * .754877 % 1
  const t = Math.min(1, Math.max(0, (age - .14) / (shatterDuration - .14)))
  return {
    x: hit.x + Math.cos(a) * (.45 + age * (6 + u * 5)),
    s: hit.feature.s + .48 * Math.sin(a) + age * hit.speed * (.54 + .57 * u),
    height: Math.max(.05, 1.16 + .54 * Math.sin(a*3) + age * (3.3 + 9*u - 16*age)),
    spin: a + 7*age,
    tumble: i + age * (5 + 16*u),
    size: (.19 + .67 * (i*.419 % 1)) * (1 - t*t*(3 - 2*t)),
  }
}

export const iceAngle = .29
export const warpSpeed = 96
export const warpDuration = 1.04

// Same simulation clock and path for rendering, contact and CPU anticipation.
export function featureX(item: Feature, elapsed: number) {
  return item.x + item.range * Math.sin(elapsed * (item.kind === 'ball' ? 1.57 : 1.2) + item.s)
}

export function upcomingFeature(s: number) {
  for (const item of features) {
    const gap = item.s - s
    if (gap > 106) break
    if (item.kind === 'ice' && gap > 82) continue
    if (gap < 4) continue
    return item
  }
}

export function stageHint(s: number) {
  const item = upcomingFeature(s)
  if (!item) return ''
  if (item.kind === 'ring') return item.x < 0 ? '左の光のリングで超加速' : '右の光のリングで超加速'
  return item.kind === 'ice' ? (item.x > 0 ? '右から氷が来る！' : '左から氷が来る！') : 'ビーチボールをよけよう'
}

// Longshore current and the downhill component of the two waves in water.ts.
// Keep ample steering authority against the strongest opposing current.
export function undertow(s: number, x: number, t: number) {
  if (!onWater(s)) return 0
  return onSwell(s) * (1.45 * Math.sin((s - sea) * .032 - t * .29)
    - .79 * Math.cos(s * .124 + x * .23 - 1.77 * t)
    + .48 * Math.cos(s * .199 - x * .37 + 1.22 * t))
}
