import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, finish, boosts, formatTime, roadEdge, clamp } from '../src/race.ts'
import { steering, wheelPose } from '../src/gesture.ts'

const hand = (x, y) => Array.from({ length: 21 }, () => ({ x, y }))

test('camera coordinates are mirrored and independent of detection order', () => {
  const left = hand(0.75, 0.3),
    right = hand(0.25, 0.6)
  const pose = wheelPose([right, left], 1.5)
  assert.deepEqual(wheelPose([left, right], 1.5), pose)
  assert.ok(Math.abs(pose.angle - Math.atan(0.4)) < 1e-6)
  assert.ok(steering(pose.angle) > 0.7)
  assert.ok(steering(wheelPose([hand(0.75, 0.6), hand(0.25, 0.3)], 1.5).angle) < -0.7)
})

test('incomplete or overlapping hands cannot start a race', () => {
  for (const hands of [[], [hand(0.2, 0.2)], [hand(0.25, 0.5), hand(0.28, 0.33)]]) {
    assert.equal(wheelPose(hands, 1).angle, null)
  }
})

test('level hands tolerate jitter and steering saturates at both extremes', () => {
  assert.equal(steering(0.06), 0)
  assert.equal(steering(1), 1)
  assert.equal(steering(-1), -1)
})

test('pads trigger once and only within their lane', () => {
  for (const x of [0, 3.8]) {
    const race = new Race()
    race.distance = boosts[0].distance - 0.1
    race.speed = 48
    race.x = x
    for (let i = 0; i < 30; i++) race.step(1 / 120, 0)
    assert.equal(race.padCount, x === 0 ? 1 : 0)
    assert.equal(race.speed > 51, x === 0)
  }
})

test('hits slow the car, cancel boosts and leave time to recover', () => {
  const race = new Race()
  race.speed = 60
  race.turbo = 1
  race.x = race.cars[0].x
  race.distance = race.cars[0].distance - 2
  race.step(1 / 120, 0)
  assert.ok(race.speed < 35 && race.hit > 0)
  assert.equal(race.turbo, 0)
  const speed = race.speed
  race.step(1 / 120, 0)
  assert.ok(race.speed > speed)
  race.x = roadEdge
  race.step(1 / 120, 1)
  assert.ok(race.x < roadEdge - 1)
})

function drive(control) {
  const race = new Race()
  for (let i = 0; !race.finished && i < 120 * 120; i++) race.step(1 / 120, control(race))
  assert.equal(race.distance, finish)
  return race
}

test('a clean run can win and the timer stops at the finish line', () => {
  const idle = drive(() => 0)
  const run = drive((r) => {
    const pad = boosts.find((p) => p.distance > r.distance)
    let target = pad && pad.distance - r.distance < 130 ? pad.x : 0
    const rival = r.cars.find((c) => c.distance - r.distance < 24 && c.distance > r.distance - 4)
    if (rival && Math.abs(target - rival.x) < 2) target = rival.x === 0 ? (r.x >= 0 ? 3.8 : -3.8) : 0
    return clamp((target - r.x) * 0.7)
  })
  assert.equal(run.position, 1)
  assert.ok(run.elapsed < idle.elapsed && run.padCount > idle.padCount)
  const time = run.elapsed
  run.step(0.1, 1)
  assert.equal(run.elapsed, time)
  assert.equal(formatTime(61.739), '01:01.73')
})
