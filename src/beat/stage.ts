// Keep the hand-drawn title and the lightweight stage for initial loading,
// software graphics and context loss. The note highway is a separate layer.
import type { Side } from './music.ts'

const ink = '#19143f',
  blue = '#2160ee',
  white = '#fff9e5',
  yellow = '#ffdd46'
export const handColors = ['#43ebff', '#ff5597']
const palettes = [
  ['#261770', '#8b42c9', '#ff7396', '#ffac72', '#ffdb73', '#ff9197', '#763382', '#44236f'],
  ['#112376', '#1b8acf', '#5fe3e3', '#c1fff1', '#fff7a2', '#68cdd1', '#376eb1', '#20377d'],
  ['#111141', '#331777', '#a536c3', '#e95ba5', '#d2f6ff', '#925fff', '#602994', '#35175d'],
]
// Seven-row arcade lettering, with inline cuts on P, B and A.
const glyphs: Record<string, string[]> = {
  P: ['111110', '111111', '110011', '111111', '111110', '110000', '110000'],
  A: ['011110', '111111', '110011', '110011', '111111', '110011', '110011'],
  W: ['1100011', '1100011', '1100011', '1101011', '1111111', '1111111', '0110110'],
  B: ['111110', '110011', '110011', '111110', '110011', '110011', '111110'],
  E: ['11111', '11111', '11000', '11110', '11000', '11111', '11111'],
  T: ['111111', '111111', '001100', '001100', '001100', '001100', '001100'],
}
function pixels(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  function box(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let j = -h; j <= h; j++) {
      const span = Math.floor(w * Math.sqrt(1 - (j / (h + 0.3)) ** 2))
      box(x - span, y + j, 2 * span + 1, 1, color)
    }
  }
  function line(x: number, y: number, u: number, v: number, n: number, color: string) {
    const steps = Math.max(Math.abs(x - u), Math.abs(y - v), 1)
    for (let i = 0; i <= steps; i++)
      box(x + ((u - x) * i) / steps - (n >> 1), y + ((v - y) * i) / steps - (n >> 1), n, n, color)
  }
  function star(x: number, y: number, s: number, color: string) {
    line(x - s, y, x + s, y, 1, color)
    line(x, y - s, x, y + s, 1, color)
    if (s > 2) box(x - 1, y - 1, 3, 3, color)
  }
  return { c, box, oval, line, star }
}

function skyline(canvas: HTMLCanvasElement, song: number, menu: boolean, speakerOffset: number) {
  const { box, line, oval, star, c } = pixels(canvas)
  let seed = 884
  const rand = (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * range)
  }
  const w = canvas.width,
    mid = Math.floor(w / 2)
  const p = palettes[song]
  const sky = c.createLinearGradient(0, 0, 0, 158)
  for (let i = 0; i < 4; i++) sky.addColorStop(i / 3, p[i])
  c.fillStyle = sky
  c.fillRect(0, 0, w, 216)
  for (let i = 0; i < w * 0.38; i++) {
    const x = rand(w),
      y = rand(91)
    if (i % 11 === 0) star(x, y, rand(2) + 1, white)
    else box(x, y, 1, 1, i % 3 ? '#ffffff80' : yellow)
  }
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 12; i++) {
      const x = mid + side * (58 + rand(w / 2)),
        y = 52 + rand(71)
      const color = i % 2 ? '#ffd8c262' : '#ffd1f14a'
      for (let j = 0; j < 4; j++) box(x + j * 7, y - j * 2, 44 + rand(30) - j * 10, 2, color)
    }
  }
  for (let y = -73; y <= 68; y++) {
    if (y > 0 && y % 9 < y / 13) continue
    const d = Math.floor(Math.sqrt(73 ** 2 - y * y))
    box(mid - d, 143 + y, d * 2, 1, y < -40 ? white : y < -21 ? p[4] : p[3])
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -20; x < w; ) {
      const width = 10 + rand(18) + layer * 3
      const edge = Math.min(1, Math.abs(x - mid) / 171)
      const top = 138 + layer * 17 - rand(24) - Math.floor(edge * (rand(47) + 12))
      const color = p[6 + layer] ?? '#221851'
      const facing = layer === 0 ? p[5] : layer === 1 ? p[6] : '#371e69'
      box(x + 3, top - 4, width - 7, 5, color)
      if (rand(3) === 0) {
        box(x + 6, top - 14, 1, 12, color)
        box(x + 6, top - 15, 1, 2, '#ff688a')
      }
      box(x, top, width, 216 - top, color)
      box(x, top, 4, 216 - top, facing)
      box(x, top, width, 1, p[5])
      for (let y = top + 4; y < 200; y += 5)
        for (let i = 6; i < width - 2; i += 5) {
          const on = rand(5)
          box(x + i, y, 3, 2, on === 0 ? '#ffd483' : on === 1 ? p[5] : facing)
        }
      if (layer === 2 && x > 8 && rand(2)) {
        const neon = rand(2) ? handColors[0] : handColors[1]
        box(x + 2, top + 5, 6, 29, neon)
        box(x + 3, top + 6, 4, 27, ink)
        for (let i = 0; i < 4; i++) box(x + 4, top + 8 + i * 6, 2, 4, neon)
      }
      x += width + rand(3)
    }
  }
  // Roof rail, amplifiers and the illuminated edges of the stage.
  box(0, 175, w, 41, ink)
  box(0, 175, w, 2, p[5])
  for (let x = 0; x < w; x += 17) {
    box(x, 165, 2, 10, ink)
    line(x, 165, x + 16, 175, 1, ink)
  }
  box(0, 165, w, 2, ink)
  for (const side of [-1, 1]) {
    const x = mid + side * speakerOffset
    box(x - 20, 123, 41, 82, ink)
    box(x - 18, 125, 37, 78, '#7a589c')
    box(x - 17, 126, 35, 78, '#352765')
    box(x - 14, 129, 29, 3, ink)
    for (let j = 0; j < 8; j++) box(x - 12 + j * 3, 130, 2, 1, j < 6 ? handColors[0] : yellow)
    for (const y of [151, 184]) {
      oval(x, y, 16, 16, ink)
      oval(x, y, 14, 14, '#7653ae')
      oval(x, y, 13, 13, '#2a205a')
      oval(x, y, 10, 10, '#100e32')
      oval(x, y - 1, 7, 7, '#4a347b')
      oval(x - 2, y - 3, 3, 2, '#9563ba')
    }
    if (!menu) continue
    for (let i = 0; i < 3; i++) {
      const y = 72 + 11 * i
      line(x + side * 26, y, x + side * 18, y + 7, 4, ink)
      line(x + side * 18, y + 7, x + side * 26, y + 13, 4, ink)
      line(x + side * 26, y, x + side * 18, y + 7, 2, handColors[side < 0 ? 0 : 1])
      line(x + side * 18, y + 7, x + side * 26, y + 13, 2, handColors[side < 0 ? 0 : 1])
    }
  }
}

function logo(canvas: HTMLCanvasElement) {
  const { box, c, star } = pixels(canvas)
  c.save()
  c.translate(Math.floor(canvas.width / 2) - 96, 17)
  for (const [padding, dy, col] of [
    [3, 5, ink],
    [3, 0, ink],
    [1, 5, '#ef4167'],
    [1, 3, '#ef4167'],
    [0, 0, ''],
  ] as const) {
    let x = 0
    for (const ch of 'PAW BEAT') {
      if (ch === ' ') {
        x += 7
        continue
      }
      glyphs[ch].forEach((row, y) => {
        for (let i = 0; i < row.length; i++)
          if (row[i] === '1')
            box(
              x + i * 4 - padding - y,
              y * 5 - padding + dy,
              4 + padding * 2,
              5 + padding * 2,
              col || (x < 88 ? (y > 4 ? '#8ef3ff' : white) : y > 4 ? '#ffab26' : yellow),
            )
      })
      x += (glyphs[ch][0].length + 1) * 4
    }
  }
  c.restore()
  for (const s of [-1, 1]) {
    const x = canvas.width / 2 + s * 114,
      y = 39
    for (let j = -1; j <= 1; j++) {
      const u = x + s * (j ? 10 : 14),
        v = y + j * 11
      const a = x - s * 2,
        b = y + j * 6
      lineMark(a, b, u, v, 5, ink)
      lineMark(a, b, u, v, 2, yellow)
    }
    star(x - s * 9, y - 21, 3, white)
  }
  function lineMark(x: number, y: number, u: number, v: number, size: number, color: string) {
    for (let i = 0; i <= 16; i++)
      box(x + ((u - x) * i) / 16 - size / 2, y + ((v - y) * i) / 16 - size / 2, size, size, color)
  }
}

export class Stage {
  // Software WebGL is too slow for both drawing and on-beat recognition.
  readonly hardware: boolean = false
  private concert?: Awaited<ReturnType<typeof import('./rooftop').rooftop>>
  private showing3D = false
  private titleWidth = 0
  private bg = document.createElement('canvas')
  private lastSong = -1
  private menu = true
  private ctx
  private canvas
  private struck = [-10, -10]

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.ctx = pixels(canvas)
    const layer = document.createElement('canvas')
    layer.id = 'rooftop'
    layer.setAttribute('aria-hidden', 'true')
    const gl = layer.getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
      alpha: false,
      antialias: true,
      powerPreference: 'low-power',
    })
    if (!gl) return
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    if (
      debug &&
      /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
        gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      )
    ) {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      return
    }
    this.hardware = true
    canvas.before(layer)
    let closed = false
    window.addEventListener('pagehide', (event) => {
      if (event.persisted) return
      closed = true
      this.concert?.dispose()
    })
    import('./rooftop')
      .then((module) => module.rooftop(layer, gl))
      .then((concert) => {
        if (closed) concert.dispose()
        else this.concert = concert
      })
      .catch((error) => {
        layer.remove()
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        console.warn('Using the pixel stage', error)
      })
  }
  hit(side: Side, t: number) {
    this.struck[side] = t
  }
  draw(t: number, beat: number, song: number, menu: boolean, reduced: boolean, live = false) {
    const canvas = this.canvas,
      { c, box, line, oval, star } = this.ctx
    const w = 2 * Math.ceil((108 * canvas.clientWidth) / Math.max(1, canvas.clientHeight))
    if (!w) return
    if (this.concert?.draw(t, beat, song, menu, reduced, live, this.struck)) {
      if (!this.showing3D || this.menu !== menu || this.titleWidth !== w) {
        canvas.classList.add('title-only')
        this.showing3D = true
        this.menu = menu
        this.titleWidth = w
        canvas.width = Math.max(w, 340)
        canvas.height = Math.round((216 * canvas.width) / w)
        if (menu) {
          c.translate(0, Math.round((canvas.height - 216) * 0.18))
          logo(canvas)
        }
      }
      return
    }
    if (this.showing3D) {
      canvas.classList.remove('title-only')
      this.lastSong = -1
      this.showing3D = false
    }
    // Give the dancer room beside the straight camera lanes.
    const scale = menu ? 1 : live ? 3 : 2
    const speakerOffset = menu ? 109 : Math.round((w / 2) * (live ? 0.84 : 0.76))
    if (canvas.width !== w * scale || song !== this.lastSong || this.menu !== menu) {
      this.bg.width = w
      this.bg.height = 216
      canvas.width = w * scale
      canvas.height = 216 * scale
      c.setTransform(scale, 0, 0, scale, 0, 0)
      c.imageSmoothingEnabled = false
      this.menu = menu
      skyline(this.bg, song, menu, speakerOffset)
      this.lastSong = song
    }
    const mid = w / 2
    c.drawImage(this.bg, 0, 0)
    const phase = beat - Math.floor(beat)
    const energy = reduced ? 0 : Math.exp(-phase * 6)
    const bob = Math.floor(energy * 3)
    const sides = [-1, 1]
    for (const [i, s] of sides.entries()) {
      const glow = handColors[i]
      const x = mid + s * speakerOffset
      oval(x, 151, 5 + bob, 5 + bob, glow)
      oval(x, 151, 4 + bob, 4 + bob, ink)
      for (let j = 0; j < Math.max(0, (mid - speakerOffset - 21) / 5); j++) {
        const n = 2 + Math.floor(2 * (1 + Math.sin(j * 0.68 + (reduced ? 0 : beat * 2 + s)))) + bob
        for (let k = 0; k < n; k++)
          box(x + s * (21 + j * 5), 199 - k * 4, 4, 3, k > 5 ? yellow : k > 2 ? glow : '#6847ac')
      }
      if (!menu) continue
      // Falling bars on either side of the title use the same motif as the notes.
      for (let j = 0; j < 6; j++) {
        const pos = (j * 29 + (reduced ? 0 : beat * 28) + i * 57) % 174
        const y = pos - 12,
          px = mid + s * (148 + (j % 3) * 29)
        c.globalAlpha = Math.min(1, Math.max(0, Math.min(pos, 174 - pos) / 24))
        box(px - 8, y - 22, 17, 22, glow + '22')
        box(px - 9, y - 13, 1, 13, glow)
        box(px + 9, y - 17, 1, 17, glow)
        box(px - 11, y - 1, 23, 7, ink)
        box(px - 10, y, 21, 5, glow)
        box(px - 9, y, 19, 1, white)
        box(px - 9, y + 4, 19, 1, i ? '#d52972' : '#1474de')
      }
      c.globalAlpha = 1
      for (let j = 0; j < (i ? 2 : 3); j++) {
        const y = 89 + j * 20 + (reduced ? 0 : Math.round(3 * Math.sin(t * 2 + j * 3 + s))),
          a = mid + s * (j % 2 ? 84 : 68)
        if (j === 1) star(a, y, 4, yellow)
        else {
          oval(a, y, 3, 2, ink)
          line(a + 2, y, a + 2, y - 9, 3, ink)
          box(a + 2, y - 10, 6, 4, ink)
          box(a + 2, y - 9, 5, 2, glow)
          box(a - 2, y - 1, 5, 2, glow)
        }
      }
    }
    if (menu) logo(canvas)
    c.save()
    const sway = reduced ? 0 : Math.sin(beat * Math.PI)
    if (menu) c.translate(mid + Math.round(sway * 3), 0)
    else {
      const size = Math.min(1 / scale, w / (live ? 990 : 650))
      c.translate(mid - speakerOffset, Math.round(123 - 205 * size))
      c.scale(size, size)
    }
    const ax = 68,
      ay = 145 + Math.round(reduced ? 0 : 3 * Math.sin(beat * 1.5))
    line(24, 177, 53, 181, 2, ink)
    line(53, 181, 65, 172, 2, ink)
    line(65, 172, ax, ay, 2, ink)
    for (const [pad, col] of [
      [2, ink],
      [0, '#ff4e74'],
    ] as const) {
      for (const s of sides) oval(ax + s * 5, ay - 5, 6 + pad, 6 + pad, col)
      line(ax - 7, ay - 2, ax, ay + 6, 5 + pad * 2, col)
      line(ax + 7, ay - 2, ax, ay + 6, 5 + pad * 2, col)
    }
    box(ax - 4, ay - 4, 9, 7, '#ff4e74')
    box(ax - 7, ay - 9, 4, 2, white)
    // Shifting weight from foot to foot.
    oval(0, 205, 53, 6, '#0f0b2cbb')
    for (const s of sides) {
      const lift = Math.round(Math.max(0, s * sway) * 7)
      const x = s * (17 + lift)
      line(s * 13, 178, x, 197 - lift, 23, ink)
      line(s * 13, 178, x, 197 - lift, 17, blue)
      oval(x, 198 - lift, 17, 8, ink)
      oval(x, 197 - lift, 14, 6, blue)
      box(x - 9, 194 - lift, 13, 2, '#73abff')
    }
    oval(0, 164, 29, 30, ink)
    oval(0, 164, 26, 28, blue)
    oval(0, 166, 17, 20, '#397cff')
    // Headband, floppy ears, blue hood and double muzzle.
    c.save()
    c.translate(Math.round(sway * 3), 111 + bob)
    oval(0, -3, 45, 42, ink)
    oval(0, -3, 42, 39, '#8970df')
    oval(0, -1, 41, 38, ink)
    oval(0, 3, 46, 38, ink)
    oval(0, 3, 43, 36, blue)
    oval(0, -1, 42, 31, '#438aff')
    oval(-24, -19, 10, 8, '#3533be')
    oval(0, 11, 29, 24, '#d3d6ff')
    oval(0, 9, 29, 23, white)
    for (const [i, s] of sides.entries()) {
      line(s * 33, -24, s * 48, 0, 22, ink)
      oval(s * 34, -23, 10, 9, ink)
      oval(s * 47, -3, 12, 11, ink)
      line(s * 34, -26, s * 45, -10, 6, '#3a3560')
      oval(s * 46, 5, 10, 14, ink)
      oval(s * 47, 5, 8, 12, '#8562cb')
      oval(s * 48, 6, 6, 9, handColors[i])
      box(s * 48 - 2, 2, 4, 7, ink)
      if (!reduced && t % 4.85 > 4.68) box(s * 12 - 4, 0, 8, 2, ink)
      else {
        oval(s * 12, 0, 3, 4, ink)
        box(s * 12 - 1, -3, 2, 2, white)
      }
      box(s * 19 - 4, 8, 7, 3, '#ffb0a0')
    }
    oval(0, 17, 5, 5, ink)
    oval(0, 19, 4, 4, '#ff5e62')
    for (const s of sides) {
      oval(5 * s, 11, 7, 6, '#dfdfef')
      oval(5 * s, 10, 7, 6, '#ffffff')
    }
    oval(0, 6, 6, 4, ink)
    box(-2, 3, 4, 2, '#686085')
    c.restore()
    for (const [i, s] of sides.entries()) {
      const lift = reduced ? 0 : Math.round(6 * sway * s + 12 * Math.max(0, 1 - (t - this.struck[i]) * 3))
      const glow = handColors[i]
      const x = s * (35 + Math.round(lift * 0.35)),
        y = 155 - lift
      oval(s * 23, 164, 13, 11, ink)
      oval(s * 22, 162, 12, 10, blue)
      oval(s * 20, 158, 6, 3, '#569dff')
      // Open paws, outlined so the shape stays clear against the city.
      oval(x, y, 17, 16, ink)
      oval(x, y - 1, 14, 13, glow)
      oval(x, y, 12, 11, ink)
      oval(x, y + 3, 7, 4, glow)
      oval(x, y + 1, 5, 3, glow)
      for (let j = -1; j <= 1; j++) oval(x + j * 6, y - 6 + Math.abs(j) * 2, 2, 2, glow)
      if (lift > 3) star(x + s * 20, y - 11, 4, white)
      if (lift > 1) star(x + s * 15, y + 13, 2, yellow)
    }
    c.restore()
  }
}
