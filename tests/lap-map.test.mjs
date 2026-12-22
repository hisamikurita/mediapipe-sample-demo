import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { mapPoint, separateLabels } from '../src/lap-map.ts'
import { Race, finish } from '../src/race.ts'
import { forks } from '../src/track.ts'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

test('one lap closes at the flag and every fork separates and rejoins', () => {
  assert.ok(distance(mapPoint(-10, 1), mapPoint(finish + 10, -1)) < 1e-6)
  for (const { start, end } of forks) {
    const gap = s => distance(mapPoint(s, 1), mapPoint(s, -1))
    assert.ok(gap(start) < 1e-6 && gap(end) < 1e-6)
    assert.ok(gap((start + end) / 2) > 15)
  }
})

test('a pack at the flag leaves eight legible symbols attached to the same position', () => {
  const p = mapPoint(0, 0)
  const pins = Array.from({ length: 8 }, (_, id) => ({
    id, ...p,
    left: p.x + (id ? Math.cos(2.4 * id) * 2 : 0),
    top: p.y + (id ? Math.sin(2.4 * id) * 2 : 0),
  }))
  separateLabels(pins)
  assert.equal(pins[0].left, p.x)
  assert.equal(pins[0].top, p.y)
  for (const a of pins) {
    assert.equal(distance(a, p), 0)
    for (const b of pins.slice(0, a.id)) {
      assert.ok(Math.hypot(a.left - b.left, a.top - b.top) > 19)
    }
  }
})

test('the crown follows the lead until the first finish and stays with the winner', () => {
  const race = new Race()
  assert.equal(race.leader, 7)
  race.distance = 20
  assert.equal(race.leader, 0)
  Object.assign(race.cars[0], { distance: finish - .2, speed: 51 })
  race.step(1/60, 0)
  assert.equal(race.leader, 1)
  race.cars[1].distance = finish + 20
  assert.equal(race.leader, 1)
})

test('each driver has a distinct WebP portrait for the leader display', async () => {
  const portraits = new Set()
  const count = new Race().cars.length + 1
  for (let i = 0; i < count; i++) {
    const image = await readFile(new URL('../public/driver-' + i + '.webp', import.meta.url))
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    portraits.add(image.toString('base64'))
  }
  assert.equal(portraits.size, count)
})

test('a faster runner-up cannot take the crown by travelling further in the same tick', () => {
  const race = new Race()
  const [fast, first] = race.cars
  Object.assign(fast, { distance: finish - .18, speed: 60, x: -3 })
  Object.assign(first, { distance: finish - .04, speed: 25, x: 3 })
  race.step(1/120, 0)
  assert.ok(fast.distance > first.distance && first.distance > finish)
  assert.equal(race.leader, first.paint)
})
