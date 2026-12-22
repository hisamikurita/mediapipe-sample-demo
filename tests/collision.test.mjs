import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, sweep } from '../src/collision.ts'
import { Race, finish, roadEdge } from '../src/race.ts'

const body = (x, distance, speed = 0, lateral = 0, steer = 0) => ({ x, distance, speed, lateral, steer })
const tick = 1 / 120

test('bumper corners, steering yaw and tyre shoulders determine contact', () => {
  const car = body(0, 0)
  assert.equal(sweep(car, body(0, 3.7), 0), undefined)
  assert.ok(sweep(car, body(0, 3.6), 0))
  assert.equal(sweep(car, body(1.9, 3.6), 0), undefined)
  assert.ok(sweep(car, body(2.32, 0), 0))
  assert.equal(sweep(car, body(2.4, 0), 0), undefined)
  const corner = body(2.4, 2)
  assert.ok(sweep({ ...car, steer: 1 }, corner, 0))
  assert.equal(sweep({ ...car, steer: -1 }, corner, 0), undefined)
})

test('track station differences are converted to metres on the local tangent', () => {
  assert.ok(sweep(body(0, 0), body(0, 3.55), 0))
  assert.equal(sweep(body(0, 58), body(0, 61.55), 0), undefined)
})

test('a boost cannot tunnel through a slower car, even if both endpoints are clear', () => {
  const a = body(0, 0, 73)
  const b = body(0, 4.5, 20)
  const time = 0.2
  assert.equal(sweep(a, b, 0), undefined)
  assert.ok(a.speed * time > b.distance + b.speed * time + 4)
  const contact = sweep(a, b, time)
  assert.ok(contact.time > 0.014 && contact.time < 0.018)
  assert.ok(contact.nz > 0.99)
  const result = advance([a, b], time, finish)
  assert.ok(result.impact > 50)
  assert.ok(a.distance < b.distance && a.speed < b.speed)
  assert.ok(Math.abs(a.speed + b.speed - 93) < 1e-6)
  assert.equal(sweep(a, b, 0), undefined)
})

test('separating overlap is corrected without a second impulse', () => {
  const a = body(0, 0, 30)
  const b = body(0, 3, 40)
  const { impact } = advance([a, b], tick, finish)
  assert.equal(impact, 0)
  assert.equal(a.speed, 30)
  assert.equal(b.speed, 40)
  assert.equal(sweep(a, b, 0), undefined)
})

test('a glancing rub pushes both cars sideways and leaves the boost running', () => {
  const race = new Race()
  race.speed = 60
  race.turbo = 1
  race.distance = 52.4 // near the inflection point, with minimal outward drift
  race.lateral = 3
  race.cars.length = 1
  const other = race.cars[0]
  Object.assign(other, body(2.37, race.distance, 59), { laneX: 2.37, cruise: 59 })
  race.step(tick, 0)
  assert.ok(race.hit > 0 && race.hit < 0.25)
  assert.ok(race.speed > 59 && race.turbo > 0)
  assert.ok(other.lateral > race.lateral && other.x > 2.37)
  assert.equal(sweep(race, other, 0), undefined)
})

test('a rear impact pushes the leading player forward and slows the pursuing car', () => {
  const front = body(0, 4, 20)
  const rear = body(0, 0, 45)
  const { impact } = advance([front, rear], 0.04, finish)
  assert.ok(impact > 20)
  assert.ok(front.speed > 20 && rear.speed < 45)
  assert.ok(front.distance > rear.distance)
})

test('rails follow the outermost rotated corner and let the car slide alongside', () => {
  for (const side of [1, -1]) {
    const car = body((roadEdge - 1.25) * side, 0, 45, 6 * side, side)
    const { impact } = advance([car], tick, finish)
    assert.equal(impact, 6)
    assert.ok(car.x * side < roadEdge - 1.35)
    assert.ok(car.lateral * side < 0)
    assert.ok(car.speed > 41 && car.speed < 45)
    assert.equal(advance([car], tick, finish).impact, 0)
  }
})

test('a second impact is resolved even while feedback from the first is visible', () => {
  const player = new Race()
  player.cars.length = 1
  Object.assign(player, body(roadEdge - 1.23, 52.4, 45))
  Object.assign(player.cars[0], body(roadEdge - 3.63, 52.4, 45, 12), { laneX: roadEdge - 3.63, cruise: 45 })
  player.step(tick, 0)
  assert.ok(player.hit > 0 && player.lateral > 0)
  const speed = player.speed
  player.step(tick, 0)
  assert.ok(player.hit > 0 && player.lateral < 0 && player.speed < speed)
})

test('a queue pinned to a rail settles without overlaps or lost time', () => {
  const outside = roadEdge - 1.18
  const cars = [body(outside - 4.72, 0, 40, 7.5), body(outside - 2.36, 0, 40), body(outside, 0, 40)]
  for (let i = 0; i < 120; i++) {
    cars[0].lateral += 0.45
    assert.equal(advance(cars, tick, finish).duration, tick)
    assert.equal(sweep(cars[0], cars[1], 0), undefined)
    assert.equal(sweep(cars[1], cars[2], 0), undefined)
    assert.ok(cars[2].x < roadEdge - 1.15)
  }
})

test('a crash has consistent results across frame rates and stops at the finish', () => {
  function drive(hz) {
    const r = new Race()
    r.cars.length = 1
    r.x = r.cars[0].x
    r.speed = 73
    r.turbo = 1
    for (let i = 0; i < hz; i++) r.step(1 / hz, 0)
    return r
  }
  assert.deepEqual(drive(30), drive(120))
  const leader = body(0, finish - 0.1, 50)
  const chase = body(0, finish - 4.2, 73)
  const { duration, impact } = advance([leader, chase], 0.1, finish)
  assert.equal(leader.distance, finish)
  assert.ok(Math.abs(duration - 0.002) < 1e-9)
  assert.equal(impact, 0)
})

test('bike clears narrower gaps while a tandem needs extra stopping room', () => {
  const bike = new Race('bike')
  const tandem = new Race('tandem')
  const buggy = new Race('buggy')
  const car = new Race()
  assert.equal(sweep(bike, body(1.7, 0), 0), undefined)
  assert.ok(sweep(bike, body(1.61, 0), 0))
  assert.equal(sweep(bike, body(0, 3.3), 0), undefined)
  assert.ok(sweep(tandem, body(0, 3.3), 0))
  assert.equal(sweep(car, body(2.42, 0), 0), undefined)
  assert.ok(sweep(buggy, body(2.42, 0), 0))
  bike.x = tandem.x = roadEdge - 0.7
  bike.lateral = tandem.lateral = 4
  for (const rider of [bike, tandem]) {
    assert.equal(advance([rider], tick, finish).impact, 0)
    assert.equal(advance([rider], 0.12, finish).impact, 4)
    assert.ok(rider.x <= roadEdge - 0.46)
  }
})

test('mixed traffic cannot pass through a boosting two-wheeler', () => {
  const bike = new Race('bike')
  bike.speed = 73
  const buggy = new Race('buggy')
  buggy.distance = 5
  buggy.speed = 20
  assert.ok(sweep(bike, buggy, 0.2).time > 0)
  assert.ok(advance([bike, buggy], 0.2, finish).impact > 50)
  assert.ok(bike.distance < buggy.distance)
  assert.equal(sweep(bike, buggy, 0), undefined)
})

test('a side hit transfers lateral momentum without a second kick on separation', () => {
  const a = body(-1.19, 0, 42, 7.5)
  const b = body(1.19, 0, 42)
  advance([a, b], .01, finish)
  assert.ok(Math.abs(a.lateral + b.lateral - 7.5) < .001)
  assert.ok(b.lateral > 6)
  const after = b.lateral
  advance([a, b], tick, finish)
  assert.equal(b.lateral, after)
  assert.equal(sweep(a, b, 0), undefined)
})

test('a harder side impact pushes a CPU further in either direction before it recovers', () => {
  function displacement(side, speed) {
    const race = new Race()
    race.cars.length = 1
    Object.assign(race, body(-1.2 * side, 52.4, 48, side * speed))
    const cpu = race.cars[0]
    Object.assign(cpu, body(1.2 * side, 52.4, 48), { laneX: 1.2 * side, cruise: 48 })
    race.step(.30, 0)
    return cpu.x * side - 1.2
  }
  for (const side of [-1, 1]) {
    const hard = displacement(side, 7.5), soft = displacement(side, 3)
    assert.ok(hard > 1 && soft > 0 && hard > 3 * soft, JSON.stringify({ hard, soft }))
  }
})
