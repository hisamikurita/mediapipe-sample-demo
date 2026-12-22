import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, boosts, finish, rescuePose, rescueTime } from '../src/race.ts'
import { advance } from '../src/collision.ts'
import { RacingLine } from '../src/racing-line.ts'
import { forks, openEdge, roadEdgeAt } from '../src/track.ts'
import { specs, vehicleIds } from '../src/vehicles.ts'

function solo(distance, vehicle = 'racer') {
  const race = new Race(vehicle)
  race.cars.length = 0
  race.speed = specs[vehicle].speed
  race.distance = distance
  race.nextPad = boosts.findIndex(p => p.distance >= distance)
  return race
}

test('launch acceleration and cruising speeds match the selected vehicle', () => {
  for (const id of vehicleIds) {
    const race = solo(0, id)
    race.speed = 0
    race.step(.4, 0)
    assert.ok(Math.abs(race.speed - .4 * specs[id].acceleration) < 1e-6)
    race.distance = 50 // Straight, outside the speed penalty for an unsteered bend.
    race.speed = specs[id].speed - .01
    race.step(1/120, 0)
    assert.equal(race.speed, specs[id].speed)
  }
  assert.ok(specs.bike.speed > specs.tandem.speed && specs.tandem.speed > specs.racer.speed)
  assert.ok(specs.racer.speed > specs.buggy.speed)
  const rivals = new Race().cars.filter(c => c.vehicle === 'racer')
  assert.equal(new Set(rivals.map(c => c.cruise)).size, rivals.length)
})

test('a side hit conserves momentum and moves the bike further than the buggy', () => {
  function hit(pusher, other) {
    const a = { vehicle: pusher, speed: 40, x: -.88, distance: 0, lateral: 7.5, steer: 0 }
    const b = { ...a, vehicle: other, x: .88, lateral: 0 }
    const momentum = () => specs[pusher].mass * a.lateral + specs[other].mass * b.lateral
    const before = momentum()
    advance([a, b], .01, finish)
    assert.ok(Math.abs(momentum() - before) < 1e-6)
    assert.ok(b.x > .88)
    return b.x
  }
  assert.ok(hit('buggy', 'bike') > hit('bike', 'buggy'))
})

test('steer into the bend to earn a single exit boost without a pad, independent of step rate', () => {
  for (const hz of [30, 60, 120]) {
    const race = solo(143)
    race.x = -1
    while (race.distance < 190) race.step(1/hz, .44)
    assert.equal(race.line.corner, 1)
    assert.equal(race.line.kick, 0)
    while (race.distance < 247) race.step(1/hz, .44)
    assert.equal(race.padCount, 0)
    assert.equal(race.line.corners, 1)
    assert.equal(race.line.source, 'corner')
    assert.equal(race.line.cornerSide, 1)
    assert.ok(race.line.remaining > 0 && race.line.remaining < 1)
    assert.ok(race.turbo > 0 && race.speed > specs.racer.speed + 9)
  }
})

test('a missed turn, countersteer or contact during the bend forfeits the boost', () => {
  for (const turn of [0, -.44, .44]) {
    const race = solo(143)
    while (race.distance < 190) race.step(1/120, turn)
    if (turn > 0) race.slide = .06
    while (race.distance < 226) race.step(1/120, turn)
    assert.equal(race.line.corners, 0)
    assert.equal(race.turbo, 0)
  }
})

test('drafting needs a nearby lead car on the same deck and a move to pass', () => {
  const line = new RacingLine()
  const car = { speed: 45, x: -.7, distance: 410, steer: 0 }
  const lead = { ...car, x: .7, distance: 422 }
  const step = () => line.update(car, [car, lead], 1/120, false)
  for (let i = 0; i < 80; i++) step()
  assert.equal(line.slipstream, 0)
  lead.x = car.x
  for (let i = 0; i < 80; i++) step()
  assert.equal(line.slipstream, 1)
  assert.equal(line.kick, 0)
  car.x -= 2.5
  car.steer = -.6
  step()
  assert.equal(line.source, 'draft')
  assert.equal(line.passes, 1)
  assert.ok(line.kick > 1)
  line.update(car, [car, lead], 1/120, true)
  assert.equal(line.kick, 0)
  assert.equal(line.slipstream, 0)
})

test('each split opens before the divider and tapers after the wide exit', () => {
  for (const { start, end } of forks) {
    const middle = (start + end) / 2
    assert.ok(roadEdgeAt(start - 30) > roadEdgeAt(0))
    assert.ok(roadEdgeAt(middle) >= 2 * roadEdgeAt(0))
    assert.ok(roadEdgeAt(end + 30) > roadEdgeAt(0))
    assert.equal(roadEdgeAt(end + 80), roadEdgeAt(0))
  }
})

test('orbital drops have safe sections between them and rescue lands on the original deck', () => {
  assert.deepEqual([375, 418, 510, 580, 655, 715, 785].map(openEdge),
    [false, true, false, true, false, true, false])
  for (const side of [-1, 1]) {
    const race = solo(418)
    race.x = side * (roadEdgeAt(418) + .1)
    race.step(.02, 0)
    assert.ok(race.fall > 0)
    const pose = rescuePose(rescueTime, race.x, race.distance)
    assert.equal(pose.x, side * roadEdgeAt(race.distance) / 2)
    race.step(rescueTime, 0)
    assert.equal(race.falls, 1)
    assert.ok(race.fall < 0 && Math.abs(pose.x - race.x) < .25)
  }
})
