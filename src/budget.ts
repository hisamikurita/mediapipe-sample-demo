// Use real animation-frame intervals, never the physics step (which is
// capped and may be replayed). A single long frame cannot change quality.
export class FrameBudget {
  private time = 0
  private frames = 0
  private smooth = 0
  level = 0

  sample(dt: number) {
    if (dt <= 0 || dt > .15) return false
    this.time += dt
    this.frames++
    if (this.time < 1.25) return false
    const average = this.time / this.frames
    this.time = this.frames = 0
    this.smooth = average < .018 ? this.smooth + 1 : 0
    const previous = this.level
    if (average > .0215 && this.level < 2) this.level++
    else if (this.smooth >= 5 && this.level > 0) {
      this.level--
      this.smooth = 0
    }
    return this.level !== previous
  }
}
