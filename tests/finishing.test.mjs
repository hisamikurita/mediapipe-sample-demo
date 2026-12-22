import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, finish } from '../src/race.ts'
import { VictoryRun } from '../src/victory.ts'
import { onSwell, rideMode, voyage } from '../src/track.ts'
import { lift } from '../src/three/water.ts'
import { rivalGrid } from '../src/vehicles.ts'

test('all seven grid positions have their own livery', () => {
  const race = new Race()
  assert.equal(rivalGrid.length, race.cars.length)
  assert.equal(new Set(race.cars.map(c => c.paint)).size, race.cars.length)
})

test('board and road swap at exactly the edge while the wave subsides', () => {
  assert.deepEqual([voyage.sea-.001, voyage.sea, voyage.shore-.001, voyage.shore].map(rideMode), [0,1,1,0])
  for (const s of [voyage.sea, voyage.shore]) {
    assert.equal(onSwell(s), 0)
    for (const x of [-4, 0, 4]) assert.ok(Math.abs(lift(s,x,18)) < 1e-8)
  }
  for (const x of [-3,3]) {
    assert.notEqual(lift(1300,x,12),lift(1300,x,13))
    for (let s = voyage.sea; s <= voyage.shore; s++) {
      assert.ok(Math.abs(lift(s,x,3)-lift(s+1,x,3))<.15)
    }
  }
})

test('the lap of honour continues across multiple shots without changing the finish', () => {
  const actual = Object.assign(new Race('tandem'), {
    distance:finish, elapsed:63, speed:58, x:-4, steer:-1, padCount:5,
  })
  actual.cars[1].distance = finish + 5
  const snapshot = JSON.stringify(actual)
  assert.equal(actual.position, 2)
  const run = new VictoryRun(actual)
  let cuts = 0
  for (let i = 0; i < 60*120; i++) {
    const before = run.distance
    run.coast(1/60)
    assert.ok(run.distance > before && run.distance < 3150)
    if (run.endOfShot) { run.nextShot(); cuts++ }
  }
  assert.ok(cuts > 2)
  assert.equal(JSON.stringify(actual), snapshot)
  assert.equal(run.vehicle, 'tandem')
  assert.ok(Math.abs(run.x) < .01)
  assert.equal(run.cars.length, 0)
})
