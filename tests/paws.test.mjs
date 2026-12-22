import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PawTracker, steering, wheelPose } from '../src/gesture.ts'

// Express the centre in mirrored preview coordinates. Finger tips don't
// contribute to the palm centre, even when they curl all the way back.
function hand(x, y = .5, curled = false) {
  const data = Array.from({length: 21}, () => ({ x: 1 - x, y }))
  data[0].y += .08
  for (const i of [5, 9, 13, 17]) {
    data[i].y -= .02
    data[i + 1].y -= .06
    data[i + 2].y += curled ? -.03 : -.10
    data[i + 3].y += curled ? .03 : -.14
  }
  return data
}

test('a detected hand grips its mirrored side even far from the guide', () => {
  for (const bike of [false, true]) {
    for (const x of [.08, .39, .61, .92]) {
      const paws = new PawTracker(bike)
      paws.update(wheelPose([hand(x, .18)], 4 / 3), 0)
      assert.deepEqual(paws.sample(0), x < .5 ? [1, 0] : [0, 1])
    }
  }
})

test('both hands stay on through full left and right turns and changes of span', () => {
  for (const aspect of [1, 4 / 3, 16 / 9]) {
    for (const bike of [false, true]) {
      const paws = new PawTracker(bike)
      let time = 0
      for (const [x, y, turn] of [[.06, .5, 0], [.34, .91, -1], [.34, .09, 1], [.42, .5, 0]]) {
        const pose = wheelPose([hand(1 - x, 1 - y, true), hand(x, y)], aspect)
        assert.equal(steering(pose.angle), turn)
        paws.update(pose, time)
        assert.deepEqual(paws.sample(time), [1, 1])
        time += 100
      }
    }
  }
})

test('only a palm at the very edge opens, with separate thresholds for regripping', () => {
  for (const bike of [false, true]) {
    for (const [x, y] of [[.02, .5], [.25, .03], [.25, .98]]) {
      const paws = new PawTracker(bike)
      const tick = (left, time) => {
        paws.update(wheelPose([left, hand(.75)], 4 / 3), time)
        const [a, b] = paws.sample(time)
        assert.equal(b, 1)
        return a
      }
      assert.equal(tick(hand(.06), 0), 1)
      const releasing = tick(hand(x, y), 40)
      assert.ok(releasing > 0 && releasing < 1)
      assert.ok(tick(hand(.065), 160) < .1)
      assert.ok(tick(hand(.1), 280) > .85)
    }
  }
})

test('an open right palm follows its position at the edge without releasing the left', () => {
  const paws = new PawTracker()
  paws.update(wheelPose([hand(.97), hand(.22)], 1), 0)
  assert.deepEqual(paws.sample(0), [1, 0])
  const initial = paws.positions[1]
  paws.update(wheelPose([hand(.22), hand(.98, .38)], 1), 100)
  assert.ok(paws.positions[1].x > initial.x && paws.positions[1].y > initial.y)
  assert.deepEqual(paws.sample(100), [1, 0])
})

test('occlusion grace is independent on each side, and old positions expire', () => {
  const paws = new PawTracker()
  paws.update(wheelPose([hand(.25), hand(.75)], 1), 1000)
  assert.deepEqual(paws.sample(1000), [1, 1])
  paws.update(wheelPose([], 1), 1080)
  assert.deepEqual(paws.sample(1080), [1, 1])
  const partial = wheelPose([hand(.25).slice(0, 19), hand(.75)], 1)
  assert.equal(partial.angle, null)
  paws.update(partial, 1190)
  const [left, right] = paws.sample(1190)
  assert.ok(left > 0 && left < .5)
  assert.equal(right, 1)
  paws.update(partial, 1410)
  assert.ok(paws.sample(1410)[0] < .01)
  assert.equal(paws.positions[0], null)
  assert.ok(paws.sample(1840)[1] < .01)
  assert.equal(paws.positions[1], null)
})
