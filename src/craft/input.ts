import type { Point } from '../hands.ts'

export type Hand = { x: number; y: number; held: boolean }
export type Hands = [Hand | null, Hand | null]
export type Tracked = Point & { tip: Point; pinch: number }

// Lower pinchAt if open hands grab by accident; raise it if a pinch is missed.
const pinchAt = 0.28
export const releaseAt = 0.45
// A single noisy frame must not count as a pinch.
const pinchHold = 80
const grace = 300
const homes = [
  { x: 0.25, y: 0.5 },
  { x: 0.75, y: 0.5 },
]
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

type Slot = { target: Point; at: Point; held: boolean; closedAt: number; seen: number }

// Each hand keeps its slot by proximity, so crossed hands do not swap handles.
export class Cursors {
  private slots: Slot[] = homes.map((home) => ({ target: home, at: home, held: false, closedAt: Infinity, seen: -Infinity }))
  private readonly anchor: 'palm' | 'tip'

  constructor(anchor: 'palm' | 'tip') {
    this.anchor = anchor
  }

  update(points: Tracked[], now: number) {
    const recent = this.slots.map((slot) => now - slot.seen < grace)
    // The inner part of the image covers the whole stage: hands leave the frame before its edge.
    const targets = points.slice(0, 2).map((point) => {
      const p = this.anchor === 'tip' ? point.tip : point
      return { x: clamp((p.x - 0.15) / 0.7), y: clamp((p.y - 0.15) / 0.65) }
    })
    const cost = (i: number, slot: number) =>
      distance(targets[i], recent[slot] ? this.slots[slot].target : homes[slot])
    let order = [0, 1]
    if (targets.length === 2) {
      if (cost(0, 1) + cost(1, 0) < cost(0, 0) + cost(1, 1)) order = [1, 0]
    } else if (targets.length === 1) {
      const slot = recent[0] !== recent[1] ? Number(recent[1]) : Number(cost(0, 1) < cost(0, 0))
      order = [slot]
    }
    targets.forEach((target, i) => {
      const slot = this.slots[order[i]]
      const fresh = !recent[order[i]]
      slot.target = target
      if (fresh) slot.at = target
      const wasHeld = slot.held && !fresh
      const closed = points[i].pinch < (wasHeld ? releaseAt : pinchAt)
      slot.closedAt = closed ? (fresh ? now : Math.min(slot.closedAt, now)) : Infinity
      slot.held = closed && (wasHeld || now - slot.closedAt >= pinchHold)
      slot.seen = now
    })
  }

  held(now: number) {
    return this.slots.map((slot) => (now - slot.seen < grace ? slot.held : null))
  }

  // Heavy smoothing for tremor, almost none for a deliberate swipe.
  at(now: number, dt: number): Hands {
    return this.slots.map((slot) => {
      if (now - slot.seen >= grace) return null
      const { at, target } = slot
      const k = 1 - Math.exp(-dt * Math.min(45, 9 + 400 * distance(at, target)))
      slot.at = { x: at.x + (target.x - at.x) * k, y: at.y + (target.y - at.y) * k }
      return { ...slot.at, held: slot.held }
    }) as Hands
  }
}
