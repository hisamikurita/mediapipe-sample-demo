import { chart, type Note, type Side, type Song } from './music.ts'
import type { Point } from '../hands.ts'

export type Grade = 'perfect' | 'good' | 'miss'
// x is a continuous lane coordinate, mirrored for the left half.
// Height is shown by the paw but doesn't gate the hit.
export type Cursor = { x: number; y: number; age: number }
export type Pair = readonly [Cursor, Cursor]
export const selected = (paw: Cursor) => (paw.age <= 0.15 ? clamp(Math.round(paw.x), 0, 2) : -1)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// Neutral palms sit on the two middle lanes. Learn the player's actual reach
// from the pre-roll, so the outer lanes don't require leaving the camera.
export class Paws {
  private centers = [
    { x: 0.3, y: 0.5 },
    { x: 0.7, y: 0.5 },
  ]
  private latest = this.centers.map((p) => ({ ...p, ms: -Infinity }))
  private divider = 0.5
  private calibrated = false

  sample(points: Point[], ms: number, setup: boolean) {
    const [a, b] = points
    const ready = !!b && b.x - a.x >= 0.16
    if (setup && ready) {
      const mix = this.calibrated ? 0.12 : 1
      for (const side of [0, 1] as const) {
        const c = this.centers[side]
        c.x += (points[side].x - c.x) * mix
        c.y += (points[side].y - c.y) * mix
      }
      this.divider = (this.centers[0].x + this.centers[1].x) / 2
      this.calibrated = true
    }
    // A single visible palm can keep moving while its partner is occluded.
    const pair = !b && a && a.x >= this.divider ? [undefined, a] : [a, b]
    for (const [i, p] of pair.entries()) {
      if (!p) continue
      const last = this.latest[i],
        dt = ms - last.ms
      if (dt <= 0) continue
      const mix = 1 - Math.exp(-dt / 29)
      last.x += (p.x - last.x) * mix
      last.y += (p.y - last.y) * mix
      last.ms = ms
    }
    return ready
  }

  at(now: number): Pair {
    const get = (i: Side) => {
      const last = this.latest[i],
        c = this.centers[i]
      const span = clamp(
        Math.min(Math.abs(c.x - this.divider) * 0.62, (i ? 1 - c.x : c.x) * 0.65),
        0.065,
        0.125,
      )
      return {
        x: clamp(1 + ((last.x - c.x) * (i ? 1 : -1)) / span, -0.32, 2.32),
        y: clamp((last.y - c.y) * 3.4, -1, 1),
        age: Math.max(0, now - last.ms) / 1000,
      }
    }
    return [get(0), get(1)]
  }
}

export class Run {
  readonly notes
  private readonly parts
  private next = 0
  hits = { perfect: 0, good: 0, miss: 0 }
  combo = 0
  maxCombo = 0

  constructor(song: Song) {
    this.notes = chart(song).map((n) => ({ ...n, grade: null as Grade | null }))
    this.parts = [0, 1].map((side) => this.notes.filter((n) => n.side === side))
  }

  get score() {
    return Math.round((100000 * (this.hits.perfect + 0.6 * this.hits.good)) / this.notes.length)
  }

  // Input is continuous. Resolve a note on the music clock, never when the
  // player first moves into its lane. A late camera sample gets a small grace.
  advance(now: number, cursors: Pair, autoplay: boolean, report: (note: Note, grade: Grade) => void) {
    for (let i = this.next; i < this.notes.length; i++) {
      const n = this.notes[i]
      if (n.time > now) break
      if (n.grade) continue
      const hand = cursors[n.side]
      const delta = now - n.time
      const captured = delta - hand.age
      if (autoplay) n.grade = 'perfect'
      else if (selected(hand) === n.lane && captured <= 0.145 && delta <= 0.245)
        n.grade = captured <= 0.075 && Math.abs(hand.x - n.lane) <= 0.43 ? 'perfect' : 'good'
      else if (delta > 0.245 || captured > 0.145) n.grade = 'miss'
      else continue
      this.hits[n.grade]++
      this.combo = n.grade === 'miss' ? 0 : this.combo + 1
      this.maxCombo = Math.max(this.maxCombo, this.combo)
      report(n, n.grade)
    }
    while (this.notes[this.next]?.grade) this.next++
  }

  demo(time: number): Pair {
    const hand = (side: Side) => {
      const notes = this.parts[side]
      const i = notes.findIndex((n) => n.time > time)
      if (i < 0) return { x: notes[notes.length - 1].lane, y: 0, age: 0 }
      const a = notes[i - 1] ?? { time: -1, lane: 1 },
        b = notes[i]
      const duration = Math.min(0.6, (b.time - a.time) * 0.78)
      const p = clamp(1 - (b.time - time) / duration, 0, 1)
      return {
        x: a.lane + (b.lane - a.lane) * p * p * (3 - 2 * p),
        y: a.lane === b.lane ? 0 : -0.46 * Math.sin(p * Math.PI),
        age: 0,
      }
    }
    return [hand(0), hand(1)]
  }
}
