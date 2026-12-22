import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Race, boosts } from '../src/race.ts'
import { features, featureX, impactDuration, rebound, shardCount, shardPose, shatterDuration, stageHint, undertow, warpSpeed } from '../src/stage.ts'
import { orbit, orbitLight, inOrbit, voyage, forkAt, openEdge, onWater, center, height, bank } from '../src/track.ts'
import { courseCue } from '../src/signals.ts'
import { chapter, festivalCue, storyLine, catchAt, heartFlight, releaseAt, venueLight } from '../src/story.ts'
import { Garage } from '../src/garage.ts'
import { FrameBudget } from '../src/budget.ts'
import { trackAttributes, axleHeight } from '../src/three/track-mesh.ts'

test('the relay tracks the course and can be replayed without stale cues', () => {
  const { entry, sea, shore, exit } = voyage
  assert.equal(new Set([0, orbit.start, entry, sea, shore, exit].map(chapter)).size, 6)
  assert.equal(storyLine(0), '')
  assert.match(storyLine(70), /ハート/)
  assert.equal(heartFlight(catchAt).join, 1)
  assert.equal(heartFlight(releaseAt).launch, 0)
  assert.equal(heartFlight(3000).fade, 0)
  assert.equal(heartFlight(0).join, 0)
  assert.deepEqual(festivalCue(0), { dusk: 0, power: 0 })
  assert.deepEqual(festivalCue(2948), { dusk: 1, power: 0 })
  for (let s = 2949; s <= 2962; s++) assert.equal(festivalCue(s).power + heartFlight(s).fade, 1)
  assert.equal(festivalCue(3000).power, 1)
  assert.ok(venueLight(250) > venueLight(0) && venueLight(exit) > venueLight(2850))
})

test('pictograms lead into the turn and boost lanes, and point away from hazards', () => {
  const race = new Race()
  function cue(distance) {
    race.distance = distance
    return courseCue(race)
  }
  for (const [s, side] of [[135, 1], [625, -1], [2775, -1]]) {
    assert.equal(cue(s)?.icon, 'curve')
    assert.equal(cue(s).side, side)
  }
  for (const { distance, x } of boosts) {
    const fork = forkAt(distance)
    if (!fork) continue
    const signal = cue(fork.start - 30)
    assert.equal(signal?.icon, 'fork')
    assert.equal(signal.side, 0)
  }
  for (const f of features) {
    const signal = cue(f.s - 36)
    assert.equal(signal?.icon, f.kind)
    assert.equal(signal.side, Math.sign(f.x) * (f.kind === 'ring' ? 1 : -1))
  }
})

test('the orbital deck takes over on the fork, with two pads and continuous light at both ends', () => {
  const { start, blend } = orbit
  const end = voyage.entry
  assert.ok(forkAt(start))
  assert.ok(!inOrbit(start - .01) && inOrbit(start) && inOrbit(end - .01) && !inOrbit(end))
  assert.deepEqual(boosts.filter(p => inOrbit(p.distance)).map(p => p.distance), [401, 704])
  assert.match(storyLine(start + 50), /地球/)
  assert.equal(orbitLight(start - blend), 0)
  assert.equal(orbitLight(start + blend), 1)
  assert.equal(orbitLight(end + 64), 0)
  for (let s = start - blend; s <= end + 64; s++) {
    const light = orbitLight(s)
    assert.ok(light >= 0 && light <= 1 && Math.abs(light - orbitLight(s - 1)) < .012)
    if (inOrbit(s)) assert.ok(light >= .5 && !onWater(s))
  }
})

test('all obstacles are off the split and both gates are in open tunnels', () => {
  for (const feature of features) {
    assert.equal(!!forkAt(feature.s), false)
    assert.equal(onWater(feature.s), feature.kind === 'ball')
    assert.equal(openEdge(feature.s), feature.kind !== 'ball')
    assert.ok(stageHint(feature.s - 54))
  }
})

test('a gate accelerates only the vehicles inside it and expires without a second trigger', () => {
  for (const gate of features.filter(f => f.kind === 'ring')) {
    const r = new Race()
    r.cars.length = 0
    Object.assign(r, { distance: gate.s - .2, x: gate.x, speed: 50 })
    r.step(.72, 0)
    assert.ok(r.warp > 0)
    assert.equal(r.speed, warpSpeed)
    assert.equal(r.padCount, 0)
    r.step(1.1, 0)
    assert.equal(r.warp, 0)
    assert.ok(r.speed < warpSpeed)
    const miss = new Race()
    const cpu = miss.cars[0]
    Object.assign(miss, { distance: gate.s - .2, x: -gate.x, speed: 50 })
    Object.assign(cpu, { distance: gate.s - .2, x: gate.x, speed: 50 })
    miss.step(.02, 0)
    assert.ok(cpu.warp > 0 && miss.warp === 0)
  }
})

test('ball and ice hits consume one boost and slow the rider once, including at warp speed', () => {
  for (const f of features.filter(f => f.kind !== 'ring')) {
    for (const vehicle of ['racer', 'buggy', 'tandem', 'bike']) {
      const r = new Race(vehicle)
      r.cars.length = 0
      Object.assign(r, { x: featureX(f, 0), distance: f.s - 5, speed: warpSpeed, turbo: 1, warp: 1 })
      r.nextPad = boosts.findIndex(p => p.distance > r.distance)
      r.step(.07, 0)
      assert.ok(r.hit && !r.turbo && !r.warp && r.speed < 75)
      const speed = r.speed
      r.step(.03, 0)
      assert.ok(r.speed >= speed - .65)
    }
    const r = new Race()
    Object.assign(r, { x: -Math.sign(f.x)*3, distance: f.s - 4, speed: 51 })
    const cpu = r.cars[0]
    Object.assign(cpu, { x: featureX(f, 0), distance: f.s - 4, speed: 51, turbo: 1 })
    cpu.nextPad = r.nextPad = boosts.findIndex(p => p.distance > r.distance)
    r.step(.14, 0)
    assert.equal(r.hit, 0)
    assert.equal(r.obstacleHit, undefined)
    assert.ok(cpu.speed < 45 && cpu.turbo === 0)
  }
})

test('contact feedback keeps the real impact side and loss, then clears on the race clock', () => {
  for (const f of features.filter(f => f.kind !== 'ring')) {
    for (const side of [-1, 1]) {
      const r = new Race()
      r.cars.length = 0
      Object.assign(r, { x: featureX(f, 0) - side * .65, distance: f.s - 4, speed: 51 })
      r.nextPad = boosts.findIndex(p => p.distance > r.distance)
      r.step(.09, 0)
      const hit = r.obstacleHit
      assert.equal(hit.feature, f)
      assert.equal(hit.side, side)
      assert.equal(hit.x, featureX(f, hit.time))
      assert.equal(hit.speed + hit.loss, 51)
      assert.ok(Math.abs(hit.loss / 51 - (f.kind === 'ice' ? .36 : .27)) < 1e-6)
      if (f.kind === 'ball') {
        const path = rebound(hit, .32)
        assert.ok(path.rise > 2 && path.s > f.s && Math.sign(path.x - hit.x) === side)
      } else {
        const shards = Array.from({ length: shardCount }, (_, i) => shardPose(hit, .15, i))
        assert.ok(shards.some(chip => chip.x < hit.x) && shards.some(chip => chip.x > hit.x))
        assert.ok(shards.every(chip => chip.height > 0 && chip.size > 0))
        assert.equal(shardPose(hit, shatterDuration, 2).size, 0)
      }
      r.step(.42, 0)
      assert.equal(r.obstacleHit, hit)
      r.step(impactDuration - .42, 0)
      assert.equal(r.obstacleHit, undefined)
    }
  }
})

test('wave current and softer steering blend out on dry land', () => {
  const { sea, shore } = voyage
  assert.ok(undertow(sea, 0, 10) === 0)
  assert.equal(undertow(shore, 0, 10), 0)
  const forces = Array.from({ length: 800 }, (_, i) => undertow(sea + i, 0, i/51))
  assert.ok(Math.min(...forces) < -1 && Math.max(...forces) > 1)
  assert.ok(forces.every(x => Math.abs(x) < 3))
  function steer(distance) {
    const r = new Race()
    r.cars.length = 0
    Object.assign(r, { distance, speed: 51 })
    r.step(.1, 1)
    return r.steer
  }
  assert.ok(steer(1490) < steer(600))
})

test('rapid selection settles on the last vehicle, repeat greets and reduced motion skips', () => {
  const g = new Garage()
  const pose = g.sample('racer', 0, 0, 0, true)
  assert.ok(Number.isFinite(pose.yaw + pose.nod + pose.steer))
  assert.equal(g.sample('bike', 1, 0, 1, true).leaving, 'racer')
  assert.equal(g.sample('buggy', 1.2, 0, 2, true).current, 'bike')
  assert.equal(g.sample('tandem', 1.85, 0, 3, true).leaving, 'bike')
  assert.ok(g.sample('tandem', 2.65, 0, 3, true).joy > .9)
  assert.equal(g.sample('tandem', 3.6, 0, 3, true).leaving, undefined)
  g.sample('tandem', 4, 0, 4, true)
  assert.ok(g.sample('tandem', 4.3, 0, 4, true).salute)
  const still = g.sample('bike', 4.35, 0, 5, false)
  assert.ok(still.current === 'bike' && !still.leaving && still.t === 1 && !still.joy)
})

test('quality backs off under sustained load and restores gradually', () => {
  const budget = new FrameBudget()
  const frames = (n, ms) => { for (let i = 0; i < n; i++) budget.sample(ms / 1000) }
  frames(1, 880)
  frames(1, 75)
  assert.equal(budget.level, 0)
  frames(110, 30)
  assert.equal(budget.level, 2)
  frames(100, 16)
  assert.equal(budget.level, 2)
  frames(800, 16)
  assert.equal(budget.level, 0)
})

test('worker and fallback coordinates use the same Blender road origin', () => {
  const s = 955
  const points = new Float32Array([center(s), height(s), -s])
  const { lane, camber } = trackAttributes({ points, ribbon: true })
  const coast = trackAttributes({ points, ribbon: false })
  assert.ok(Math.abs(lane[1] - height(s) - axleHeight) < .001)
  assert.ok(Math.abs(camber[0] - bank(s)) < .001)
  assert.ok(Math.abs(coast.lane[0] - s) < .001 && Math.abs(coast.lane[2]) < .001)
})
