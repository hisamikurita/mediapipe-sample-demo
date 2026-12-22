import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Race, rescuePose, rescueTime } from '../src/race.ts'
import { bank, forks, height, grade, surfing, voyage, openEdge, roadEdge, roadEdgeAt, onWater } from '../src/track.ts'
import { point } from '../src/three/course.ts'
import { sweep } from '../src/collision.ts'
import { vehicleIds } from '../src/vehicles.ts'

const { entry, sea, shore, exit, transition } = voyage

test('a shoulder camera crossing the lane centre stays on the rider’s fork', () => {
  for (const { start, end } of forks.filter(f => onWater(f.start))) {
    for (let s = start; s <= end; s += 2) {
      for (const x of [-2.46, -1.4, 1.4, 2.46]) {
        const lateral = 1.95 - x * .21
        const delta = point(s, x, 2.3, lateral).sub(point(s, x))
        assert.ok(Math.abs(Math.hypot(delta.x, delta.z) - lateral) < 1e-9)
        assert.ok(Math.abs(delta.y - 2.3 - lateral * bank(s)) < 1e-9)
      }
    }
  }
})

test('surface, vehicle and camera slopes are continuous at every portal', () => {
  for (const s of [entry, sea, shore, exit]) {
    assert.ok(Math.abs(height(s - .001) - height(s + .001)) < .001)
    assert.ok(Math.abs(grade(s - .001) - grade(s + .001)) < .001)
  }
  for (const [s, sign] of [[sea, 1], [shore, -1]]) {
    assert.equal(surfing(s - sign * transition / 2), 0)
    assert.equal(surfing(s), .5)
    assert.equal(surfing(s + sign * transition / 2), 1)
    for (let t = -40; t < 40; t++) {
      const increment = surfing(s + sign * (t + 1)) - surfing(s + sign * t)
      assert.ok(increment >= 0 && increment < .03)
    }
  }
  assert.ok(onWater(1470) && !openEdge(1470))
})

test('wheel and board collisions use different footprints on the same racing line', () => {
  const driver = (distance, x) => ({ vehicle: 'racer', distance, x, steer: 0, lateral: 0, speed: 45 })
  assert.ok(sweep(driver(830, 0), driver(830, 2), 0))
  assert.equal(sweep(driver(1470, 0), driver(1470, 2), 0), undefined)
  assert.ok(sweep(driver(1470, 0), driver(1470, 1), 0))
})

test('either edge of the two elevated sections drops each vehicle, while rivals and the timer continue', () => {
  for (const id of vehicleIds) for (const side of [-1, 1]) for (const s of [entry+44, shore+59]) {
    const r = new Race(id)
    r.cars.length = 1
    const cpu = r.cars[0]
    Object.assign(r, { distance: s, x: side * (roadEdge-.01), speed: 54, steer: side, turbo: 1 })
    Object.assign(cpu, { distance: s-15, speed: 48 })
    r.step(.04, side)
    assert.equal(r.falls, 1)
    assert.equal(r.turbo, 0)
    const dropped = r.distance
    assert.ok(r.fall > 0)
    assert.equal(sweep(r, {...r, fall: 0}, 0), undefined)
    r.step(.54, 0)
    const bottom = rescuePose(r.fall, r.x)
    assert.ok(bottom.x * side > roadEdge && bottom.height < -2)
    r.step(.5, 0)
    assert.ok(rescuePose(r.fall, r.x).height > 1)
    r.step(rescueTime - 1.08 + .055, 0)
    assert.ok(r.fall < 0 && Math.abs(r.x) < .4)
    assert.ok(r.distance > dropped && r.distance - dropped < 4)
    assert.ok(cpu.distance > s + 40)
    assert.ok(r.elapsed >= rescueTime)
    r.step(.8, 0)
    assert.equal(r.fall, 0)
  }
})

test('streets and the buoyed watercourse keep cars on the road', () => {
  for (const distance of [entry-50, sea+235, exit+16]) {
    const r = new Race()
    r.cars.length = 0
    Object.assign(r, {distance, x: roadEdgeAt(distance), speed: 51})
    r.step(.08, 1)
    assert.equal(r.falls, 0)
    assert.ok(r.x < roadEdgeAt(r.distance)-.5)
  }
})
