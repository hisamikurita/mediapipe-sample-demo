import './style.css'
import { Camera } from '../hand-camera'
import type { Point } from '../hands.ts'
import { Cursors, releaseAt, type Hands } from './input'

export type { Hand, Hands } from './input'
export type Result = { score: number; rank: string; lines: [string, string][] }
export type Game = {
  id: string
  no: string
  title: string
  lead: string
  how: string[]
  accent: string
  anchor: 'palm' | 'tip'
  pinch: boolean
  // Each hand has its own job. The mouse then stands in for both.
  twoHanded?: boolean
  // The game draws its own cursor.
  ownCursor?: boolean
  option?: { label: string; note: string; set(on: boolean): void }
  start(): void
  step(dt: number, hands: Hands): void
  draw(c: CanvasRenderingContext2D, hands: Hands): void
  result(): Result | null
}

// Every game works in these units, whatever the window size.
export const W = 1600
export const H = 900
export const ink = '#132047'
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

export function text(
  c: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color = ink,
  align: CanvasTextAlign = 'center',
) {
  c.font = `900 ${size}px Nunito,"Hiragino Sans","Yu Gothic",sans-serif`
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(value, x, y)
}

export function gauge(c: CanvasRenderingContext2D, left: number, color: string) {
  c.fillStyle = '#13204722'
  c.fillRect(500, 128, 600, 10)
  c.fillStyle = color
  c.fillRect(500, 128, 600 * Math.max(0, Math.min(1, left)), 10)
}

let audio: AudioContext | undefined
export function blip(hz: number, length = 0.12, volume = 0.1) {
  if (!audio) return
  const now = audio.currentTime
  const osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = 'triangle'
  osc.frequency.value = hz
  gain.gain.setValueAtTime(volume, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
  osc.connect(gain).connect(audio.destination)
  osc.start(now)
  osc.stop(now + length)
}

// Same probe as 02: a software GPU context is slower than the CPU detector.
function hardwareTracking() {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
  if (!gl) return false
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    info &&
    /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return !software
}

export function launch(game: Game) {
  document.documentElement.style.setProperty('--accent', game.accent)
  const link = (no: string) =>
    no === game.no ? `<b aria-current="page">${no}</b>` : `<a href="../${no}/">${no}</a>`
  document.querySelector('main')!.innerHTML = `
    <canvas id="board" aria-hidden="true"></canvas>
    <nav aria-label="デモを切り替える"><a href="../">DEMO</a>${['01', '02', '03', '04', '05'].map(link).join('')}</nav>
    <button id="pause" hidden>Ⅱ　一時停止</button>
    <div id="preview" hidden><video muted playsinline></video><i hidden></i><i hidden></i></div>
    <section id="panel" aria-labelledby="heading">
      <div class="label">${game.no}</div>
      <h1 id="heading" tabindex="-1"></h1>
      <p id="status" role="status"></p>
      <div id="body"></div>
      <div class="actions"><button id="camera" class="primary"></button><button id="mouse"></button></div>
      <button id="back" class="plain"></button>
      <small>カメラ映像はPC内で処理し、保存・外部送信しません</small>
    </section>`
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const board = el<HTMLCanvasElement>('board')
  const c = board.getContext('2d')!
  const dots = document.querySelectorAll<HTMLElement>('#preview i')
  const pointer = { x: 0.5, y: 0.5, held: false }
  let phase: 'menu' | 'setup' | 'playing' | 'paused' | 'result' = 'menu'
  let camera: Camera | undefined
  let cursors = new Cursors(game.anchor)
  // A pinch that started the round must open once before it counts as input.
  let armed = [false, false]
  let withCamera = false,
    assisted = false,
    fresh = true,
    last = 0,
    lastSeen = 0,
    stable = 0

  const best = () => {
    try {
      return Number(localStorage.getItem('craft-' + game.id)) || 0
    } catch {
      return 0
    }
  }

  function stop() {
    camera?.stop()
    camera = undefined
    el('preview').hidden = true
  }

  function show(next: typeof phase, heading = '', status = '', body: Node[] = []) {
    phase = next
    document.body.dataset.phase = next
    el('heading').textContent = heading
    el('status').textContent = status
    el('body').replaceChildren(...body)
    el('panel').hidden = next === 'playing'
    el('pause').hidden = next !== 'playing'
    document.querySelector('nav')!.hidden = next === 'playing'
    const again = next === 'paused' ? '再開' : next === 'result' ? 'もう一度' : 'スタート'
    el('camera').textContent = 'カメラで' + again
    el('mouse').textContent = 'マウスで' + again
    el('back').textContent = next === 'setup' ? 'やめる' : 'タイトルに戻る'
    el('back').hidden = next === 'menu'
    if (next !== 'playing' && next !== 'menu') el('heading').focus()
  }

  function node(tag: string, content: string | Node[], className = '') {
    const item = document.createElement(tag)
    item.className = className
    item.append(...(typeof content === 'string' ? [content] : content))
    return item
  }

  function menu() {
    stop()
    fresh = true
    game.start()
    const body: Node[] = [node('ol', game.how.map((line) => node('li', line)))]
    if (game.option) {
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = assisted
      box.onchange = () => {
        assisted = box.checked
        game.option!.set(assisted)
      }
      body.push(node('label', [box, node('span', game.option.label), node('small', game.option.note)]))
    }
    if (best()) body.push(node('p', 'BEST ' + best(), 'best'))
    show('menu', game.title, game.lead, body)
  }

  function play() {
    if (fresh) game.start()
    fresh = false
    armed = [false, false]
    // Drop grabs and swipe positions from before a pause.
    game.step(0, [null, null])
    lastSeen = performance.now()
    show('playing')
    blip(880, 0.2)
  }

  function pause(reason = '') {
    stop()
    show('paused', '一時停止', reason)
  }

  function begin(useCamera: boolean) {
    stop()
    audio ??= new AudioContext()
    void audio.resume()
    withCamera = useCamera
    if (!useCamera) return play()
    stable = 0
    cursors = new Cursors(game.anchor)
    let opened = [false, false]
    show('setup', '手をカメラに映そう', 'カメラを準備中…')
    el('preview').hidden = false
    const session = (camera = new Camera())
    camera.sampleInterval = 18
    void camera.open(
      ({ points }, capturedAt) => {
        if (camera !== session) return
        cursors.update(points, capturedAt)
        if (points.length) lastSeen = capturedAt
        const holds = cursors.held(capturedAt)
        dots.forEach((dot, i) => {
          const p: Point | undefined = game.anchor === 'tip' ? points[i]?.tip : points[i]
          dot.hidden = !p
          if (!p) return
          dot.style.left = p.x * 100 + '%'
          dot.style.top = p.y * 100 + '%'
          dot.classList.toggle('on', game.pinch && holds.includes(true) && points[i].pinch < releaseAt)
        })
        if (phase !== 'setup') return
        const seen = points.length >= (game.twoHanded ? 2 : 1)
        el('status').textContent = !seen
          ? (game.twoHanded ? '両手' : '手') + 'のひらをカメラに向けてください。'
          : game.pinch
            ? '見えています！ 親指と人差し指をつまむとスタート。'
            : '見えています！ そのままキープ。'
        if (!seen) stable = 0
        else stable ||= capturedAt
        // Open, then pinch: a fist or a resting hand must not start the round.
        opened = opened.map((was, i) => was || holds[i] === false)
        // A successful pinch here also proves that the gesture works for this player.
        const ready = game.pinch ? holds.some((held, i) => held && opened[i]) : capturedAt - stable > 1000
        if (stable && ready) play()
      },
      (reason) => {
        if (camera !== session) return
        stop()
        show(fresh ? 'menu' : 'paused', 'カメラを使えませんでした', reason + ' マウスでも遊べます。')
      },
      hardwareTracking(),
    )
  }

  function finish(result: Result) {
    stop()
    fresh = true
    const high = !assisted && result.score > best()
    if (high)
      try {
        localStorage.setItem('craft-' + game.id, String(result.score))
      } catch {
        /* Optional local best. */
      }
    const rows = result.lines.map(([name, value]) => node('div', [node('span', name), node('b', value)]))
    show('result', result.rank, high ? '自己ベスト更新！' : '', [
      node('p', result.score + ' 点', 'score'),
      node('div', rows, 'rows'),
    ])
    blip(1046, 0.5)
  }

  function render(hands: Hands) {
    const ratio = Math.min(devicePixelRatio, 2)
    const w = Math.round(board.clientWidth * ratio),
      h = Math.round(board.clientHeight * ratio)
    if (board.width !== w || board.height !== h) {
      board.width = w
      board.height = h
    }
    const scale = Math.min(w / W, h / H)
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, w, h)
    c.setTransform(scale, 0, 0, scale, (w - W * scale) / 2, (h - H * scale) / 2)
    c.save()
    game.draw(c, hands)
    c.restore()
    if (phase !== 'playing' || game.ownCursor) return
    hands.forEach((hand, i) => {
      if (!hand || (i && !withCamera)) return
      c.beginPath()
      c.arc(hand.x * W, hand.y * H, hand.held ? 15 : 26, 0, Math.PI * 2)
      c.fillStyle = hand.held || (withCamera && game.twoHanded) ? (i ? '#ff567d' : '#0987eb') : '#ffffff55'
      c.fill()
      c.lineWidth = 9
      c.strokeStyle = ink
      c.stroke()
      c.lineWidth = 4
      c.strokeStyle = 'white'
      c.stroke()
    })
  }

  function frame(now: number) {
    requestAnimationFrame(frame)
    if (document.hidden) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    void camera?.sample(now)
    const hands: Hands = withCamera ? cursors.at(now, dt) : [{ ...pointer }, game.twoHanded ? { ...pointer } : null]
    hands.forEach((hand, i) => {
      if (!hand) return
      armed[i] ||= !hand.held
      hand.held &&= armed[i]
    })
    if (phase === 'playing') {
      if (withCamera && now - lastSeen > 1750) return pause('手が見えなくなったので止めました。')
      game.step(dt, hands)
      const result = game.result()
      if (result) finish(result)
    }
    render(hands)
  }

  function move(event: PointerEvent) {
    const scale = Math.min(board.clientWidth / W, board.clientHeight / H)
    const place = (at: number, size: number, units: number) =>
      Math.max(0, Math.min(1, (at - size / 2) / (units * scale) + 0.5))
    pointer.x = place(event.clientX, board.clientWidth, W)
    pointer.y = place(event.clientY, board.clientHeight, H)
  }
  addEventListener('pointermove', move)
  board.onpointerdown = (event) => {
    move(event)
    pointer.held = true
  }
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => (pointer.held = false))
  addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && phase === 'playing') pause()
    else if (event.key === 'Escape' && phase === 'setup') menu()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (phase === 'playing' || phase === 'setup')) pause()
  })
  addEventListener('pagehide', stop)
  el('camera').onclick = () => begin(true)
  el('mouse').onclick = () => begin(false)
  el('back').onclick = menu
  el('pause').onclick = () => pause()
  void document.fonts.load('900 20px Nunito')
  menu()
  requestAnimationFrame(frame)
}
