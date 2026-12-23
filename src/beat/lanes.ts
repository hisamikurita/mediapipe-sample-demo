import { handColors } from './stage'
import { playableLanes, type Note } from './music.ts'
import { field, selected, type Grade, type Run, type Pair } from './play.ts'

const ink = '#100c30'
const gold = '#ffdf48'
const dark = ['#1474de', '#d52972']
const sides = [0, 1] as const
const paw = [
  '    xx xx    ',
  '   xxx xxx   ',
  ' x xxx xxx x ',
  'xxx x   x xxx',
  'xxx  xxx  xxx',
  ' x  xxxxx  x ',
  '   xxxxxxx   ',
  '  xxxxxxxxx  ',
  '  xxxxxxxxx  ',
  '  xxx   xxx  ',
]

type Flash = { note: Note; time: number; grade: Grade }

export class Lanes {
  private canvas: HTMLCanvasElement
  private c
  private hits: Flash[] = []

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')!
  }

  clear() {
    this.c.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  reset() {
    this.hits = []
  }

  flash(note: Note, grade: Grade, time: number) {
    this.hits[note.side] = { note, time, grade }
  }

  draw(
    run: Run,
    time: number,
    step: number,
    clock: number,
    hands: Pair,
    reduced: boolean,
    mirror?: HTMLCanvasElement,
  ) {
    const canvas = this.canvas,
      c = this.c
    const ratio = Math.min(devicePixelRatio, 2)
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    c.clearRect(0, 0, w, h)
    const view = mirror && mirror.width && mirror.height ? field(w, h, mirror.width / mirror.height) : undefined
    const mid = w / 2,
      top = 0.073 * h,
      line = 0.804 * h,
      unit = view?.unit ?? Math.min(w * 0.116, h * 0.226)
    const beat = time / step
    const pulse = reduced ? 0 : Math.exp(-(beat - Math.floor(beat)) * 6)
    // Keep a camera lane directly under the palm at every height.
    const pitch = (y: number) => (view ? unit : unit * (1 + (0.565 * (y - line)) / (line - top)))
    // Perspective may narrow the demo lanes, but never the opening between them.
    const x = (lane: number, y: number) => {
      const edge = Math.max(-1, Math.min(1, lane))
      return mid + edge * unit + (lane - edge) * pitch(y)
    }
    // All columns, ticks, sustain tails and notes share this projection.
    const fall = (beatsAway: number) => {
      const p = 1 - beatsAway / 4.75
      return top + (line - top) * p * (0.68 + 0.32 * p)
    }
    function poly(fill: string | CanvasGradient, ...v: number[]) {
      c.beginPath()
      c.moveTo(v[0], v[1])
      for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1])
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    function strip(a: number, b: number, y: number, z: number, col: string | CanvasGradient) {
      poly(col, x(a, y), y, x(b, y), y, x(b, z), z, x(a, z), z)
    }
    function fade(y: number, z: number, ...colors: string[]) {
      const g = c.createLinearGradient(0, y, 0, z)
      colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
      return g
    }
    function plate(cx: number, cy: number, width: number, height: number, col: string | CanvasGradient) {
      const l = cx - width / 2,
        r = cx + width / 2,
        t = cy - height / 2,
        b = cy + height / 2,
        k = height * 0.29
      poly(col, l + k, t, r - k, t, r, t + k, r, b - k, r - k, b, l + k, b, l, b - k, l, t + k)
    }
    // Receding rails and a half-beat grid. The two bright columns show
    // exactly which lanes are armed, without snapping the hand cursors.
    c.fillStyle = fade(0, h, '#170b3900', '#1e12401a', '#150a36a8')
    c.fillRect(0, 0, w, h)
    const railTop = view ? 0 : top
    const road = fade(top, h, '#25124691', '#140d35f7', '#110c2b')
    for (const s of [-1, 1]) strip(s, s * 3.18, railTop, h, road)
    if (view && mirror) {
      c.drawImage(mirror, view.left, view.top, view.width, view.height)
      c.fillStyle = fade(
        view.top,
        view.top + view.height,
        '#170d32e8',
        '#110d325e',
        '#140f363d',
        '#140f3652',
        '#110d325e',
        '#110a2dea',
      )
      c.fillRect(view.left, view.top, view.width, view.height)
    }
    // Keep marks, beat lines, and chord cues on their own side of the face.
    for (const side of sides) {
      const s = side ? 1 : -1
      const tint = handColors[side]
      strip(s, s * 3, railTop, h, view ? '#110b2844' : '#20134024')
      strip(s, s * 2, railTop, h, '#997fff12')
      strip(s, s * 1.02, railTop, h, tint)
      strip(s * 1.99, s * 2.01, railTop, h, '#cbbaff8a')
    }
    for (let k = 0; k < 11; k++) {
      const tick = Math.ceil(beat * 2) + k
      const y = fall(tick / 2 - beat)
      if (y < top) continue
      const bar = tick % 8 === 0
      c.fillStyle = bar ? '#dbc9ff55' : tick % 2 ? '#dccaff0c' : '#dacbff21'
      for (const s of [-1, 1]) c.fillRect(x(s, y), y, s * pitch(y) * 2, bar ? 2 : 1)
    }
    for (const side of sides) {
      const s = side ? 1 : -1,
        tint = handColors[side],
        lane = selected(hands[side])
      strip(s * 3, s * 3.025, railTop, h, tint)
      strip(s * 3.06, s * 3.145, railTop, h, fade(railTop, line, tint + '00', dark[side], tint))
      for (let i = 0; i < 19; i++) {
        const f = (i + (reduced ? 0 : beat % 1)) / 18
        const y = railTop + (h - railTop) * f
        strip(s * 3.067, s * 3.14, y, y + h * 0.028, ink)
      }
      if (lane !== -1) {
        strip(
          s * lane,
          s * (lane + 1),
          top,
          line,
          fade(top, line, tint + '00', tint + '0f', tint + '23', tint + '7a'),
        )
        strip(s * lane, s * (lane + 1), line, h, fade(line, h, tint + '90', tint + '00'))
      }
      for (const n of playableLanes) {
        const a = (n + 0.5) * s,
          cx = x(a, line)
        const hit = lane === n
        plate(cx, line, unit * 0.97, unit * 0.181, ink)
        plate(cx, line, unit * 0.92, unit * 0.122, hit ? tint : dark[side])
        plate(cx, line, unit * 0.84, unit * 0.075, hit ? '#ffffff' : '#2a204c')
        if (hit) {
          const tip = line - unit * 0.135
          poly(tint, cx - unit * 0.086, tip, cx, tip - unit * 0.061, cx + unit * 0.086, tip)
        }
      }
    }
    c.fillStyle = '#fff'
    for (const s of [-1, 1]) c.fillRect(x(s, line), line - 1, s * unit * 2.08, 2 + pulse * 1.5)

    // Draw the back of the stream first so close notes cover distant tails.
    for (let i = run.notes.length - 1; i >= 0; i--) {
      const n = run.notes[i],
        ahead = (n.time - time) / step
      if (n.grade || ahead > 5.25) continue
      const y = fall(ahead)
      if (y > line + h * 0.075) continue
      const lane = (n.side ? 1 : -1) * (n.lane + 0.5),
        tint = handColors[n.side]
      const u = pitch(y),
        cx = x(lane, y)
      c.globalAlpha = Math.max(0, Math.min(1, (y - top) / (0.065 * h)))
      if (n.sustain) {
        const end = Math.min(line, fall(ahead - 0.5))
        if (end > y) {
          strip(lane - 0.3, lane + 0.3, y, end + 1, dark[n.side])
          strip(lane - 0.256, lane + 0.256, y, end + 1, tint)
          strip(lane - 0.18, lane + 0.18, y, end + 1, '#ffffff88')
        }
      }
      if (y >= top) {
        if (n.double && !n.sustain) {
          const s = n.side ? 1 : -1
          c.fillStyle = gold + 'b0'
          c.fillRect(x(s, y), y - 1, s * u * 2, 2)
        }
        const width = n.sustain ? 0.62 : 0.91,
          height = n.sustain ? 0.112 : 0.222
        if (!reduced) c.shadowColor = tint
        c.shadowBlur = reduced ? 0 : u * 0.12
        plate(cx, y, u * width, u * height, tint)
        c.shadowBlur = 0
        plate(cx, y, u * width, u * height, ink)
        plate(cx, y, u * (width - 0.04), u * (height - 0.038), dark[n.side])
        plate(cx, y - u * 0.014, u * (width - 0.05), u * (height - 0.063), tint)
        c.fillStyle = '#fff'
        c.fillRect(
          cx - (u * (width - 0.17)) / 2,
          y - u * height * 0.31,
          u * (width - 0.17),
          Math.max(1.5, u * 0.025),
        )
        if (n.double && !n.sustain) {
          for (const k of [0.114, 0.08])
            poly(k > 0.1 ? ink : gold, cx, y - u * k, cx + u * k * 1.24, y, cx, y + u * k, cx - u * k * 1.24, y)
        } else if (!n.sustain) {
          poly(
            dark[n.side],
            cx - 0.105 * u,
            y - 0.022 * u,
            cx,
            y + 0.018 * u,
            cx + 0.105 * u,
            y - 0.022 * u,
            cx + 0.105 * u,
            y + 0.02 * u,
            cx,
            y + 0.068 * u,
            cx - 0.105 * u,
            y + 0.02 * u,
          )
        }
      }
      c.globalAlpha = 1
    }

    for (const side of sides) {
      const s = side ? 1 : -1,
        tint = handColors[side],
        hand = hands[side]
      const hit = this.hits[side],
        age = hit ? clock - hit.time : Infinity
      if (age < 0.42) {
        const cx = x(s * (hit.note.lane + 0.5), line)
        if (!reduced && hit.grade !== 'miss' && age < 0.28) {
          const f = age / 0.28
          c.globalAlpha = 1 - f
          c.fillStyle = fade(line - unit, line, tint + '00', tint + 'aa', '#ffffff')
          c.fillRect(cx - unit * 0.46, line - unit, unit * 0.92, unit)
          for (let j = 0; j < 12; j++) {
            const a = Math.PI * (1.1 + (j * 0.8) / 11),
              r = unit * (0.26 + f * (j % 2 ? 0.85 : 0.52))
            const u = cx + Math.cos(a) * r,
              v = line + Math.sin(a) * r
            const d = unit * 0.029
            c.fillStyle = j % 3 === 0 ? gold : '#fff'
            c.fillRect(u - d, v - d, d * 2, d * 2)
          }
        }
        c.globalAlpha = Math.min(1, (0.42 - age) * 8)
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = 'italic 900 ' + Math.min(h * 0.044, unit * 0.197) + 'px Nunito,sans-serif'
        c.lineJoin = 'round'
        c.lineWidth = unit * 0.053
        c.strokeStyle = ink
        const text = hit.grade.toUpperCase()
        const y = line - h * (0.08 + (reduced ? 0 : Math.min(age, 0.2) * 0.093))
        c.strokeText(text, cx, y, unit * 0.9)
        c.fillStyle = hit.grade === 'perfect' ? gold : hit.grade === 'good' ? tint : '#e9deff'
        c.fillText(text, cx, y, unit * 0.9)
        c.globalAlpha = 1
      }

      if (hand.age > 0.15) continue
      // Keep the badge centred on the original palm, including when it
      // moves outside of its own half or across the judgement line.
      const cx = x(s * (hand.x + 0.5), line),
        cy = view ? view.top + hand.y * view.height : line + h * (0.093 + 0.067 * hand.y)
      const size = view ? Math.min(unit * 0.35, h * 0.072) : Math.min(unit * 0.52, h * 0.102)
      const active = selected(hand) !== -1
      if (active) {
        c.fillStyle = view ? tint + 'ad' : tint
        c.fillRect(cx - 1.5, line, 3, cy - line)
        poly('#fff', cx - size * 0.14, line + 5, cx, line - size * 0.14, cx + size * 0.14, line + 5)
      }
      c.save()
      c.globalAlpha = active ? 1 : 0.45
      c.translate(cx, cy)
      if (view) {
        c.beginPath()
        c.arc(0, 0, size * 0.57, 0, 2 * Math.PI)
        c.fillStyle = ink + 'af'
        c.fill()
        c.strokeStyle = tint
        c.lineWidth = Math.max(2, size * 0.056)
        c.stroke()
        c.strokeStyle = '#fff'
        c.lineWidth = 2
        for (let i = 0; i < 4; i++) {
          c.beginPath()
          c.arc(0, 0, size * 0.72, Math.PI * (i * 0.5 - 0.073), Math.PI * (i * 0.5 + 0.073))
          c.stroke()
        }
      } else {
        c.rotate(s * -0.1)
        plate(0, 0, size * 1.14, size, ink)
        plate(0, 0, size * 1.03, size * 0.9, tint)
        plate(0, 0, size * 0.94, size * 0.81, ink)
      }
      const px = size / 15
      c.fillStyle = tint
      paw.forEach((row, i) => {
        for (let j = 0; j < row.length; j++)
          if (row[j] === 'x') c.fillRect((j - 6.5) * px, (i - 5) * px, px + 0.55, px + 0.55)
      })
      c.restore()
      c.globalAlpha = 1
    }
  }
}
