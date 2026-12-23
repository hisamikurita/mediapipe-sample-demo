export const songs = [
  { id: 'sunset', title: 'Sunset Parade', bpm: 136, level: 'EASY', key: 62 },
  { id: 'soda', title: 'Soda Splash', bpm: 156, level: 'NORMAL', key: 65 },
  { id: 'midnight', title: 'Midnight Dash', bpm: 180, level: 'HARD', key: 60 },
] as const
export type Song = (typeof songs)[number]
export type Side = 0 | 1
export const beats = 80
export const length = (song: Song) => (beats * 60) / song.bpm + 1.6

// Leave the centre third clear. Count one lane width out from each
// side of the centre line before the playable lanes begin.
export const playableLanes = [1, 2] as const
type Lane = (typeof playableLanes)[number]

// Left and right eighth-note rows. 1 is the inside lane, 2 the outside.
// A dash continues the previous note. Fast runs trade hands so each
// hand has at least a full beat to move from one lane to the other.
type Bar = readonly [string, string]
const bars: Record<Song['id'], Bar[]> = {
  sunset: [
    ['1...2...', '..1...2.'],
    ['1...2.2.', '..1...2.'],
    ['2...1.2.', '2.1...2.'],
    ['1.2...1.', '..2.1.1.'],
    ['1---..2.', '2...1.2.'],
    ['2...1.2.', '1---..2.'],
    ['2.1...2.', '1...2.1.'],
    ['1..2..1.', '1..2..1.'],
    ['2---..1.', '2---..1.'],
    ['1...2---', '..1.2---'],
    ['2...11..', '.2.1..2.'],
    ['1.2.1.2.', '2.1.2.1.'],
  ],
  soda: [
    ['1..2..1.', '.1..2.1.'],
    ['2.1..2..', '2..1..2.'],
    ['1.2.1---', '.1.2.1.2'],
    ['.2.1.2.1', '2.1.2---'],
    ['1.2.1..2', '2.1..2.1'],
    ['.1.2.1.2', '1.2.1.2.'],
    ['2..1.2.2', '.2.1.2.1'],
    ['2.1.2.1.', '1.2.1.2.'],
    ['2---.1.2', '1.2.1---'],
    ['2.1.1---', '1---.2.1'],
    ['1.2.11.2', '.1.2.1.2'],
    ['2.11.2.2', '2.11.2.1'],
  ],
  midnight: [
    ['1.2.11.2', '.1.2.1.2'],
    ['2.1.22.1', '2.1.22.2'],
    ['1.2.1-.2', '2.11.2.1'],
    ['2.1.2.11', '1.22.1.2'],
    ['1.2.1.2.', '22.1.2.2'],
    ['111.2.1.', '2.1.2.11'],
    ['2.1.22.1', '1.2.11.2'],
    ['1.2.1.22', '2.1.2.11'],
    ['2---.1.2', '1.2.1---'],
    ['2.1.1---', '1---.2.2'],
    ['22.1.2.1', '11.2.1.2'],
    ['1.2.11.1', '2.1.22.2'],
  ],
}
const sequence = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5, 6, 7, 10, 11, 7]
export type Note = { time: number; side: Side; lane: Lane; double: boolean; sustain: boolean }
export function chart(song: Song) {
  const notes: Note[] = []
  const barsForSong = sequence.map((index) => bars[song.id][index])
  barsForSong.push([song.id === 'midnight' ? '2.......' : '1.......', '1.......'])
  barsForSong.forEach((rows, bar) => {
    const lane: Lane[] = [1, 1]
    for (let i = 0; i < 8; i++) {
      const time = ((bar * 8 + i) * 30) / song.bpm
      for (const side of [0, 1] as const) {
        const mark = rows[side][i]
        if (mark === '.') continue
        const sustain = mark === '-'
        if (mark === '1' || mark === '2') lane[side] = mark === '1' ? 1 : 2
        else if (!sustain || i === 0 || rows[side][i - 1] === '.')
          throw new Error('Invalid chart in ' + song.id + ' bar ' + bar)
        notes.push({ time, side, lane: lane[side], double: rows[1 - side][i] !== '.', sustain })
      }
    }
  })
  return notes
}
