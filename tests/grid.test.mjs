import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, boosts, clamp, forkHint } from '../src/race.ts'
import course from '../art/course.json' with { type: 'json' }
import { deck, forks, roadEdgeAt, startLine, slope, heading, bend, center } from '../src/track.ts'
import { specs, outlines, vehicleIds } from '../src/vehicles.ts'
import { sweep } from '../src/collision.ts'

test('all eight vehicles launch at rest from behind START without overlapping', () => {
  for (const vehicle of vehicleIds) {
    const race = new Race(vehicle)
    const grid = [race, ...race.cars]
    assert.equal(race.position, 8)
    assert.equal(grid.length, 8)
    for (const [i, car] of grid.entries()) {
      const nose = Math.max(...outlines[car.vehicle].map(([, z]) => z))
      assert.equal(car.speed, 0)
      assert.ok(car.distance + nose < startLine)
      for (const other of grid.slice(i + 1)) assert.equal(sweep(car, other, 0), undefined)
    }
    race.step(0.5, 0)
    for (const car of grid) {
      const acceleration = car === race ? specs[vehicle].acceleration : car.acceleration
      assert.ok(Math.abs(car.speed - acceleration * .5) < 1e-6)
    }
    assert.equal(race.hit, 0)
  }
})

test('pads briefly add to each driver’s own top speed', () => {
  const race = new Race()
  race.cars.length = 2
  const [hit, miss] = race.cars
  for (const car of [hit, miss]) Object.assign(car, { distance: boosts[0].distance - 0.1, speed: 49 })
  hit.x = hit.laneX = 0
  race.step(1 / 120, 0)
  assert.equal(hit.turbo, .87)
  assert.equal(miss.turbo, 0)
  assert.equal(race.turbo, 0)
  race.step(.65, 0)
  assert.equal(hit.speed, hit.cruise + 9)
  assert.equal(miss.speed, miss.cruise)
  race.step(1.6, 0)
  assert.equal(hit.padCount, 1)
  assert.equal(miss.padCount, 0)
  assert.equal(hit.turbo, 0)
  assert.equal(hit.speed, hit.cruise)
})

test('a hard impact cancels only the boosts of the cars involved', () => {
  const r = new Race()
  r.cars.length = 3
  const [a, b, c] = r.cars
  for (const car of r.cars) car.turbo = 2
  Object.assign(a, { speed: 73, distance: 39, x: 0 })
  Object.assign(b, { speed: 31, distance: 43, x: 0 })
  Object.assign(c, { speed: 65, distance: 65 })
  r.step(0.03, 0)
  assert.equal(a.turbo, 0)
  assert.equal(b.turbo, 0)
  assert.ok(c.turbo > 1.9)
  assert.equal(r.hit, 0)
})

test('the three sweeping turns reach a quarter turn, with smooth tangents at both joins', () => {
  assert.equal(course.curves.length, 3)
  for (const { start, end } of course.curves) {
    const angles = []
    for (let s = start; s <= end; s++) {
      angles.push(heading(s))
      const d = .01
      assert.ok(Math.abs(slope(s) - (center(s+d) - center(s-d)) / (2*d)) < 1e-6)
      assert.ok(Math.abs(bend(s) - (slope(s+d) - slope(s-d)) / (2*d)) < 1e-6)
    }
    assert.ok(Math.max(...angles) - Math.min(...angles) >= Math.PI / 2)
  }
})

test('both branches of each fork are continuous, separated and rejoin after the correct pad', () => {
  assert.equal(forks.length, 4)
  for (const { start, end, spread, rise, high, dip } of forks) {
    assert.ok(spread >= 26 && rise + dip >= 16)
    const index = boosts.findIndex(p => p.distance > start && p.distance < end)
    assert.ok(index >= 0)
    assert.match(forkHint(start - 90), /左右/)
    assert.equal(forkHint(start), '')
    for (const side of [-1, 1]) {
      const x = side * Math.abs(boosts[index].x)
      const apex = deck((start + end) / 2, x)
      assert.ok(Math.abs(apex.offset - x - side * spread) < 1e-8)
      assert.equal(apex.rise, side === high ? rise : -dip)
      for (const s of [start, end]) {
        const at = deck(s, x)
        assert.ok(Math.abs(at.offset - x) < 1e-8 && Math.abs(at.rise) < 1e-8)
      }
      const r = new Race()
      r.cars.length = 0
      Object.assign(r, { x, distance: start - 50, nextPad: index, speed: 51 })
      while (r.distance < end + 16 && r.elapsed < 8) {
        r.step(1 / 60, clamp((x - r.x) * 0.8))
        assert.ok(r.x * side > 0 && Math.abs(r.x) < roadEdgeAt(r.distance))
      }
      assert.ok(r.distance >= end + 16)
      assert.equal(r.padCount, 1)
      const t = r.elapsed
      while (r.elapsed - t < 1.5) r.step(1 / 60, -side)
      assert.ok(r.x * side < 0)
    }
  }
})

test('steering against the inner guardrail cannot cut across an open fork or stall the car', () => {
  for (const side of [-1, 1]) {
    const race = new Race()
    const { start, end } = forks[0]
    race.cars.length = 0
    Object.assign(race, { distance: start, x: side * 3, speed: 51 })
    while (race.distance < end && race.elapsed < 6) {
      race.step(1 / 30, -side)
      assert.ok(race.x * side > 1.2)
    }
    assert.ok(race.distance >= end)
  }
})
