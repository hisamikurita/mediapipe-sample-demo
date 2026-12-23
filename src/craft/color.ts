import { colorMatch, css, hueGap, pick, type Color } from './rules'
import { blip, gauge, H, ink, launch, text, W, type Game } from './shell'

const limit = 12
const rounds = 5
const accent = '#c92a5e'
const box = { x: 90, y: 180, w: 1420, h: 540 }
const lens = 84

// Position on the map and colour are the same thing: what you point at is what you get.
const place = ({ l, h }: Color) => ({ x: box.x + (h / 360) * box.w, y: box.y + ((0.82 - l) / 0.3) * box.h })
const unit = (n: number) => Math.max(0, Math.min(1, n))

const map = document.createElement('canvas')
map.width = 180
map.height = 60
const paint = map.getContext('2d')!
for (let x = 0; x < map.width; x++)
  for (let y = 0; y < map.height; y++) {
    paint.fillStyle = css(pick((x + 0.5) / map.width, (y + 0.5) / map.height))
    paint.fillRect(x, y, 1, 1)
  }

let targets: Color[] = []
let guesses: Color[] = []
let current = pick(0.5, 0.5)
let left = limit,
  reveal = 0,
  active = 1,
  hint = false
let wasHeld = [false, false]

// One target per fifth of the hue circle, in random order, so no two rounds look alike.
function deal() {
  const turn = Math.random()
  const order = Array.from({ length: rounds }, (_, i) => i)
  for (let i = rounds - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order.map((i) => pick(0.05 + 0.9 * ((turn + (i + Math.random() * 0.6) / rounds) % 1), 0.1 + Math.random() * 0.8))
}

const signed = (n: number) => (n > 0 ? '+' : '') + n
const gaps = (target: Color, guess: Color) =>
  `色相 ${signed(Math.round(hueGap(target, guess)))}°　明るさ ${signed(Math.round((guess.l - target.l) * 100))}`

const game: Game = {
  id: 'color',
  no: '04',
  title: '目分量カラーピッカー',
  lead: 'スポイト禁止。色の地図から、見本と同じ色を目で探そう。',
  how: [
    '手を動かすと、丸いレンズが色の地図の上を動きます。',
    'レンズは左半分が見本、右半分が今いる場所の色。境目が消えたら同じ色です。',
    `そこで指をつまんで決定（マウスはクリック）。1問${limit}秒、全${rounds}問です。`,
  ],
  accent,
  anchor: 'palm',
  pinch: true,
  ownCursor: true,
  option: {
    label: '方向ヒントを出す',
    note: '色の見分けに頼らず遊べます。ベストスコアには残りません。',
    set(on) {
      hint = on
    },
  },
  start() {
    targets = deal()
    guesses = []
    current = pick(0.5, 0.5)
    left = limit
    reveal = 0
    wasHeld = [false, false]
  },
  step(dt, hands) {
    // Follow one hand until it leaves, so a second hand in view cannot fight for the colour.
    if (!hands[active] && hands[1 - active]) active = 1 - active
    const hand = hands[active]
    const pressed = hands.map((h, i) => !!h?.held && !wasHeld[i])
    wasHeld = hands.map((h) => !!h?.held)
    if (reveal > 0) {
      reveal -= dt
      if (reveal <= 0) left = limit
      return
    }
    if (hand) current = pick(unit((hand.x * W - box.x) / box.w), unit((hand.y * H - box.y) / box.h))
    left -= dt
    if (!pressed[active] && left > 0) return
    guesses.push(current)
    reveal = 2.4
    const score = colorMatch(targets[guesses.length - 1], current)
    blip(score >= 90 ? 1046 : score >= 70 ? 660 : 220, 0.35)
  },
  result() {
    if (guesses.length < rounds || reveal > 0) return null
    const scores = guesses.map((guess, i) => colorMatch(targets[i], guess))
    const mean = scores.reduce((a, b) => a + b) / rounds
    return {
      score: Math.round(mean * 10),
      rank: mean >= 93 ? '人間スポイト' : mean >= 82 ? '色彩番長' : mean >= 65 ? 'だいたい合ってる' : 'モニターのせい',
      lines: scores.map((score, i) => [`${Math.round(score)}%`, gaps(targets[i], guesses[i])]),
    }
  },
  draw(c) {
    const shown = reveal > 0
    const index = Math.min(rounds - 1, shown ? guesses.length - 1 : guesses.length)
    const target = targets[index]
    const at = place(current)
    c.lineWidth = 6
    c.strokeStyle = ink
    c.drawImage(map, box.x, box.y, box.w, box.h)
    c.strokeRect(box.x, box.y, box.w, box.h)

    c.fillStyle = css(target)
    c.beginPath()
    c.roundRect(90, 34, 330, 116, 20)
    c.fill()
    c.stroke()
    text(c, '見本', 255, 94, 40)
    text(c, `${index + 1} / ${rounds}　この色はどこ？`, W / 2, 84, 42)
    gauge(c, left / limit, left < 4 ? '#ff567d' : accent)

    if (shown) {
      const goal = place(target)
      c.beginPath()
      c.moveTo(at.x, at.y)
      c.lineTo(goal.x, goal.y)
      c.lineWidth = 14
      c.stroke()
      c.lineWidth = 6
      c.strokeStyle = 'white'
      c.stroke()
    }

    // Both halves touch inside the lens, so a match is where the seam disappears.
    c.fillStyle = css(target)
    c.beginPath()
    c.arc(at.x, at.y, lens, Math.PI / 2, Math.PI * 1.5)
    c.fill()
    c.fillStyle = css(current)
    c.beginPath()
    c.arc(at.x, at.y, lens, -Math.PI / 2, Math.PI / 2)
    c.fill()
    c.beginPath()
    c.arc(at.x, at.y, lens, 0, Math.PI * 2)
    c.lineWidth = 18
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 9
    c.strokeStyle = 'white'
    c.stroke()

    if (shown) {
      const goal = place(target)
      const score = Math.round(colorMatch(target, current))
      c.beginPath()
      c.arc(goal.x, goal.y, 20, 0, Math.PI * 2)
      c.fillStyle = accent
      c.fill()
      c.stroke()
      // Keep the label inside the map, on the side with more room.
      const y = goal.y + (goal.y < box.y + box.h / 2 ? 62 : -62)
      const x = Math.max(box.x + 100, Math.min(box.x + box.w - 100, goal.x))
      c.fillStyle = accent
      c.fillRect(x - 90, y - 26, 180, 52)
      text(c, '正解はここ', x, y, 32, 'white')
      const word = score >= 93 ? 'ほぼ同じ！' : score >= 80 ? 'おしい！' : score >= 60 ? 'ちょっと違う' : 'だいぶ違う'
      text(c, `${score}%　${word}`, W / 2, 850, 64)
    } else if (hint) {
      // Directions on the map, not round the hue circle: the hand cannot leave the edge.
      const dx = target.h - current.h,
        dl = target.l - current.l
      const side = Math.abs(dx) < 8 ? '左右 OK' : dx > 0 ? '→ 右へ' : '← 左へ'
      const height = Math.abs(dl) < 0.015 ? '上下 OK' : dl > 0 ? '↑ 上へ' : '↓ 下へ'
      text(c, side + '　　' + height, W / 2, 850, 48)
    } else text(c, 'レンズの境目が消えたら、つまんで決定', W / 2, 850, 40, '#465172')
  },
}
launch(game)
