import { chart, type Note, type Side, type Song } from './music.ts'
import type { Point } from '../hands.ts'

export type Grade = 'perfect' | 'good' | 'miss'
// x is measured in lane widths from each half's innermost lane centre.
// y is the original vertical fraction of the camera image.
export type Cursor = { x: number; y: number; age: number }
export type Pair = readonly [Cursor, Cursor]
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const selected = (paw: Cursor) =>
  paw.age <= 0.15 && paw.x >= -0.5 ? clamp(Math.round(paw.x), 0, 2) : -1

// The full, uncropped image spans six straight lanes. Both the overlay and
// the judge use these coordinates even after a resize or aspect ratio change.
export function field(width: number, height: number, aspect: number) {
  const w = Math.min(width * 0.65, height * 1.28, height * aspect)
  const h = w / aspect
  return { left: (width - w) / 2, top: (height - h) * 0.56, width: w, height: h, unit: w / 6 }
}

export class Paws {
  private points: (Point | undefined)[] = []
  private capturedAt = -Infinity

  sample(points: Point[], ms: number) {
    const [a, b] = points
    // handPose has already mirrored and sorted the palm centres. Use the
    // current frame only, so a missing hand cannot leave a sticky target.
    this.points = !b && a && a.x >= 0.5 ? [undefined, a] : points
    this.capturedAt = ms
    return !!b && a.x < 0.5 && b.x >= 0.5 && b.x - a.x >= 0.16
  }

  at(now: number): Pair {
    const get = (side: Side): Cursor => {
      const p = this.points[side]
      if (!p) return { x: 0, y: 0, age: Infinity }
      return {
        x: (p.x - 0.5) * (side ? 6 : -6) - 0.5,
        y: p.y,
        age: Math.max(0, now - this.capturedAt) / 1000,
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
