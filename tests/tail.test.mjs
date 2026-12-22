import test from 'node:test'
import assert from 'node:assert/strict'
import { Tail } from '../src/tail.ts'
import { Race } from '../src/race.ts'
import { firingRate, idleRevs, raceRevs } from '../src/engine.ts'

const stopped = { speed: 0, lateral: 0, steer: 0, x: 0, distance: 0 }

test('fixed eyelet, bounded segment stretch and attached heart during cornering and impacts', () => {
  for (const id of ['racer', 'buggy', 'bike', 'tandem']) {
    const tail = new Tail(id === 'tandem')
    const race = new Race(id)
    let hits = 0
    for (let i = 0; i < 600; i++) {
      tail.advance(race.elapsed, race, raceRevs(race.speed, race.turbo, 0))
      assert.ok(tail.points[0].equals(tail.rest[0]))
      for (let j = 1; j < tail.points.length; j++) {
        const length = tail.rest[j].distanceTo(tail.rest[j - 1])
        const stretch = tail.points[j].distanceTo(tail.points[j - 1]) / length
        const tolerance = j === tail.points.length - 1 ? 1e-6 : 0.06
        assert.ok(Math.abs(stretch - 1) < tolerance, id + ' segment ' + j + ' stretched ' + stretch)
      }
      assert.ok(tail.points.at(-1).y > tail.points.at(-2).y)
      race.step(1 / 60, Math.sin(i / 64))
      if (race.hit) hits++
    }
    assert.ok(hits > 0)
  }
})

test('acceleration trails the heart, sideways impulses carry it outward, then damping settles it', () => {
  for (const tandem of [true, false]) {
    const tail = new Tail(tandem)
    const rest = tail.rest.at(-1)
    const heart = tail.points.at(-1)
    tail.advance(0, stopped, 0)
    tail.advance(0.05, { ...stopped, speed: 10, lateral: 4 }, 0)
    assert.ok(heart.z > rest.z + 0.04)
    assert.ok(heart.x < rest.x - 0.01)
    const peak = heart.clone()
    tail.advance(0.05, stopped, 0)
    assert.ok(heart.equals(peak))
    for (let i = 4; i < 240; i++) tail.advance(i / 60, stopped, 0)
    const settled = heart.clone()
    for (let i = 240; i < 300; i++) tail.advance(i / 60, stopped, 0)
    assert.ok(settled.distanceTo(heart) < 0.03)
    tail.advance(0, stopped, 0)
    assert.deepEqual(tail.points, tail.rest)
  }
})

test('tail substeps give consistent steady motion across frame rates', () => {
  function run(fps) {
    const tail = new Tail(false)
    for (let i = 0; i <= 2 * fps; i++) tail.advance(i / fps, stopped, 0.4)
    return tail.points.at(-1)
  }
  assert.ok(run(30).distanceTo(run(120)) < 1e-5)
})

test('revs rise and fall in the garage and countdown, drop on upshift and rise on boost', () => {
  assert.ok(idleRevs(0.2) > idleRevs(3) + 0.4)
  assert.ok(raceRevs(0, 0, 1.8) > raceRevs(0, 0, 2.1))
  assert.ok(raceRevs(15, 0, 0) < raceRevs(14.9, 0, 0))
  assert.ok(raceRevs(51, 2, 0) > raceRevs(51, 0, 0))
  assert.ok(firingRate('bike', 0.9) > firingRate('racer', 0.9))
})
