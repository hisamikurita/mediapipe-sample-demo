import { orbit, voyage } from './track.ts'

const { entry, sea, shore, exit } = voyage
export const catchAt = sea + 270
export const releaseAt = exit + 390

// Distance is the story clock. Pausing, falling and changing pace don't
// desynchronise a line from the scenery or require replaying a timeline.
const chapters = [
  [0, 'フェス会場'],
  [orbit.start, '地球の軌道上'],
  [entry, '風のトンネル'],
  [sea, '波の上'],
  [shore, '帰り道'],
  [exit, 'フェス会場へ'],
] as const

const lines = [
  [1, 155, 'あっ、フェスのハートが！'],
  [orbit.start + 8, 527, 'わっ、下に地球が見える！'],
  [555, 739, 'あの衛星の先に、ピンクの光！'],
  [entry + 31, 1048, 'しっぽが光った！'],
  [sea + 25, 1410, 'いた！　波に乗ってる！'],
  [1549, 1720, 'つかまえた！　さあ、帰ろう。'],
  [shore + 27, 2260, 'こっちが帰り道だ！'],
  [exit + 40, 2640, 'ステージが見えてきた！'],
  [releaseAt - 58, 2960, 'もうすぐ開演。届けーっ！'],
] as const

export function chapter(s: number) {
  for (let i = chapters.length - 1; i > 0; i--)
    if (s >= chapters[i][0]) return chapters[i][1]
  return chapters[0][1]
}

export function storyLine(s: number) {
  for (const [from, to, line] of lines) {
    if (s < from) break
    if (s < to) return line
  }
  return ''
}

function ramp(s: number, a: number, b: number) {
  const u = Math.min(1, Math.max(0, (s - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

export function heartFlight(s: number) {
  const gust = ramp(s, 0, 115)
  const approach = ramp(s, sea - 120, catchAt - 30)
  const join = ramp(s, catchAt - 88, catchAt)
  const launch = ramp(s, releaseAt, releaseAt + 115)
  const dock = ramp(s, releaseAt + 115, 2956)
  const fade = 1 - ramp(s, 2949, 2962)
  return { gust, approach, join, launch, dock, fade }
}

// Twilight arrives on the way home. The stage starts as the heart docks.
export function festivalCue(s: number) {
  return { dusk: ramp(s, exit - 62, exit + 420), power: ramp(s, 2949, 2962) }
}

export function venueLight(s: number) {
  return ramp(s, 8, 121) * (1 - ramp(s, orbit.start - orbit.blend, orbit.start))
    + ramp(s, exit - 83, exit) * (1 - ramp(s, exit + 50, exit + 330))
}
