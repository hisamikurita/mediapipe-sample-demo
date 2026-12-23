import type { Point } from '../hands.ts'
import { fileName, swept } from './rules'
import { blip, gauge, H, ink, launch, reduced, text, W, type Game } from './shell'

const length = 60
const accent = '#c94a00'
const goal = { x: W / 2, y: 500 }

type Look = { scale: number; color: string; turn: number; stretch: number; shadow: number; outline: number; serif: boolean; sparkles: number }
const plain: Look = { scale: 1, color: ink, turn: 0, stretch: 1, shadow: 0, outline: 0, serif: false, sparkles: 0 }
const requests: { words: string; apply(look: Look): Partial<Look> }[] = [
  { words: 'ロゴ大きく', apply: (l) => ({ scale: Math.min(2.1, l.scale * 1.22) }) },
  { words: 'もっと大きく', apply: (l) => ({ scale: Math.min(2.1, l.scale * 1.3) }) },
  { words: '赤くして', apply: () => ({ color: '#e5203a' }) },
  { words: 'もっとポップに', apply: () => ({ color: '#ff3fa4', turn: -0.1 }) },
  { words: 'ちょっと傾けて', apply: (l) => ({ turn: l.turn + 0.12 }) },
  { words: '影つけて', apply: (l) => ({ shadow: Math.min(36, l.shadow + 12) }) },
  { words: '縁取りして', apply: (l) => ({ outline: Math.min(30, l.outline + 10) }) },
  { words: '高級感出して', apply: () => ({ serif: true, color: '#a57c1b' }) },
  { words: 'キラキラさせて', apply: (l) => ({ sparkles: Math.min(18, l.sparkles + 6) }) },
  { words: '横に伸ばして', apply: (l) => ({ stretch: Math.min(1.7, l.stretch * 1.2) }) },
  { words: 'なんか違う', apply: () => ({ color: '#0b9a72', turn: 0.08 }) },
]

type Card = Point & {
  words: string
  request?: (typeof requests)[number]
  w: number
  h: number
  vx: number
  vy: number
  hit: number
}
type Pop = Point & { words: string; color: string; age: number }

let time = 0,
  next = 0,
  score = 0,
  combo = 0,
  maxCombo = 0,
  swats = 0,
  misses = 0,
  approvals = 0
let look = plain,
  history: Look[] = []
let cards: Card[] = [],
  pops: Pop[] = [],
  before: (Point | null)[] = [null, null]

function send(words: string, request?: Card['request']) {
  // From the sides and above only: hands hide the lower edge.
  const angle = Math.PI * (0.93 + Math.random() * 1.14)
  const x = goal.x + Math.cos(angle) * 1000,
    y = Math.max(-60, goal.y + Math.sin(angle) * 620)
  const travel = 4.4 - 2 * (time / length)
  cards.push({
    words,
    request,
    x,
    y,
    w: words.length * 38 + 70,
    h: 88,
    vx: (goal.x - x) / travel,
    vy: (goal.y - y) / travel,
    hit: 0,
  })
}

const pop = (at: Point, words: string, color: string) => pops.push({ x: at.x, y: at.y, words, color, age: 0 })

function swat(card: Card, vx: number, vy: number) {
  card.hit = 0.001
  card.vx = vx * 0.6
  card.vy = vy * 0.6
  if (!card.request) {
    combo = 0
    pop(card, 'OKを払ってしまった…', '#d52952')
    blip(160, 0.3)
    return
  }
  swats++
  combo++
  maxCombo = Math.max(maxCombo, combo)
  const points = 100 + Math.min(combo - 1, 20) * 10
  score += points
  pop(card, '+' + points, accent)
  blip(440 * 2 ** (Math.min(combo, 12) / 12), 0.1)
  if (card.words !== 'やっぱり戻して' && Math.random() < 0.2 && time < length - 5) send('やっぱり戻して', card.request)
}

function arrive(card: Card) {
  if (!card.request) {
    approvals++
    score += 500
    look = history.pop() ?? look
    pop({ x: goal.x, y: 300 }, 'OKいただきました +500', '#08784b')
    blip(1046, 0.4)
    return
  }
  misses++
  combo = 0
  history.push(look)
  look = { ...look, ...card.request.apply(look) }
  pop({ x: goal.x, y: 300 }, '修正を反映しました', '#d52952')
  blip(180, 0.3)
}

function drawLogo(c: CanvasRenderingContext2D) {
  c.save()
  c.translate(goal.x, goal.y)
  c.rotate(look.turn)
  c.scale(look.scale * look.stretch, look.scale)
  c.font = `900 120px ${look.serif ? 'Georgia,serif' : 'Nunito,sans-serif'}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  if (look.shadow) {
    c.fillStyle = '#13204766'
    c.fillText('LOGO', look.shadow, look.shadow)
  }
  if (look.outline) {
    c.lineWidth = look.outline
    c.strokeStyle = '#ffbd21'
    c.strokeText('LOGO', 0, 0)
  }
  c.fillStyle = look.color
  c.fillText('LOGO', 0, 0)
  c.fillStyle = '#ffbd21'
  for (let i = 0; i < look.sparkles; i++) {
    const a = i * 2.4,
      x = Math.cos(a) * (130 + (i % 3) * 38),
      y = Math.sin(a) * (62 + (i % 4) * 14)
    const r = reduced.matches ? 12 : 9 + 5 * Math.sin(time * 6 + i)
    c.beginPath()
    c.moveTo(x, y - r)
    c.quadraticCurveTo(x, y, x + r, y)
    c.quadraticCurveTo(x, y, x, y + r)
    c.quadraticCurveTo(x, y, x - r, y)
    c.quadraticCurveTo(x, y, x, y - r)
    c.fill()
  }
  c.restore()
}

const game: Game = {
  id: 'revise',
  no: '05',
  title: '無限修正シューティング',
  lead: '飛んでくる修正依頼を手で払って、ロゴを納品まで守りきろう。',
  how: [
    '白い修正依頼は、手をサッと振って払います。置いておくだけでは当たりません。',
    '緑の「OKです！」は払わずに通すと+500点。直前の修正も1つ取り消せます。',
    '通してしまった修正はロゴに反映されます。納期は60秒後です。',
  ],
  accent,
  anchor: 'palm',
  pinch: false,
  start() {
    time = score = combo = maxCombo = swats = misses = approvals = 0
    next = 0.6
    look = plain
    history = []
    cards = []
    pops = []
    before = [null, null]
  },
  step(dt, hands) {
    time += dt
    for (const item of pops) item.age += dt
    pops = pops.filter((item) => item.age < 0.9)
    if (time > length) {
      cards = []
      return
    }
    next -= dt
    if (next <= 0) {
      next = 1.25 - 0.65 * (time / length)
      if (Math.random() < 0.15) send('OKです！')
      else {
        const request = requests[Math.floor(Math.random() * requests.length)]
        send(request.words, request)
      }
    }
    for (const card of cards) {
      card.x += card.vx * dt
      card.y += card.vy * dt
      if (card.hit) card.hit += dt
    }
    hands.forEach((hand, i) => {
      const to = hand && { x: hand.x * W, y: hand.y * H }
      const from = before[i]
      before[i] = to
      if (!to || !from || dt <= 0) return
      const vx = (to.x - from.x) / dt,
        vy = (to.y - from.y) / dt
      if (Math.hypot(vx, vy) < 650) return
      for (const card of [...cards])
        if (!card.hit && swept(from, to, { x: card.x, y: card.y, w: card.w + 70, h: card.h + 70 })) swat(card, vx, vy)
    })
    cards = cards.filter((card) => {
      if (card.hit) return card.hit < 0.6
      if (Math.hypot(card.x - goal.x, card.y - goal.y) > 70) return true
      arrive(card)
      return false
    })
  },
  result() {
    // Leave the delivered logo on screen for a moment before the score.
    if (time < length + 2.6) return null
    return {
      score,
      rank: misses === 0 ? '鉄壁のディレクター' : misses <= 5 ? '頼れるデザイナー' : misses <= 14 ? '言いなりデザイナー' : '無限修正の住人',
      lines: [
        ['払った修正', swats + ' 件'],
        ['反映した修正', misses + ' 件'],
        ['OK', approvals + ' 件'],
        ['最大コンボ', String(maxCombo)],
        ['納品ファイル', fileName(misses)],
      ],
    }
  },
  draw(c) {
    c.fillStyle = 'white'
    c.strokeStyle = ink
    c.lineWidth = 5
    c.fillRect(goal.x - 330, goal.y - 170, 660, 340)
    c.strokeRect(goal.x - 330, goal.y - 170, 660, 340)
    drawLogo(c)
    text(c, fileName(misses), goal.x, 715, 30, '#465172')
    for (const card of cards) {
      c.save()
      c.globalAlpha = card.hit ? Math.max(0, 1 - card.hit / 0.6) : 1
      c.translate(card.x, card.y)
      if (card.hit && !reduced.matches) c.rotate(card.hit * 7 * Math.sign(card.vx || 1))
      c.beginPath()
      c.roundRect(-card.w / 2, -card.h / 2, card.w, card.h, 22)
      c.fillStyle = card.request ? 'white' : '#8df0be'
      c.fill()
      c.lineWidth = 5
      c.strokeStyle = card.request ? ink : '#08784b'
      c.stroke()
      text(c, card.words, 0, 2, 38, card.request ? ink : '#064d31')
      c.restore()
    }
    for (const item of pops) {
      c.globalAlpha = 1 - item.age / 0.9
      text(c, item.words, item.x, item.y - (reduced.matches ? 60 : 50 + item.age * 60), 46, item.color)
    }
    c.globalAlpha = 1
    text(c, String(score).padStart(5, '0'), 60, 84, 56, ink, 'left')
    text(c, time > length ? '納品！' : `納期まで ${Math.ceil(length - time)} 秒`, W / 2, 84, 42)
    gauge(c, 1 - time / length, time > length - 10 ? '#ff567d' : accent)
    if (combo > 1) text(c, combo + ' COMBO', 60, 150, 40, accent, 'left')
  },
}
launch(game)
