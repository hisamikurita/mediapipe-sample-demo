import { titleAngles, type Vehicle } from './vehicles.ts'

const ease = (t: number) => {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

const enterTime = .72
const reactions = {
  racer:  { turn: .28, grin: .63, salute: 1, lean: .12 },
  buggy:  { turn: .27, grin: 1, salute: .24, lean: .25 },
  bike:   { turn: .39, grin: .53, salute: .34, lean: .82 },
  tandem: { turn: .55, grin: .98, salute: 1, lean: .47 },
}

// At most two cars ever share the turntable. Repeated clicks replace the
// pending destination, rather than starting a new queue of animations.
export class Garage {
  private current?: Vehicle
  private leaving?: Vehicle
  private fromAngle = 0
  private lastAngle = 0
  private repeatOffset = 0
  private entered = -Infinity
  private greet = -Infinity
  private revision = 0

  sample(id: Vehicle, seconds: number, rotation: number, revision: number, motion: boolean) {
    if (!this.current || !motion) {
      this.current = id
      this.leaving = undefined
      this.entered = this.greet = -Infinity
      this.revision = revision
    }
    if (seconds - this.entered >= enterTime) this.leaving = undefined
    if (!this.leaving && (id !== this.current || this.revision !== revision)) {
      this.fromAngle = this.lastAngle
      this.repeatOffset = 0
      if (id !== this.current) {
        this.leaving = this.current
        this.entered = seconds
        this.current = id
      } else {
        const offset = this.lastAngle - titleAngles[id]
        this.repeatOffset = Math.atan2(Math.sin(offset), Math.cos(offset))
      }
      this.revision = revision
      this.greet = seconds + (this.leaving ? .36 : 0)
    }
    const age = seconds - this.entered
    const t = 1 - (1 - ease(age / enterTime)) ** 1.4
    const out = ease(age / .7)
    const greeting = seconds - this.greet
    const wave = ease(greeting / .27) * (1 - ease((greeting - .71) / .47))
    const profile = reactions[this.current]
    const nod = wave ? wave * Math.sin(greeting * 10) : 0
    const steer = profile.lean * Math.sin(Math.PI * t) + .12 * nod
    const yaw = titleAngles[this.current] + (id === this.current ? rotation : 0)
      + this.repeatOffset * (1 - ease(greeting / .45)) - .36 * (1 - t)
    this.lastAngle = yaw
    return {
      current: this.current, leaving: this.leaving,
      exitYaw: this.fromAngle - .88 * out, out, yaw, steer, t, nod,
      glance: -profile.turn * wave,
      joy: wave * profile.grin,
      salute: wave * profile.salute,
    }
  }
}
