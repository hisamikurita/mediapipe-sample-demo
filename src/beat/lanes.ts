import { handColors } from './stage'
import type { Side } from './music.ts'
import type { Grade, Run } from './play.ts'

const ink = '#191436'

export class Lanes {
  private canvas: HTMLCanvasElement
  private c
  private hits: { time: number; grade: Grade }[] = []
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.c = canvas.getContext('2d')!
  }

  flash(side: Side, grade: Grade, time: number) {
    this.hits[side] = { time, grade }
  }

  draw(run: Run, time: number, step: number, clock: number, reduced: boolean) {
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
    const u = Math.min(w * 0.123, h * 0.236),
      line = h * 0.742,
      spacing = h * 0.193
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (const side of [0, 1] as const) {
      const x = w / 2 + (side ? 1 : -1) * Math.min(w * 0.34, h * 0.565)
      const tint = handColors[side]
      const hit = this.hits[side]
      const age = hit ? clock - hit.time : 5
      const pulse = age < 0.18 && hit.grade !== 'miss' ? 1 - age / 0.18 : 0
      c.save()
      c.translate(x, 0)
      const shade = c.createLinearGradient(0, h * 0.08, 0, h * 0.93)
      shade.addColorStop(0, ink + '00')
      shade.addColorStop(0.21, ink + 'e8')
      shade.addColorStop(0.82, ink + 'ee')
      shade.addColorStop(1, ink + '00')
      c.fillStyle = shade
      c.fillRect(-u * 0.5, h * 0.08, u, h * 0.85)
      c.fillStyle = tint + '9a'
      for (const dir of [-1, 1]) c.fillRect(dir * u * 0.5 - 1, h * 0.145, 2, h * 0.74)
      for (let i = 0; i < 4; i++) {
        const y = line - spacing * (i + Math.ceil(time / step) - time / step)
        if (y < h * 0.145) continue
        c.fillStyle = '#ffffff35'
        c.fillRect(-u * 0.5, y, u, 2)
      }
      c.fillStyle = tint
      c.fillRect(-u * 0.59, line - 2, u * 1.18, 4)
      c.fillStyle = ink
      c.beginPath()
      c.arc(0, line, u * 0.31, 0, Math.PI * 2)
      c.fill()
      c.strokeStyle = tint
      c.lineWidth = u * 0.038
      c.stroke()
      c.fillStyle = pulse ? tint : '#ffffff56'
      c.font = '900 ' + u * 0.24 + 'px Nunito, sans-serif'
      c.fillText(side ? 'R' : 'L', 0, line)
      for (const n of run.notes) {
        if (n.grade || n.side !== side) continue
        const y = line + (spacing * (time - n.time)) / step
        if (y < h * 0.08 || y > h * 0.9) continue
        c.globalAlpha = Math.min(1, (y - h * 0.08) / (h * 0.108))
        c.fillStyle = tint
        c.beginPath()
        c.arc(0, y, u * 0.235, 0, Math.PI * 2)
        c.fill()
        c.strokeStyle = ink
        c.lineWidth = 0.032 * u
        c.stroke()
        if (n.double) {
          c.strokeStyle = '#ffe756'
          c.lineWidth = 0.024 * u
          c.beginPath()
          c.arc(0, y, u * 0.28, 0, Math.PI * 2)
          c.stroke()
        }
        c.fillStyle = ink
        c.fillText(side ? 'R' : 'L', 0, y + 1)
        c.globalAlpha = 1
      }
      if (age < 0.5) {
        c.globalAlpha = Math.min(1, (0.5 - age) * 6)
        if (!reduced && hit.grade !== 'miss' && age < 0.32) {
          c.strokeStyle = '#ffffff'
          c.globalAlpha *= 1 - age / 0.32
          c.lineWidth = 4
          c.beginPath()
          c.arc(0, line, u * (0.29 + age), 0, Math.PI * 2)
          c.stroke()
          c.fillStyle = tint
          for (let j = 0; j < 12; j++) {
            const a = (j * Math.PI) / 6
            const r = u * (0.4 + age * 1.38)
            c.fillRect(r * Math.cos(a), line + r * Math.sin(a), u * 0.056, u * 0.056)
          }
          c.globalAlpha = 1
        }
        const feedback = hit.grade.toUpperCase(),
          y = line + u * 0.5
        c.font = '900 italic ' + u * 0.18 + 'px Nunito, sans-serif'
        c.lineWidth = 6
        c.strokeStyle = ink
        c.strokeText(feedback, 0, y)
        c.fillStyle = hit.grade === 'perfect' ? '#ffed63' : hit.grade === 'good' ? tint : '#e7e1ff'
        c.fillText(feedback, 0, y)
      }
      c.restore()
    }
  }
}
