import { bend, forkAt, onWater, roadEdgeAt } from './track.ts'
import type { Body } from './collision.ts'

const duration = { corner: 1.5, draft: 1.22 }

// Each driver earns pace on the road. Progress is independent of the camera,
// render frame rate and race position. Shared by the player and all opponents.
export class RacingLine {
  corner = 0
  slipstream = 0
  kick = 0
  source: 'corner' | 'draft' = 'corner'
  corners = 0
  passes = 0
  private direction = 0
  private exitSide = 0
  private turned = 0
  private broken = false
  private tow?: Body

  // Keep the completed turn's arrow through the boost, even in an S-bend.
  get cornerSide() {
    return this.kick ? this.exitSide : this.direction
  }

  get remaining() {
    return this.kick / duration[this.source]
  }

  cancel() {
    this.slipstream = this.kick = this.corner = 0
    this.broken = true
    this.tow = undefined
  }

  private release(source: 'corner' | 'draft') {
    this.source = source
    this.kick = duration[source]
    this.exitSide = this.direction
    this.tow = undefined
    this.slipstream = 0
    if (source === 'corner') this.corners++
    else this.passes++
  }

  update(car: Body, others: Body[], dt: number, contact: boolean) {
    const { x, speed, distance: s, steer } = car
    this.kick = Math.max(0, this.kick - dt)
    // Integrate time steering into a sustained bend. Ignore shallow kinks,
    // countersteering and grinding a wall. Reward only once at the exit.
    const curve = bend(s)
    const side = Math.abs(curve) > (this.direction ? .011 : .016) ? Math.sign(curve) : 0
    const blocked = contact || !!car.fall || speed < 25 || Math.abs(x) > roadEdgeAt(s) - 1.45
    if (side !== this.direction) {
      if (!blocked && !this.broken && this.corner >= 1 && this.turned >= .45)
        this.release('corner')
      this.direction = side
      this.corner = this.turned = 0
      this.broken = false
    }
    if (blocked) {
      if (contact || car.fall) this.cancel()
      this.broken = true
      this.corner = 0
      this.slipstream = 0
      this.tow = undefined
      return
    }
    if (side && !this.broken) {
      const into = side * steer
      this.turned += dt
      this.corner = Math.max(0, Math.min(1, this.corner + dt * (into > .19 ? 2.38 : into < -.25 ? -3 : 0)))
    }

    // Charge behind one car, then move out alongside. A car on another
    // deck or in the air cannot supply a slipstream.
    if (this.kick || onWater(s)) {
      this.slipstream = 0
      this.tow = undefined
      return
    }
    const split = forkAt(s)
    const reachable = (other: Body) => !other.fall && other.speed > 22 &&
      (x * other.x >= 0 || !(split || forkAt(other.distance)))
    if (this.tow && this.slipstream >= 1 && reachable(this.tow)) {
      const gap = this.tow.distance - s
      if (gap > 0 && gap <= 24) {
        if (Math.abs(this.tow.x - x) > 2 && Math.abs(steer) > .18) this.release('draft')
        return
      }
    }
    let ahead: Body | undefined
    let nearest = 22
    for (const other of others) {
      const gap = other.distance - s
      if (gap < 4 || gap >= nearest || Math.abs(other.x - x) > 1.65 || !reachable(other)) continue
      nearest = gap
      ahead = other
    }
    if (ahead !== this.tow) this.slipstream = 0
    this.tow = ahead
    if (ahead) this.slipstream = Math.min(1, this.slipstream + dt / .58)
  }
}
