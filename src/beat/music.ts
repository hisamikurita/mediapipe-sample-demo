export const songs = [
  { id: 'sunset', title: 'Sunset Parade', bpm: 104, level: 'EASY', key: 62 },
  { id: 'soda', title: 'Soda Splash', bpm: 120, level: 'NORMAL', key: 65 },
  { id: 'midnight', title: 'Midnight Dash', bpm: 138, level: 'HARD', key: 60 },
] as const
export type Song = (typeof songs)[number]
export type Side = 0 | 1
export const beats = 80
export const length = (song: Song) => (beats * 60) / song.bpm + 1.6

// Pairs of eighth-note rows, left then right. Read from the centre of the
// highway outwards: 0 inner, 1 middle, 2 outer. Each '-' extends a held note
// by one tick. Each pattern lasts one bar, including the breakdown.
type Bar = readonly [string, string]
const bars: Record<Song['id'], Bar[]> = {
  sunset: [
    ['1...0...', '..1...0.'],
    ['1...2.2.', '..1...2.'],
    ['2...1.0.', '2.1...0.'],
    ['0.1...2.', '..1.2.2.'],
    ['1---..0.', '2...1.0.'],
    ['0...1.2.', '0---..2.'],
    ['2.1...0.', '1...0.1.'],
    ['1..0..1.', '1..2..1.'],
    ['0---1...', '0---..1.'],
    ['1...2---', '..1.2---'],
    ['2...10..', '.2.1..0.'],
    ['0.1.2.1.', '0.1.2.1.'],
  ],
  soda: [
    ['1..0..1.', '.1..0.1.'],
    ['2.1..0..', '2..1..0.'],
    ['0.1.2---', '.0.1.2.1'],
    ['.2.1.0.1', '1.0.1---'],
    ['1.2.1..0', '1.0..1.2'],
    ['.0.1.2.1', '2.1.0.1.'],
    ['0..1.2.1', '.2.1.0.1'],
    ['1.0.1.2.', '1.2.1.0.'],
    ['2---1..0', '0.1.2---'],
    ['0.1.1---', '2---1..0'],
    ['1.0.12.1', '.1.0.1.2'],
    ['0.12.1.0', '1.01.2.1'],
  ],
  midnight: [
    ['1.0.12.1', '.1.0.1.2'],
    ['0.1.22.1', '1.0.11.2'],
    ['1.0.1-2.', '2.11.0.1'],
    ['2.1.0.11', '1.22.1.0'],
    ['1.0.1.2.', '.1.2.1.0'],
    ['210.1.2.', '0.1.2.10'],
    ['2.1.01.2', '1.2.10.1'],
    ['1.0.1.22', '2.1.0.11'],
    ['2---1.01', '1.0.1---'],
    ['1.2.1---', '1---2.11'],
    ['12.1.0.1', '10.1.2.1'],
    ['2.1.00.1', '2.1.00.1'],
  ],
}
const sequence = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5, 6, 7, 10, 11, 7]
export type Note = { time: number; side: Side; lane: number; double: boolean; sustain: boolean }
export function chart(song: Song) {
  const notes: Note[] = []
  const barsForSong = sequence.map((index) => bars[song.id][index])
  barsForSong.push(['1.......', '1.......'])
  barsForSong.forEach((rows, bar) => {
    const lane = [1, 1]
    for (let i = 0; i < 8; i++) {
      const time = ((bar * 8 + i) * 30) / song.bpm
      for (const side of [0, 1] as const) {
        const mark = rows[side][i]
        if (mark === '.') continue
        const sustain = mark === '-'
        if (!sustain) lane[side] = Number(mark)
        notes.push({ time, side, lane: lane[side], double: rows[1 - side][i] !== '.', sustain })
      }
    }
  })
  return notes
}
