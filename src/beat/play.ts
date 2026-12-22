import { chart, type Side, type Song } from './music.ts'
import type { Point } from '../hands.ts'

export type Grade = 'perfect' | 'good' | 'miss'
export const windowSeconds = 0.205

export class Run {
  readonly notes
  hits = { perfect: 0, good: 0, miss: 0 }
  combo = 0
  maxCombo = 0

  constructor(song: Song) {
    this.notes = chart(song).map((n) => ({ ...n, grade: null as Grade | null }))
  }

  get score() {
    return Math.round((100000 * (this.hits.perfect + 0.6 * this.hits.good)) / this.notes.length)
  }

  private judge(note: (typeof this.notes)[number], grade: Grade) {
    note.grade = grade
    this.hits[grade]++
    this.combo = grade === 'miss' ? 0 : this.combo + 1
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    return grade
  }

  strike(side: Side, time: number) {
    const note = this.notes.find((n) => !n.grade && n.side === side && Math.abs(n.time - time) <= windowSeconds)
    if (note) return this.judge(note, Math.abs(note.time - time) <= 0.105 ? 'perfect' : 'good')
  }

  // Wait for an outstanding detector frame before retiring a note.
  advance(now: number, autoplay: boolean, report: (side: Side, grade: Grade) => void) {
    for (const n of this.notes) {
      if (n.time > now) break
      if (n.grade) continue
      if (autoplay || now - n.time > windowSeconds + 0.09)
        report(n.side, this.judge(n, autoplay ? 'perfect' : 'miss'))
    }
  }
}

// Downstroke from a local high point. A lifted palm rearms the stick at any
// height. Long tracking gaps reset the baseline rather than causing a hit.
class Stick {
  seen = -Infinity
  private high = 0
  private low = 0
  private armed = true
  private last = -Infinity
  private y = 0

  sample(point: Point, ms: number) {
    const dt = ms - this.seen
    if (dt <= 0) return false
    this.seen = ms
    if (dt > 155) {
      this.high = this.low = this.y = point.y
      this.armed = true
      return false
    }
    const previous = this.y
    this.y += (point.y - this.y) * (1 - Math.exp(-dt / 24))
    if (!this.armed) {
      this.low = Math.max(this.low, this.y)
      if (this.low - this.y >= 0.055) {
        this.armed = true
        this.high = this.y
      }
      return false
    }
    this.high = Math.min(this.y, this.high + dt * 0.00016)
    if (this.y - this.high < 0.067 || this.y - previous < 0.00032 * dt || ms - this.last < 155) return false
    this.last = ms
    this.armed = false
    this.low = this.y
    return true
  }
}

export class Drummer {
  private sticks = [new Stick(), new Stick()]
  private mid = 0.5
  sample(points: Point[], ms: number, play: (side: Side) => void) {
    const [a, b] = points
    if (!a || (b && b.x - a.x < 0.12)) return
    if (b) this.mid = (a.x + b.x) / 2
    const left = b || a.x < this.mid ? a : undefined
    const right = b || (!left ? a : undefined)
    if (left && this.sticks[0].sample(left, ms)) play(0)
    if (right && this.sticks[1].sample(right, ms)) play(1)
  }
  seen(side: Side, now: number) {
    return now - this.sticks[side].seen < 260
  }
}
