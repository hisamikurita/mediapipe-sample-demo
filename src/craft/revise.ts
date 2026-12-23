import type { Point } from '../hands.ts'
import { fileName, struck, swept, type Need } from './rules'
import { blip, gauge, H, ink, launch, reduced, text, W, type Game } from './shell'

const length = 60
const accent = '#c94a00'
const big = 12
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

const redo = {
  words: '全部作り直して',
  apply: (l: Look) => ({ scale: Math.min(2.1, l.scale * 1.4), color: '#7a28d8', turn: -l.turn - 0.1, serif: !l.serif }),
}
const styles = {
  0: { fill: '#d3eaff', edge: '#0987eb', badge: '左手' },
  1: { fill: '#ffdde6', edge: '#d92b5a', badge: '右手' },
  both: { fill: '#ffe08a', edge: '#a35b00', badge: '両手' },
  any: { fill: '#8df0be', edge: '#08784b', badge: '' },
}

type Card = Point & {
  words: string
  need: Need
  touched: [number, number]
  warned: boolean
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
  nextBig = big,
  score = 0,
  combo = 0,
  maxCombo = 0,
  swats = 0,
  misses = 0,
  approvals = 0,
  refused = 0
let look = plain,
  history: Look[] = []
let cards: Card[] = [],
  pops: Pop[] = [],
  before: (Point | null)[] = [null, null]

function send(words: string, need: Need, side: number, request?: Card['request']) {
  // From the sides and above only: hands hide the lower edge.
  const lift = need === 'both' ? 0.5 : Math.random() * 0.45 - 0.07
  const angle = Math.PI * (side ? 2 - lift : 1 + lift)
  const x = goal.x + Math.cos(angle) * 1000,
    y = Math.max(-60, goal.y + Math.sin(angle) * 620)
  const travel = (3.6 - 1.9 * (time / length)) * (need === 'both' ? 1.4 : 1)
  cards.push({
    words,
    need,
    touched: [-Infinity, -Infinity],
    warned: false,
    request,
    x,
    y,
    w: words.length * 38 + 70,
    h: need === 'both' ? 130 : 88,
    vx: (goal.x - x) / travel,
    vy: (goal.y - y) / travel,
    hit: 0,
  })
}

function deal(side: 0 | 1) {
  if (Math.random() < 0.15) return send('OKです！', 'any', side)
  const request = requests[Math.floor(Math.random() * requests.length)]
  // Late requests may start on the far side, so the hands have to cross.
  const crossed = time > length / 2 && Math.random() < 0.25
  send(request.words, side, crossed ? 1 - side : side, request)
}

const pop = (at: Point, words: string, color: string) => pops.push({ x: at.x, y: at.y, words, color, age: 0 })

function swat(card: Card, vx: number, vy: number) {
  card.hit = 0.001
  card.vx = vx * 0.6
  card.vy = vy * 0.6
  if (!card.request) {
    combo = 0
    refused++
    score = Math.max(0, score - 500)
    pop(card, 'OKを払ってしまった… -500', '#d52952')
    blip(160, 0.3)
    return
  }
  swats++
  combo++
  maxCombo = Math.max(maxCombo, combo)
  const points = (card.need === 'both' ? 500 : 100) + Math.min(combo - 1, 20) * 10
  score += points
  pop(card, '+' + points, accent)
  blip(440 * 2 ** (Math.min(combo, 12) / 12), 0.1)
  if (card.need !== 'both' && card.words !== 'やっぱり戻して' && Math.random() < 0.2 && time < length - 5)
    send('やっぱり戻して', card.need, Number(card.need), card.request)
}

function arrive(card: Card) {
  if (!card.request) {
    approvals++
    score += 300
    look = history.pop() ?? look
    pop({ x: goal.x, y: 300 }, 'OKいただきました +300', '#08784b')
    blip(1046, 0.4)
    return
  }
  misses++
  combo = 0
  score = Math.max(0, score - 200)
  history.push(look)
  look = { ...look, ...card.request.apply(look) }
  pop({ x: goal.x, y: 300 }, '修正を反映しました -200', '#d52952')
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
  // Scores from the one-handed version are not comparable.
  id: 'revise-2',
  no: '05',
  title: '無限修正シューティング',
  lead: '飛んでくる修正依頼を両手で払って、ロゴを納品まで守りきろう。',
  how: [
    '青は左手、ピンクは右手でサッと払います。逆の手や、置いただけの手では払えません。',
    '黄色の「全部作り直して」は両手で同時に。後半は左右が入れ替わって飛んできます。',
    '緑の「OKです！」は通すと+300点で、直前の修正も1つ取り消し。払うと-500点です。',
    '修正を通すと-200点で、ロゴにも反映されます。納期は60秒後。マウスなら1つで両手分を払えます。',
  ],
  accent,
  anchor: 'palm',
  pinch: false,
  twoHanded: true,
  start() {
    time = score = combo = maxCombo = swats = misses = approvals = refused = 0
    next = 0.6
    nextBig = big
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
      next = 1.1 - 0.5 * (time / length)
      const side = Math.random() < 0.5 ? 0 : 1
      deal(side)
      if (Math.random() < 0.2 + 0.3 * (time / length)) deal(side ? 0 : 1)
    }
    if (time > nextBig && nextBig < length) {
      nextBig += big
      send(redo.words, 'both', 0, redo)
    }
    for (const card of cards) {
      card.x += card.vx * dt
      card.y += card.vy * dt
      if (card.hit) card.hit += dt
    }
    const grazed = new Set<Card>()
    hands.forEach((hand, i) => {
      const to = hand && { x: hand.x * W, y: hand.y * H }
      const from = before[i]
      before[i] = to
      if (!to || !from || dt <= 0) return
      const vx = (to.x - from.x) / dt,
        vy = (to.y - from.y) / dt
      if (Math.hypot(vx, vy) < 650) return
      for (const card of [...cards])
        if (!card.hit && swept(from, to, { x: card.x, y: card.y, w: card.w + 70, h: card.h + 70 })) {
          if (struck(card.need, i ? 1 : 0, card.touched, time)) swat(card, vx, vy)
          else grazed.add(card)
        }
    })
    // Judged after both hands, so the mouse never warns about its own other half.
    for (const card of grazed)
      if (!card.hit && !card.warned) {
        card.warned = true
        pop({ x: card.x, y: card.y - 40 }, styles[card.need].badge + 'で！', styles[card.need].edge)
      }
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
    // Swatting an approval is as bad as letting a request through.
    const slips = misses + refused
    return {
      score,
      rank: slips === 0 ? '鉄壁のディレクター' : slips <= 8 ? '頼れるデザイナー' : slips <= 25 ? '言いなりデザイナー' : '無限修正の住人',
      lines: [
        ['払った修正', swats + ' 件'],
        ['反映した修正', misses + ' 件'],
        ['もらえたOK', approvals + ' 件'],
        ['払ってしまったOK', refused + ' 件'],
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
      const style = styles[card.need]
      c.fillStyle = style.fill
      c.fill()
      c.lineWidth = 5
      c.strokeStyle = style.edge
      c.stroke()
      if (style.badge) {
        c.fillStyle = style.edge
        c.fillRect(-44, -card.h / 2 - 18, 88, 36)
        text(c, style.badge, 0, -card.h / 2 + 1, 26, 'white')
      }
      text(c, card.words, 0, card.request ? 8 : 2, 38, card.request ? ink : '#064d31')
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
