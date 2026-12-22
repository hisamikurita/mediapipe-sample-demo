import type { Race } from './race.ts'
import { deck, forkAt, swell } from './track.ts'

function ease(t: number) {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}

// Start looking just before drawing level, then let the gaze linger briefly.
// This is presentation state only. It never feeds back into steering or rank.
export class PassGlance {
  private last?: Race
  private started = -Infinity
  private side = 0
  private passed = -Infinity
  cheer = 0
  private gaps: number[] = []
  private looks: { at: number; side: number }[] = []

  rival(i: number, time: number) {
    const look = this.looks[i]
    if (!look) return 0
    const age = time - look.at
    return look.side * ease(age / .2) * (1 - ease((age - .35) / .38))
  }

  sample(race: Race) {
    const { elapsed, distance, speed, x } = race
    if (this.last !== race || !elapsed || race.fall) {
      this.last = race
      this.gaps.length = this.looks.length = 0
      this.started = this.passed = -Infinity
    }
    let closest = Infinity
    let side = 0
    for (let i = 0; i < race.cars.length; i++) {
      const other = race.cars[i]
      const gap = other.distance - distance
      const prior = this.gaps[i]
      this.gaps[i] = gap
      if (race.fall || other.fall || speed < 9) continue
      const closing = speed - other.speed
      if (prior === undefined || Math.abs(gap) > 7) continue
      if (x * other.x < 0 && forkAt(distance) && forkAt(other.distance)) continue
      const across = deck(other.distance, other.x).offset - deck(distance, x).offset
      if (Math.abs(across) < 1 || Math.abs(across) > 6.3) continue
      if ((gap >= 0 && prior < 0 && closing < -.5) || (gap <= 0 && prior > 0 && closing > .5))
        this.looks[i] = { at: elapsed, side: -Math.sign(across) }
      if (prior <= 0 || prior <= gap || closing < .5 || gap > Math.min(4.5, .22 * closing)) continue
      if (gap <= 0 && elapsed - this.passed > .82) {
        this.passed = elapsed
        if (elapsed - this.started > .6) this.started = elapsed
        this.side = Math.sign(across)
      }
      if (elapsed - this.started < 1.1) continue
      const separation = Math.hypot(across, gap)
      if (separation < closest) {
        closest = separation
        side = Math.sign(across)
      }
    }
    if (side) {
      this.started = elapsed
      this.side = side
    }
    const sincePass = elapsed - this.passed
    this.cheer = ease(sincePass / .12) * (1 - ease((sincePass - .26) / .28))
    const age = elapsed - this.started
    return this.side * ease(age / .21) * (1 - ease((age - .38) / .34))
  }
}

// Time the compression to the actual wave under the foil. The upper body
// anticipates the slope ahead, with a slower weight transfer across the feet.
export function surfBalance(s: number, steer: number, t: number, turbo: number) {
  const face = (swell(s + 9) - swell(s - 3)) / 1.55
  const load = Math.max(0, Math.min(1, .5 - swell(s + 3) * .31))
  const shift = Math.sin(s / 24 + .32 * Math.sin(t * 2.4))
  const drive = Math.min(1, turbo * 3)
  return {
    crouch: .012 + .067 * load + .014 * drive,
    pitch: -.09 - .14 * face - .08 * drive,
    roll: .185 * shift + .21 * steer,
    twist: .2 * shift - .09 * face,
    reach: -.34 * shift + .17 * Math.sin(s / 12),
    lift: .21 * face + .13 * (1 - load),
    spray: .8 + .64 * load + .24 * drive,
  }
}
