import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { songs, chart, length } from '../src/beat/music.ts'
import { Run, Drummer } from '../src/beat/play.ts'

test('three original tracks with playable, progressively denser charts and a final unison', async () => {
  let count = 0
  for (const song of songs) {
    const file = await readFile(new URL('../public/' + song.id + '.mp3', import.meta.url))
    assert.ok(file.length > 100000)
    const notes = chart(song)
    assert.ok(notes.length > count)
    count = notes.length
    for (const side of [0, 1]) {
      const hand = notes.filter((n) => n.side === side)
      for (let i = 1; i < hand.length; i++) assert.ok(hand[i].time - hand[i - 1].time > 0.2)
      assert.ok(hand.at(-1).time < length(song) - 1)
      assert.ok(hand.at(-1).double)
    }
  }
})

test('manual performance scores each note once, and an incorrect side cannot collect a note', () => {
  const run = new Run(songs[0])
  assert.equal(run.strike(1, 0), undefined)
  assert.equal(run.strike(0, -0.25), undefined)
  assert.equal(run.strike(0, 0.01), 'perfect')
  assert.equal(run.strike(0, 0.08), undefined)
  assert.equal(run.strike(1, run.notes[1].time + 0.16), 'good')
  assert.equal(run.combo, 2)
  const missed = []
  run.advance(run.notes[2].time + 0.34, false, (side, grade) => missed.push([side, grade]))
  assert.deepEqual(missed, [[0, 'miss']])
  assert.equal(run.combo, 0)
  assert.equal(run.maxCombo, 2)
  assert.equal(run.hits.perfect, 1)
  assert.equal(run.hits.good, 1)
  assert.equal(run.hits.miss, 1)
})

test('a delayed camera frame still uses the captured beat, not the worker return time', () => {
  const run = new Run(songs[0])
  run.advance(0.25, false, () => assert.fail('premature miss'))
  assert.equal(run.strike(0, 0.19), 'good')
})

test('both sides of unisons can be played for the same score as autoplay', () => {
  for (const song of songs) {
    const run = new Run(song)
    for (const n of run.notes) assert.equal(run.strike(n.side, n.time), 'perfect')
    assert.equal(run.score, 100000)
    const replay = new Run(song)
    const hits = []
    for (let i = 0; i < length(song); i += 0.167)
      replay.advance(i, true, (side, grade) => hits.push([side, grade]))
    assert.equal(replay.score, run.score)
    assert.equal(hits.length, run.maxCombo)
    assert.equal(replay.hits.miss, 0)
  }
})

test('a downstroke fires once, rearms after lifting, and ignores jitter and tracking gaps', () => {
  const drummer = new Drummer()
  const hits = []
  const sample = (ms, ...values) =>
    drummer.sample(
      values.map((y, i) => ({ x: [0.3, 0.72][i], y })),
      ms,
      (i) => hits.push(i),
    )
  sample(0, 0.3, 0.4)
  sample(35, 0.31, 0.39)
  sample(70, 0.3, 0.41)
  assert.deepEqual(hits, [])
  sample(110, 0.44, 0.39)
  sample(160, 0.56, 0.41)
  sample(205, 0.59, 0.4)
  assert.deepEqual(hits, [0])
  sample(255, 0.31, 0.41)
  sample(310, 0.29, 0.41)
  sample(360, 0.5, 0.58)
  assert.deepEqual(hits, [0, 0, 1])
  sample(600, 0.78, 0.86)
  assert.deepEqual(hits, [0, 0, 1])
  assert.equal(drummer.seen(0, 900), false)
})

test('the only visible hand can still play either side', () => {
  const drummer = new Drummer()
  const hits = []
  for (const [side, x] of [0.25, 0.8].entries()) {
    for (const [j, y] of [0.3, 0.48, 0.56].entries())
      drummer.sample([{ x, y }], side * 200 + j * 45, (id) => hits.push(id))
  }
  assert.deepEqual(hits, [0, 1])
})
