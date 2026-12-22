import { bank, bend, center, deck, heading, height, roadEdgeAt, slope } from '../track.ts'

export const axleHeight = 3.15 // tube_point in art/voyage.py

// Project onto the local road normal, including where the station differs
// from -Z. This module also runs without a Three.js context in the worker.
export function stationOf(x: number, z: number) {
  let s = -z
  for (let i = 0; i < 5; i++) {
    const dx = x - center(s), m = slope(s)
    s -= (s + z - dx * m) / (1 + m * m - dx * bend(s))
  }
  return s
}

export type TrackPart = { points: Float32Array; ribbon: boolean }
export function trackAttributes({ points, ribbon }: TrackPart) {
  const count = points.length / 3
  const lane = new Float32Array(count * 4)
  const camber = ribbon ? new Float32Array(count) : undefined
  for (let i = 0; i < count; i++) {
    const x = points[3*i], z = points[3*i+2]
    const s = stationOf(x, z), a = heading(s)
    if (camber) {
      lane[4*i] = center(s)
      lane[4*i+1] = height(s) + axleHeight
      lane[4*i+2] = -s
      lane[4*i+3] = a
      camber[i] = bank(s)
    } else {
      const dx = (x - center(s)) * Math.cos(a) - (z + s) * Math.sin(a)
      const branch = deck(s, Math.sign(dx))
      lane[4*i] = s
      lane[4*i+1] = dx - branch.offset + Math.sign(dx)
      lane[4*i+2] = points[3*i+1] - height(s) - branch.rise - dx * bank(s)
      lane[4*i+3] = roadEdgeAt(s)
    }
  }
  return { lane, camber }
}

export type DetailPart = { indices: Uint32Array; points: Float32Array }
export type TrackResult = ReturnType<typeof trackAttributes>
export type MeshRequest = { track: TrackPart[]; detail: DetailPart[] }
export type MeshReply = { track: TrackResult[] } | { reduced: Uint32Array[] }
