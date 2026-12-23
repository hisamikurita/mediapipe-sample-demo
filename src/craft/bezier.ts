import { curveMatch, type Curve } from './rules'
import { blip, gauge, H, ink, launch, text, W, type Game, type Hands } from './shell'

const limit = 20
const goal = 95
const accent = '#175dea'
const p = (x: number, y: number) => ({ x, y })
type Level = { name: string; curve: Curve; mirror?: boolean }
const levels: Level[] = [
  { name: 'なだらかな丘', curve: [p(400, 670), p(560, 260), p(1040, 260), p(1200, 670)] },
  { name: 'うねる波', curve: [p(350, 480), p(650, 170), p(950, 790), p(1250, 480)] },
  { name: 'しずく', curve: [p(800, 210), p(840, 430), p(1190, 750), p(800, 750)], mirror: true },
  { name: 'ハート', curve: [p(800, 410), p(920, 190), p(1370, 390), p(800, 810)], mirror: true },
  { name: 'リボン', curve: [p(440, 740), p(1360, 220), p(240, 220), p(1160, 740)] },
]

const flip = (curve: Curve) => curve.map((q) => p(W - q.x, q.y)) as Curve

// Handles start on the chord, so every level opens as a plain straight line.
function flat({ curve: [a, , , d], mirror }: Level): Curve {
  const at = (k: number) => p(a.x + (d.x - a.x) * k + (mirror ? 150 : 0), a.y + (d.y - a.y) * k)
  return [a, at(1 / 3), at(2 / 3), d]
}

let index = 0,
  left = limit,
  settled = 0,
  reveal = 0,
  curve = flat(levels[0])
let grabs: ({ handle: 1 | 2; dx: number; dy: number } | null)[] = [null, null]
let wasHeld = [false, false]
let results: { match: number; left: number }[] = []

function open(i: number) {
  index = i
  left = limit
  settled = reveal = 0
  curve = flat(levels[i])
  grabs = [null, null]
}

function drag(hands: Hands) {
  hands.forEach((hand, i) => {
    const pressed = !!hand?.held && !wasHeld[i]
    wasHeld[i] = !!hand?.held
    if (!hand?.held) {
      grabs[i] = null
      return
    }
    const x = hand.x * W,
      y = hand.y * H
    if (pressed) {
      const free = ([1, 2] as const)
        .filter((n) => grabs[1 - i]?.handle !== n)
        .map((n) => ({ handle: n, dx: curve[n].x - x, dy: curve[n].y - y }))
        .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0]
      if (Math.hypot(free.dx, free.dy) < 240) {
        grabs[i] = free
        blip(520, 0.06)
      }
    }
    const grab = grabs[i]
    // Keep the grab offset, so a handle never jumps to the fingers.
    if (grab) curve[grab.handle] = p(x + grab.dx, y + grab.dy)
  })
}

function stroke(c: CanvasRenderingContext2D, [a, b, d, e]: Curve, width: number, color: string) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.bezierCurveTo(b.x, b.y, d.x, d.y, e.x, e.y)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}

const game: Game = {
  id: 'bezier',
  no: '03',
  title: 'ベジェ職人',
  lead: '両手でハンドルをつまんで、お手本の曲線にぴったり重ねよう。',
  how: [
    '青い丸がハンドル。近くで親指と人差し指をつまむと動かせます。',
    '左右の手で2つ同時に動かせます。離せばその場で止まります。',
    `一致度 ${goal}% を保つとクリア。1問${limit}秒、全5問です。`,
  ],
  accent,
  anchor: 'tip',
  pinch: true,
  start() {
    results = []
    wasHeld = [false, false]
    open(0)
  },
  step(dt, hands) {
    if (reveal > 0) {
      reveal -= dt
      if (reveal <= 0 && index < levels.length - 1) open(index + 1)
      return
    }
    drag(hands)
    left -= dt
    const match = curveMatch(levels[index].curve, curve)
    settled = match >= goal ? settled + dt : 0
    if (settled < 0.6 && left > 0) return
    results.push({ match, left: Math.max(0, left) })
    reveal = 1.5
    blip(match >= goal ? 1046 : 220, 0.35)
  },
  result() {
    if (results.length < levels.length || reveal > 0) return null
    const mean = results.reduce((sum, r) => sum + r.match, 0) / results.length
    const spare = results.reduce((sum, r) => sum + r.left, 0)
    return {
      score: Math.round(mean * 10 + spare * 5),
      rank: mean >= 95 ? 'パスの神' : mean >= 85 ? 'ベジェ職人' : mean >= 65 ? '見習い職人' : 'フリーハンド派',
      lines: [
        ...results.map((r, i): [string, string] => [levels[i].name, r.match.toFixed(1) + '%']),
        ['残り時間ボーナス', '+' + Math.round(spare * 5)],
      ],
    }
  },
  draw(c) {
    const level = levels[index]
    const match = curveMatch(level.curve, curve)
    const good = match >= goal
    c.lineCap = 'round'
    if (level.mirror) {
      c.setLineDash([4, 14])
      c.lineWidth = 3
      c.strokeStyle = '#13204740'
      c.beginPath()
      c.moveTo(W / 2, 170)
      c.lineTo(W / 2, 830)
      c.stroke()
      c.setLineDash([])
      stroke(c, flip(level.curve), 30, '#ffbd2166')
      stroke(c, flip(curve), 6, '#175dea66')
    }
    stroke(c, level.curve, 30, '#ffbd21')
    stroke(c, curve, 8, good ? '#0a9b62' : ink)
    for (const [end, handle] of [[0, 1], [3, 2]] as const) {
      const a = curve[end],
        b = curve[handle]
      const held = grabs.some((grab) => grab?.handle === handle)
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.lineWidth = 3
      c.strokeStyle = accent
      c.stroke()
      c.fillStyle = 'white'
      c.lineWidth = 5
      c.fillRect(a.x - 12, a.y - 12, 24, 24)
      c.strokeRect(a.x - 12, a.y - 12, 24, 24)
      c.beginPath()
      c.arc(b.x, b.y, held ? 32 : 24, 0, Math.PI * 2)
      c.fillStyle = held ? '#ffbd21' : accent
      c.fill()
      c.strokeStyle = 'white'
      c.stroke()
    }
    text(c, `${index + 1} / ${levels.length}　${level.name}`, W / 2, 84, 42)
    gauge(c, left / limit, left < 5 ? '#ff567d' : accent)
    text(c, Math.floor(match) + '%', 60, 790, 110, good ? '#0a9b62' : ink, 'left')
    if (reveal > 0) text(c, good ? 'ぴったり！' : 'タイムアップ', W / 2, 850, 60, good ? '#0a9b62' : '#d52952')
  },
}
launch(game)
