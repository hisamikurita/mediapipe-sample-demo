// Track coordinates match the causeway in art/harbour.py. Distances are in metres.
import course from '../art/course.json' with { type: 'json' }

export const { startLine, forks, voyage, orbit } = course
const { halfWidth, branchWidth, approach, merge, flare } = course.road
export const roadEdge = halfWidth

// Match art/route.py. Grow the usable shoulder before the divider and
// keep it across both decks, then taper it back after the merge.
export function roadEdgeAt(s: number) {
  for (const fork of forks) {
    if (s < fork.start - approach) break
    if (s <= fork.end + merge) {
      const t = Math.min((s - fork.start + approach) / (approach + flare), (fork.end - s + merge) / (merge + flare))
      return halfWidth + (branchWidth - halfWidth) * smooth(t)
    }
  }
  return halfWidth
}
// C³ joins at both ends of every turn. Blender uses the same sin⁴
// profile in art/route.py, including its first and second derivatives.
const curves = course.curves.map(turn => ({ ...turn, w: Math.PI / (turn.end - turn.start) }))
function sweep(s: number, derivative: 0 | 1 | 2, vertical = false) {
  for (const { start, end, offset, crest, w } of curves) {
    if (s <= start || s >= end) continue
    const t = (s - start) * w
    if (derivative === 2) return 2 * offset * w*w * (Math.cos(2*t) - Math.cos(4*t))
    if (derivative === 1) return offset * w * Math.sin(2*t) * (1 - Math.cos(2*t))
    return (vertical ? crest : offset) * Math.sin(t)**4
  }
  return 0
}

export const center = (s: number) =>
  sweep(s, 0) + 35 * Math.sin(s / 116) - 13 * Math.sin(s / 66) + 8 * (1 - Math.cos(s / 31))
export const slope = (s: number) =>
  sweep(s, 1) + (35 / 116) * Math.cos(s / 116) - (13 / 66) * Math.cos(s / 66) + (8 / 31) * Math.sin(s / 31)
export const bend = (s: number) =>
  sweep(s, 2) + (-35 / 116 ** 2) * Math.sin(s / 116) + (13 / 66 ** 2) * Math.sin(s / 66) + (8 / 31 ** 2) * Math.cos(s / 31)
export const bank = (s: number) => -0.09 * Math.tanh(100 * bend(s)) * (1 - Math.exp((-s * s) / 1600))

const { entry, sea, shore, exit, transition } = voyage
export const openEdge = (s: number) => (s >= entry && s < sea) || (s >= shore && s < exit) ||
  (s >= orbit.start && s < entry && course.orbitalDrops.some(([a, b]) => s >= a && s < b))
export const onWater = (s: number) => s >= sea && s < shore

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

// Cross the stratosphere on the split, then let the tunnel pick up the light.
export const inOrbit = (s: number) => s >= orbit.start && s < entry
export const orbitLight = (s: number) =>
  smooth(.5 + (s - orbit.start) / (2 * orbit.blend)) * (1 - smooth(.5 + (s - entry) / 128))

// Chassis and collision hull switch together at the waterline.
export const rideMode = (s: number) => onWater(s) ? 1 : 0
// Bank into the wave after the switch, then straighten for the landing.
export const onSwell = (s: number) => smooth(Math.min(s - sea, shore - s) / 17)
// Only the lens and framing ease across the waterline.
export const surfing = (s: number) => smooth(0.5 + Math.min(s - sea, shore - s) / transition)
export const swell = (s: number) =>
  smooth(Math.min(s - sea, shore - s) / 52) * (1.47 * Math.sin(s / 16) + 0.32 * Math.sin(s / 7.7))

export const height = (s: number) => swell(s) + sweep(s, 0, true) +
  4.3 * Math.sin(s / 96) - 2.3 * Math.sin(s / 45) + 4.8 * (1 - Math.cos(s / 54))
export const heading = (s: number) => -Math.atan(slope(s))
export const grade = (s: number) => Math.atan((height(s + 1) - height(s - 1)) / (2 * Math.hypot(1, slope(s))))

// Keep x as a lane coordinate. Each half of the road follows a separate
// deck during a fork, with zero changes in slope at both ends.
export function forkAt(s: number) {
  return forks.find(f => s >= f.start && s <= f.end)
}

export function deck(s: number, x: number) {
  const fork = forkAt(s)
  const side = Math.sign(x)
  if (!fork || !side) return { offset: x, rise: 0 }
  const t = Math.PI * (s - fork.start) / (fork.end - fork.start)
  const ease = Math.sin(t) ** 2
  return {
    // One road swings out early, the other stays inside then opens up.
    offset: x + fork.spread * ease * (side + fork.skew * Math.cos(t)),
    rise: (side === fork.high ? fork.rise : -fork.dip) * ease,
  }
}

export function roadAngles(s: number, x: number) {
  if (!x || !forkAt(s)) return { yaw: heading(s), pitch: grade(s) }
  const { along, across, up } = splitTangent(s, x)
  return {
    yaw: heading(s) - Math.atan2(across, along),
    pitch: Math.atan2(up, Math.hypot(along, across)),
  }
}

// The flared entrance guides a car straddling the centre onto one side
// before the tip of the divider. The rails open gradually at the merge.
export function divider(s: number) {
  for (const f of forks) {
    if (s < f.start - 30 || s > f.end + 15) continue
    if (s < f.start) return 0.62 - (f.start - s) * 0.095
    if (s < f.start + 12) return 0.62 - (s - f.start) * 0.035
    if (s <= f.end) return 0.2
    return 0.2 - (s - f.end) * 0.16
  }
  return -Infinity
}

export const carHeading = (s: number, steer: number, x = 0) =>
  (x ? roadAngles(s, x).yaw : heading(s)) - 0.18 * steer - onSwell(s) * .12

// Station s follows Blender's Y axis. The same change in s covers more ground
// on a slope or on the outside of a bend. Use the local tangent at each contact.
function alongLength(s: number, x: number) {
  const horizontal = Math.hypot(1, slope(s))
  return horizontal - (x * bend(s)) / (horizontal * horizontal)
}

// The steeper ramps move across the centre-line normal as they climb.
// Project the whole deck tangent, including the changing bank at its edges.
function splitTangent(s: number, x: number) {
  const a = deck(s - .5, x), b = deck(s + .5, x)
  const up = height(s + .5) - height(s - .5) + b.rise - a.rise
    + b.offset * bank(s + .5) - a.offset * bank(s - .5)
  return { along: alongLength(s, (a.offset + b.offset) / 2), across: b.offset - a.offset, up }
}

export function metresPerStation(s: number, x: number) {
  if (!forkAt(s)) {
    const up = (height(s + 1) - height(s - 1) + x * (bank(s + 1) - bank(s - 1))) / 2
    return Math.hypot(alongLength(s, x), up)
  }
  const { along, across, up } = splitTangent(s, x)
  return Math.hypot(along, across, up)
}
