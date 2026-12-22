export const songs = [
  { id: 'sunset', title: 'Sunset Parade', bpm: 104, level: 'EASY', key: 62 },
  { id: 'soda', title: 'Soda Splash', bpm: 120, level: 'NORMAL', key: 65 },
  { id: 'midnight', title: 'Midnight Dash', bpm: 138, level: 'HARD', key: 60 },
] as const
export type Song = (typeof songs)[number]
export type Side = 0 | 1
export const beats = 80
export const length = (song: Song) => (beats * 60) / song.bpm + 1.6

// One character per eighth note. Each pair of hands has an independent
// judgement window, even on a unison. Leave a beat to resolve the final chord.
const patterns = [
  ['L...R...', 'L...R...', 'L.R.L...', 'R.L.R...', 'L...L.R.', 'R...R.L.', 'L.R.L.R.', 'B...B...'],
  ['L.R.L.R.', 'L..RL.R.', 'L.R.B...', 'R.L.B...', 'L..R..B.', 'R..L..B.', 'L.RL.RL.', 'B..RL.B.'],
  ['L.RL.RL.', 'R.LR.LR.', 'B..RL.R.', 'LR.LR.B.', 'L.R.LRLR', 'B..L.RL.', 'R.LR.L.R', 'B.L.R.B.'],
]
const sequence = [0, 1, 2, 3, 0, 2, 1, 7, 4, 5, 6, 7, 2, 3, 4, 5, 6, 6, 7, 0]

export type Note = { time: number; side: Side; double: boolean }
export function chart(song: Song) {
  const bank = patterns[songs.findIndex(({ id }) => id === song.id)]
  const notes: Note[] = []
  sequence.forEach((pattern, bar) => {
    const row = bar === sequence.length - 1 ? 'B.......' : bank[pattern]
    for (const [i, ch] of [...row].entries()) {
      const time = ((bar * 4 + i / 2) * 60) / song.bpm
      if (ch === 'L' || ch === 'B') notes.push({ time, side: 0, double: ch === 'B' })
      if (ch === 'R' || ch === 'B') notes.push({ time, side: 1, double: ch === 'B' })
    }
  })
  return notes
}
