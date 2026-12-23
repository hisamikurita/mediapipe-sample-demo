import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { songs, chart, length } from '../src/beat/music.ts'
import { handPose } from '../src/hands.ts'
import { Run, Paws, field, selected } from '../src/beat/play.ts'

const pair = (l, r, age = 0) => [
  { x: l, y: -0.9, age },
  { x: r, y: 0.6, age },
]
const quiet = () => {}

test('fast charts use only the two side lanes per hand, including chords and holds', async () => {
  let count = 100
  for (const song of songs) {
    const file = await readFile(new URL('../public/' + song.id + '.mp3', import.meta.url))
    assert.ok(file.length > 100000)
    const notes = chart(song)
    const starts = notes.filter((n) => !n.sustain)
    assert.ok(starts.length > count)
    count = starts.length
    for (const side of [0, 1]) {
      const row = notes.filter((n) => n.side === side)
      assert.deepEqual(new Set(row.map((n) => n.lane)), new Set([1, 2]))
      assert.ok(row.some((n) => n.sustain))
      assert.ok(row.at(-1).double)
      assert.ok(row.at(-1).time < length(song) - 1)
      for (let i = 1; i < row.length; i++) {
        const dt = row[i].time - row[i - 1].time
        const ticks = (dt * song.bpm) / 30
        assert.ok(ticks >= 1 - 1e-6)
        if (row[i - 1].lane !== row[i].lane) assert.ok(ticks >= 2 - 1e-6)
        if (row[i].sustain) {
          assert.equal(row[i - 1].lane, row[i].lane)
          assert.ok(Math.abs(dt - 30 / song.bpm) < 1e-6)
        }
      }
    }
  }
})

test('a held position scores once at the beat, regardless of hand height', () => {
  const run = new Run(songs[0])
  const events = []
  for (const t of [-1, -0.05, 0, 0.037, 0.09]) {
    run.advance(t, pair(1, 2), false, (n, grade) => events.push([n.side, grade, t]))
  }
  assert.deepEqual(events, [[0, 'perfect', 0]])
  const t = run.notes[1].time
  run.advance(t, pair(1, 2), false, quiet)
  run.advance(t + 0.16, pair(1, 2), false, quiet)
  assert.equal(run.notes[1].grade, 'miss')
  assert.equal(run.maxCombo, 1)
  assert.equal(run.combo, 0)
})

test('settling on the target late is GOOD; capture time accounts for detector latency', () => {
  const run = new Run(songs[0])
  run.advance(0, pair(0, 1), false, quiet)
  run.advance(0.11, pair(1, 1), false, quiet)
  assert.equal(run.notes[0].grade, 'good')
  run.advance(run.notes[1].time + 0.12, pair(2, 1, 0.1), false, quiet)
  assert.equal(run.notes[1].grade, 'perfect')
  const lost = pair(0, 0, 0.4)
  run.advance(run.notes[2].time, lost, false, quiet)
  run.advance(run.notes[2].time + 0.25, lost, false, quiet)
  assert.equal(run.notes[2].grade, 'miss')
})

test('a player following the moving demo can get every note including both sides of all chords', () => {
  for (const song of songs) {
    const live = new Run(song),
      auto = new Run(song)
    for (let t = -1; t < length(song); t += 1 / 30) {
      live.advance(t, live.demo(t), false, quiet)
      auto.advance(t, auto.demo(t), true, quiet)
    }
    assert.equal(live.score, 100000)
    assert.equal(live.score, auto.score)
    assert.equal(live.maxCombo, live.notes.length)
  }
})

test('each part of a long note requires the corresponding hand to stay in the lane', () => {
  const run = new Run(songs[0])
  const hold = run.notes.find((n) => n.sustain)
  for (let t = 0; t < hold.time + 0.27; t += 0.02) {
    const controls = run.demo(t)
    if (t >= hold.time - 0.1) controls[hold.side].x = 3 - hold.lane
    run.advance(t, controls, false, quiet)
  }
  assert.equal(hold.grade, 'miss')
  assert.ok(run.hits.perfect > 0)
})

test('mirrored palm, visible cursor and active lane use one transform, with no smoothing or calibration shift', () => {
  const paws = new Paws()
  const hand = (x, y) => Array.from({ length: 21 }, () => ({ x, y }))
  for (const [width, height, aspect] of [
    [1280, 720, 4 / 3],
    [1024, 768, 16 / 9],
    [1800, 1080, 16 / 10],
    [960, 1080, 3 / 4],
  ]) {
    const view = field(width, height, aspect)
    assert.ok(view.left >= 0 && view.top >= 0)
    assert.ok(Math.abs(view.width / view.height - aspect) < 1e-9)
    for (const [l, r, y] of [
      [0.06, 0.94, 0.18],
      [0.38, 0.63, 0.8],
      [0.25, 0.75, 0.5],
      [0.44, 0.97, 0.02],
      [0.09, 0.71, 0.94],
    ]) {
      const { points } = handPose([hand(1 - r, 1 - y), hand(1 - l, y)], aspect)
      paws.sample(points, 210)
      const cursors = paws.at(225)
      for (const [i, original] of [l, r].entries()) {
        const p = cursors[i]
        const x = width / 2 + (i ? 1 : -1) * (p.x + 0.5) * view.unit
        assert.ok(Math.abs(x - (view.left + original * view.width)) < 1e-6)
        assert.ok(Math.abs(p.y - (i ? 1 - y : y)) < 1e-6)
        const column = Math.floor(Math.abs(original - 0.5) * 6)
        assert.equal(selected(p), column === 0 ? -1 : column)
      }
    }
  }
})

test('the camera starts with both palms in the side lanes and ignores the opposite half', () => {
  const paws = new Paws()
  assert.equal(
    paws.sample(
      [
        { x: 0.1, y: 0.5 },
        { x: 0.4, y: 0.8 },
      ],
      0,
    ),
    false,
  )
  assert.deepEqual(paws.at(30).map(selected), [2, -1])
  assert.equal(
    paws.sample(
      [
        { x: 0.25, y: 0.5 },
        { x: 0.78, y: 0.2 },
      ],
      100,
    ),
    true,
  )
  assert.deepEqual(paws.at(120).map(selected), [1, 1])
  paws.sample([{ x: 0.91, y: 0.25 }], 140)
  assert.deepEqual(paws.at(170).map(selected), [-1, 2])
  paws.sample([{ x: 0.25, y: 0.9 }], 220)
  assert.deepEqual(paws.at(260).map(selected), [1, -1])
  assert.deepEqual(paws.at(500).map(selected), [-1, -1])
})

test('palms in the middle third cannot start, select a lane or score on any track', () => {
  const paws = new Paws()
  assert.equal(
    paws.sample(
      [
        { x: 0.34, y: 0.42 },
        { x: 0.66, y: 0.5 },
      ],
      0,
    ),
    false,
  )
  const hands = paws.at(20)
  assert.deepEqual(hands.map(selected), [-1, -1])
  assert.equal(
    paws.sample(
      [
        { x: 1 / 3, y: 0.7 },
        { x: 2 / 3, y: 0.6 },
      ],
      50,
    ),
    true,
  )
  assert.deepEqual(paws.at(60).map(selected), [1, 1])
  for (const song of songs) {
    const run = new Run(song)
    for (let t = 0; t < length(song); t += 1 / 30) {
      run.advance(t, hands, false, quiet)
      assert.ok(run.demo(t).every((p) => p.x >= 1 && p.x <= 2))
    }
    assert.equal(run.score, 0)
    assert.equal(run.hits.miss, run.notes.length)
  }
})

test('the first pair alternates hands in time with the faster audio', () => {
  assert.deepEqual(
    songs.map((s) => s.bpm),
    [136, 156, 180],
  )
  for (const song of songs) {
    const notes = chart(song)
    assert.deepEqual(
      notes.slice(0, 2).map((n) => n.side),
      [0, 1],
    )
    assert.equal(notes[1].time, (song.level === 'EASY' ? 60 : 30) / song.bpm)
  }
})

test('a missing palm immediately disappears and cannot hit from its old position', () => {
  const paws = new Paws(),
    run = new Run(songs[0])
  paws.sample(
    [
      { x: 0.25, y: 0.4 },
      { x: 0.75, y: 0.6 },
    ],
    50,
  )
  paws.sample([], 85)
  run.advance(0, paws.at(86), false, quiet)
  run.advance(0.25, paws.at(336), false, quiet)
  assert.equal(run.notes[0].grade, 'miss')
  assert.equal(run.score, 0)
})
