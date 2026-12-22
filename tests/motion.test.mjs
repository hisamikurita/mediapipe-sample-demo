import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, Vector3 } from 'three'
import { PassGlance } from '../src/motion.ts'
import { Race } from '../src/race.ts'
import { point } from '../src/three/course.ts'
import { SceneryMotion, stationOf } from '../src/three/portals.ts'
import { voyage } from '../src/track.ts'

function passing(side, station = 200) {
  const race = new Race()
  race.cars.length = 1
  const other = race.cars[0]
  const gaze = new PassGlance()
  const at = (t) => {
    Object.assign(race, { speed: 55, distance: station + 55 * t, elapsed: 5 + t })
    Object.assign(other, { x: side * 3, speed: 45, distance: station + 3 + 45 * t })
    return gaze.sample(race)
  }
  return { race, other, gaze, at }
}

test('look toward the passing side once, hold through a pause and ease back', () => {
  for (const side of [-1, 1]) {
    const { at } = passing(side)
    assert.equal(at(0), 0)
    assert.equal(Math.abs(at(.1)), 0)
    const half = side * at(.2)
    assert.ok(half > 0 && half < 1)
    assert.equal(at(.35), side)
    assert.equal(at(.35), side)
    assert.ok(Math.abs(at(.68)) < .6)
    assert.equal(Math.abs(at(.9)), 0)
  }
})

test('the expression starts only after overtaking, faces the passing side and clears after a rescue', () => {
  for (const side of [-1, 1]) {
    const { race, at, gaze } = passing(side)
    at(.1)
    at(.25)
    assert.equal(gaze.cheer, 0)
    at(.35)
    at(.55)
    assert.equal(gaze.cheer, 1)
    assert.equal(gaze.rival(0, race.elapsed), -side)
    race.fall = .1
    at(.56)
    assert.equal(gaze.cheer, 0)
    assert.equal(gaze.rival(0, race.elapsed), 0)
  }
})

test('no glances across the fork, at a rescue or at a car in the same lane', () => {
  for (const scenario of ['fork', 'rescue', 'same lane']) {
    const { at, race, other } = passing(scenario === 'same lane' ? 0 : 1, scenario === 'fork' ? 1230 : 100)
    if (scenario === 'fork') race.x = -1.2
    if (scenario === 'rescue') other.fall = .2
    for (const t of [0, .1, .35, .5]) assert.equal(at(t), 0)
  }
})

test('tunnel rotation uses the local axis through every banked bend', () => {
  for (const start of [voyage.entry, voyage.shore]) {
    for (let s = start; s <= start + 360; s += 3) {
      for (const offset of [-14, 0, 14]) {
        const { x, z } = point(s, offset, 3.15)
        assert.ok(Math.abs(stationOf(x, z) - s) < .00001)
      }
    }
  }
})

test('incoming objects follow the curve, stay outside the lane and replay deterministically', () => {
  const root = new Group()
  const ice = new Mesh()
  ice.name = 'Ice'
  ice.position.copy(point(2200, 9, 3.15))
  root.add(ice)
  const decor = new SceneryMotion(root)
  const batch = decor.group.children[0]
  const at = t => {
    decor.update(2080, 260, t)
    assert.equal(batch.count, 1)
    return new Vector3().fromArray(batch.instanceMatrix.array, 12)
  }
  const zero = at(0)
  const one = at(1)
  assert.ok(Math.abs(stationOf(one.x, one.z) - 2177) < .001)
  assert.ok(one.distanceTo(point(2177, 0, 3.15)) > 8)
  assert.deepEqual(at(1), one)
  assert.deepEqual(at(0), zero)
  decor.update(0, 260, 0)
  assert.equal(batch.visible, false)
})
