import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handPose } from '../src/hands.ts'
import { Cursors } from '../src/craft/input.ts'
import { colorMatch, curveMatch, fileName, hueGap, pick, struck, swept } from '../src/craft/rules.ts'

const point = (x, y = 0.5, pinch = 1) => ({ x, y, tip: { x, y }, pinch })

test('pinch is measured against palm size and mirrored like the palm', () => {
  const hand = (gap, scale) => {
    const points = Array.from({ length: 21 }, () => ({ x: 0.3, y: 0.5 }))
    points[9] = { x: 0.3, y: 0.5 - 0.2 * scale }
    points[8] = { x: 0.3 + gap * scale, y: 0.5 }
    return handPose([points], 1).points[0]
  }
  assert.ok(hand(0.02, 1).pinch < 0.28)
  assert.ok(hand(0.2, 1).pinch > 0.45)
  assert.ok(Math.abs(hand(0.1, 1).pinch - hand(0.1, 0.5).pinch) < 1e-9)
  assert.ok(Math.abs(hand(0, 1).tip.x - 0.7) < 1e-9)
})

test('hands keep their cursor when they cross, and drop out when lost', () => {
  const cursors = new Cursors('tip')
  for (let i = 0; i <= 10; i++) cursors.update([point(0.3 + i * 0.04, 0.4), point(0.7 - i * 0.04, 0.6)].sort((a, b) => a.x - b.x), i * 40)
  const [left, right] = cursors.at(400, 10)
  assert.ok(left.x > right.x)
  assert.deepEqual(cursors.at(800, 0.016), [null, null])
})

test('a pinch needs a clear release, and one visible hand keeps its own slot', () => {
  const cursors = new Cursors('tip')
  const held = (pinch, now) => {
    cursors.update([point(0.8, 0.5, pinch)], now)
    return cursors.at(now, 0.016)[1].held
  }
  assert.equal(held(0.35, 0), false)
  assert.equal(held(0.2, 40), false)
  assert.equal(held(0.5, 80), false)
  assert.equal(held(0.2, 120), false)
  assert.equal(held(0.2, 200), true)
  assert.equal(held(0.35, 240), true)
  assert.equal(held(0.5, 280), false)
  cursors.update([point(0.2)], 320)
  assert.equal(cursors.at(320, 0.016)[0], null)
})

test('curve match is exact for the target, ignores direction and falls with error', () => {
  const p = (x, y) => ({ x, y })
  const target = [p(400, 650), p(560, 260), p(1040, 260), p(1200, 650)]
  const near = [target[0], p(570, 268), target[2], target[3]]
  const line = [target[0], p(666, 650), p(933, 650), target[3]]
  assert.equal(Math.round(curveMatch(target, target)), 100)
  assert.equal(Math.round(curveMatch(target, [...target].reverse())), 100)
  assert.ok(curveMatch(target, near) > 95)
  assert.ok(curveMatch(target, line) < 10)
})

test('hue wraps and both colour axes cost points', () => {
  assert.equal(hueGap({ l: 0.6, h: 350 }, { l: 0.6, h: 10 }), 20)
  assert.equal(hueGap({ l: 0.6, h: 10 }, { l: 0.6, h: 350 }), -20)
  assert.equal(Math.round(colorMatch(pick(0, 0.5), pick(1, 0.5))), 100)
  assert.ok(colorMatch(pick(0.2, 0.5), pick(0.7, 0.5)) < 15)
  assert.ok(colorMatch(pick(0.2, 0), pick(0.2, 1)) < 1)
})

test('a fast swipe cannot tunnel through a card', () => {
  const card = { x: 800, y: 450, w: 200, h: 80 }
  assert.ok(swept({ x: 100, y: 450 }, { x: 1500, y: 460 }, card))
  assert.ok(swept({ x: 800, y: 450 }, { x: 800, y: 450 }, card))
  assert.ok(!swept({ x: 100, y: 450 }, { x: 600, y: 450 }, card))
  assert.ok(!swept({ x: 100, y: 100 }, { x: 1500, y: 100 }, card))
})

test('cards answer only to their hand, and two-hand cards need both together', () => {
  const fresh = () => [-Infinity, -Infinity]
  assert.equal(struck(0, 0, fresh(), 1), true)
  assert.equal(struck(0, 1, fresh(), 1), false)
  assert.equal(struck('any', 1, fresh(), 1), true)
  const touched = fresh()
  assert.equal(struck('both', 0, touched, 1), false)
  assert.equal(struck('both', 0, touched, 1.1), false)
  assert.equal(struck('both', 1, touched, 1.8), false)
  assert.equal(struck('both', 0, touched, 2), true)
})

test('every missed request makes the file name worse', () => {
  assert.equal(fileName(0), 'logo_final.ai')
  assert.equal(fileName(4), 'logo_final_v2_修正_最終_本当に最終.ai')
  assert.equal(fileName(6), 'logo_final_v2_修正_最終_本当に最終(2).ai')
})
