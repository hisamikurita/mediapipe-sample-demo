import { colorMatch, css, hueGap, pick, type Color } from './rules'
import { blip, gauge, ink, launch, text, W, type Game } from './shell'

const limit = 12
const rounds = 5
const accent = '#c92a5e'
const box = { x: 200, y: 180, w: 1200, h: 470 }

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
  return order.map((i) => pick((turn + (i + Math.random() * 0.6) / rounds) % 1, 0.1 + Math.random() * 0.8))
}

const signed = (n: number) => (n > 0 ? '+' : '') + n
const gaps = (target: Color, guess: Color) =>
  `色相 ${signed(Math.round(hueGap(target, guess)))}°　明るさ ${signed(Math.round((guess.l - target.l) * 100))}`

const game: Game = {
  id: 'color',
  no: '04',
  title: '目分量カラーピッカー',
  lead: 'スポイト禁止。手の位置だけで見本の色を作ろう。',
  how: [
    '手を左右に動かすと色相、上下に動かすと明るさが変わります。',
    '見本との境目が消えたら、親指と人差し指をつまんで（マウスはクリックで）決定。',
    `1問${limit}秒、全${rounds}問。時間切れになると、そのときの色で採点します。`,
  ],
  accent,
  anchor: 'palm',
  pinch: true,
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
    if (hand) current = pick(hand.x, hand.y)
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
    c.beginPath()
    c.roundRect(box.x, box.y, box.w, box.h, 28)
    c.save()
    c.clip()
    c.fillStyle = css(target)
    c.fillRect(box.x, box.y, box.w / 2, box.h)
    c.fillStyle = css(current)
    c.fillRect(W / 2, box.y, box.w / 2, box.h)
    c.restore()
    c.lineWidth = 6
    c.strokeStyle = ink
    c.stroke()
    text(c, '見本', box.x + 36, box.y + 42, 30, ink, 'left')
    text(c, 'あなたの色', box.x + box.w - 36, box.y + 42, 30, ink, 'right')

    for (let i = 0; i < 120; i++) {
      c.fillStyle = css({ l: 0.68, h: i * 3 })
      c.fillRect(box.x + i * 10, 690, 10.5, 34)
    }
    for (let i = 0; i < 47; i++) {
      c.fillStyle = css(pick(current.h / 360, i / 46))
      c.fillRect(1430, box.y + i * 10, 34, 10.5)
    }
    const mark = (color: Color, tint: string) => {
      const x = box.x + (color.h / 360) * box.w,
        y = box.y + ((0.82 - color.l) / 0.3) * box.h
      c.fillStyle = tint
      c.fillRect(x - 5, 680, 10, 54)
      c.fillRect(1420, y - 5, 54, 10)
    }
    mark(current, ink)
    if (shown) mark(target, accent)

    text(c, `${index + 1} / ${rounds}　見本と同じ色を作れ`, W / 2, 84, 42)
    gauge(c, left / limit, left < 4 ? '#ff567d' : accent)
    if (shown) {
      text(c, Math.round(colorMatch(target, current)) + '%', W / 2, 415, 150, 'white')
      text(c, gaps(target, current), W / 2, 795, 44)
    } else if (hint) {
      const h = hueGap(current, target),
        l = target.l - current.l
      const hue = Math.abs(h) < 8 ? '色相 OK' : h > 0 ? '色相 → 右へ' : '色相 ← 左へ'
      const light = Math.abs(l) < 0.015 ? '明るさ OK' : l > 0 ? '明るさ ↑ 上へ' : '明るさ ↓ 下へ'
      text(c, hue + '　　' + light, W / 2, 795, 44)
    } else text(c, '← 色相 →　　↑ 明るさ ↓　　つまんで決定', W / 2, 795, 32, '#465172')
  },
}
launch(game)
