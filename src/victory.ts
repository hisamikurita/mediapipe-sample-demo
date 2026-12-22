import { Race, finish } from './race.ts'

// A separate, unscored drive. No collisions, pickups or tracking input
// can change the final result while the camera follows the driver.
export class VictoryRun extends Race {
  seconds = 0
  constructor(result: Race) {
    super(result.vehicle)
    this.distance = finish
    this.elapsed = result.elapsed
    this.x = result.x
    this.steer = result.steer
    this.speed = result.speed
    this.cars.forEach((car, i) => Object.assign(car, result.cars[i]))
  }

  coast(dt: number) {
    this.seconds += dt
    this.elapsed += dt
    const drag = Math.exp(-dt * 1.86)
    this.distance += 9 * dt + (this.speed - 9) * (1 - drag) / 1.86
    this.speed = 9 + (this.speed - 9) * drag
    this.x *= Math.exp(-dt * 1.12)
    this.steer *= Math.exp(-dt * 3.6)
    for (const car of this.cars) car.distance += car.speed * dt
    if (this.seconds > 1.3) this.cars.length = 0
  }

  // Loop the tree-lined promenade, well clear of the end of harbour.blend.
  get endOfShot() { return this.distance >= finish + 148 }
  nextShot() { this.distance -= 400 }
}
