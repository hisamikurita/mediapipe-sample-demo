// Offline instrumental masters for PAW BEAT. Node 22 with --experimental-strip-types and ffmpeg.
import { execFileSync } from 'node:child_process'
import { beats, songs, length } from '../src/beat/music.ts'

const rate = 44100,
  tau = 2 * Math.PI,
  sin = Math.sin
for (const [index, song] of songs.entries()) {
  const beat = 60 / song.bpm
  const stem = new Float32Array(Math.ceil(length(song) * rate))
  const space = new Float32Array(stem.length)
  let seed = 123
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  function voice(at, seconds, wave, send = 0) {
    const start = Math.round(at * beat * rate),
      n = Math.min(Math.ceil(seconds * rate), stem.length - start)
    for (let j = 0; j < n; j++) {
      const v = wave(j / rate) * Math.min(1, (n - j) / 300)
      stem[start + j] += v
      if (send) space[start + j] += v * send
    }
  }
  const hz = (key) => 440 * 2 ** ((song.key + key - 69) / 12)
  function chord(at, keys, duration, gain) {
    keys.forEach((key) => {
      const f = hz(key) * tau
      voice(
        at,
        duration * beat,
        (t) => {
          const env = Math.min(t * 80, 1) * Math.exp(-t * 3.3)
          return (
            0.099 *
            gain *
            env *
            (sin(t * f + 0.43 * sin(2 * f * t) * Math.exp(-6 * t)) + 0.4 * sin(t * f * 1.006))
          )
        },
        0.23,
      )
    })
  }
  const harmony = [
    [
      [-7, 0, 4, 7, 11],
      [-5, 2, 6, 9, 12],
      [-8, -1, 3, 6, 9],
      [-3, 4, 7, 11, 14],
    ],
    [
      [-3, 4, 7, 11, 14],
      [-10, 2, 5, 9, 12],
      [-5, 2, 5, 9, 12],
      [0, 4, 7, 11, 14],
    ],
    [
      [-3, 0, 4, 7, 11],
      [-7, 0, 4, 7, 11],
      [-5, 2, 6, 9, 12],
      [-8, 3, 6, 9, 11],
    ],
  ][index]
  const hook = [
    [0, 2, 4, 11, 7, 4, 2, 0, 4, 7, 9, 14, 12, 9, 7, 4],
    [4, 0, 7, 9, 12, 9, 7, 11, 9, 7, 5, 0, 2, 4, 7, 2],
    [9, 12, 16, 19, 11, 7, 12, 9, 4, 7, 11, 16, 12, 11, 9, 4],
  ][index]
  function lead(at, key, len, volume) {
    const f = hz(key) * tau
    voice(
      at,
      len * beat,
      (t) => {
        const p = f * t + 0.17 * sin(34 * t) - 0.62 * Math.exp(-52 * t)
        const top = index === 2 ? sin(p * 3) * 0.25 + sin(p * 5) * 0.1 : 0.33 * sin(2 * p) + 0.1 * sin(p * 3.01)
        return (
          volume * 0.134 * Math.min(t * 125, 1) * Math.exp(-t * 4.1) * (sin(p) + 0.47 * sin(p * 1.005) + top)
        )
      },
      0.34,
    )
  }
  for (let bar = 0; bar < beats / 4; bar++) {
    const start = bar * 4
    const [bass, ...keys] = harmony[bar % 4]
    const last = bar === 19
    const breakDown = bar === 8 || bar === 9
    for (let j = 0; j < 4; j++) {
      if (last && j) break
      const b = start + j
      if (!breakDown || j % 2 === 0)
        voice(
          b,
          0.32,
          (t) =>
            0.78 * sin(tau * (53 * t + 2.6 * (1 - Math.exp(-46 * t)))) * Math.exp(-15 * t) +
            0.17 * noise() * Math.exp(-235 * t),
        )
      if (j % 2 === 1) {
        voice(
          b,
          0.27,
          (t) => 0.39 * noise() * Math.exp(-19 * t) + 0.26 * sin(1190 * t) * Math.exp(-28 * t),
          0.09,
        )
        for (const d of [0.014, 0.024]) voice(b + d, 0.11, (t) => noise() * 0.17 * Math.exp(-53 * t))
      }
      for (const off of [0, 0.5]) {
        let prev = 0
        voice(b + off, 0.13, (t) => {
          const n = noise(),
            v = n - prev
          prev = n
          return v * (off ? 0.114 : 0.048) * Math.exp(-(off ? 42 : 85) * t)
        })
      }
      if (bar % 4 === 3 && j === 3) {
        for (let k = 1; k < 4; k++)
          voice(b + k * 0.25, 0.12, (t) => 0.24 * (noise() + sin((800 - 110 * k) * t)) * Math.exp(-25 * t))
      }
    }
    const groove = last ? [0] : index === 1 ? [0, 0.75, 1.5, 2, 2.75, 3.5] : [0, 1, 1.5, 2.5, 3.25]
    for (const [i, d] of groove.entries()) {
      const f = tau * hz(bass - 24 + (i === 2 ? 12 : i === 4 ? 7 : 0))
      voice(
        start + d,
        (last ? 3 : i === 3 ? 0.7 : 0.49) * beat,
        (t) =>
          0.3 *
          Math.min(1, t * 95) *
          Math.exp(-t * 4.5) *
          (sin(f * t) + 0.33 * sin(f * 2 * t) + 0.16 * sin(3 * f * t)),
      )
    }
    for (const d of last ? [0] : index === 0 ? [0, 1.5, 2.75] : [0.5, 1.25, 2.5, 3.5])
      chord(start + d, keys, last ? 3 : d === 0 ? 1.4 : 0.46, breakDown ? 1.14 : 0.86)
    if (last) lead(start, keys[1] + 12, 3, 1.1)
    else if (bar >= 2) {
      const line = bar % 2 === 0 ? [0, 0.75, 1, 1.5, 2.5, 3, 3.5] : [0, 0.5, 1.5, 2, 3]
      line.forEach((d, j) => {
        const pitch = hook[((bar % 4) * 4 + j + (bar >= 12 ? 8 : 0)) % 16]
        if (breakDown && j % 2) return
        lead(
          start + d,
          pitch + (breakDown ? 0 : 12),
          Math.min(0.78, (line[j + 1] ?? 4) - d - 0.04),
          breakDown ? 0.72 : 0.91,
        )
        if (bar >= 16 && j % 2 === 0) lead(start + d, pitch, 0.41, 0.7)
      })
    }
    if ([0, 4, 10, 16, 19].includes(bar)) voice(start, 0.84, (t) => noise() * 0.134 * Math.exp(-4.9 * t), 0.16)
  }
  const stereo = new Float32Array(stem.length * 2)
  const delay = Math.round(0.75 * beat * rate)
  for (let i = 0; i < stem.length; i++) {
    const a = space[i - delay] || 0,
      b = space[i - delay * 2] || 0
    space[i] += a * 0.34
    const g = 0.85 * Math.min(1, (stem.length - i) / rate)
    stereo[i * 2] = g * Math.tanh(stem[i] + a)
    stereo[i * 2 + 1] = g * Math.tanh(stem[i] + b * 0.68)
  }
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-b:a',
      '160k',
      'public/' + song.id + '.mp3',
    ],
    { input: Buffer.from(stereo.buffer) },
  )
}
