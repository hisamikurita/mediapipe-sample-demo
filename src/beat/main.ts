import './style.css'
import { Camera } from '../hand-camera'
import { songs, length, type Note } from './music'
import { Paws, Run, selected, type Grade } from './play'
import { Soundtrack } from './sound'
import { Stage } from './stage'
import { Lanes } from './lanes'

const el = (id: string) => document.getElementById(id)!
const show = (id: string, visible: boolean) => {
  el(id).hidden = !visible
}
function label(id: string, text: string) {
  if (el(id).textContent !== text) el(id).textContent = text
}
const panel = document.querySelector('dialog')!
const accept = document.querySelector<HTMLButtonElement>('#accept')!
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const phone =
  /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent) ||
  matchMedia('(pointer: coarse) and (any-hover: none)').matches
const mirror = document.querySelector<HTMLCanvasElement>('#mirror')!
const music = new Soundtrack()
const stage = new Stage(document.querySelector('#sky')!)
const lanes = new Lanes(document.querySelector('#lanes')!)
let camera: Camera | undefined
let paws = new Paws()
let index = 0,
  song: (typeof songs)[number] = songs[0],
  step = 60 / song.bpm
let run = new Run(song),
  autoplay = false
let phase: 'menu' | 'loading' | 'setup' | 'playing' | 'paused' | 'finished' = 'menu'
let version = 0,
  offset = 0,
  lastBoth = 0,
  lastDraw = 0
const two = (n: number) => String(n).padStart(2, '0')
const record = () => 'paw-beat-v3-' + song.id
function best() {
  try {
    return Number(localStorage.getItem(record())) || 0
  } catch {
    return 0
  }
}
function select(i: number) {
  index = (i + songs.length) % songs.length
  song = songs[index]
  step = 60 / song.bpm
  label('number', 'TRACK ' + two(index + 1) + ' / ' + two(songs.length))
  label('level', song.level)
  el('level').style.background = ['#43ebff', '#ffdf45', '#ff7cb1'][index]
  label('title', song.title)
  label('tempo', song.bpm + ' BPM')
  label('duration', '0:' + two(Math.ceil(length(song))))
  label('best', 'BEST ' + (best() || '—'))
}

function dialog(title: string, detail: string, action: string, cb: () => void, content = '') {
  label('eyebrow', 'PAW BEAT　/　' + song.title)
  label('heading', title)
  label('status', detail)
  for (const id of ['preview', 'guide', 'result']) show(id, content === id)
  accept.hidden = !action
  accept.onclick = cb
  accept.textContent = action
  show('back', true)
  if (!panel.open) panel.showModal()
  el('heading').focus()
}

function stop() {
  version++
  if (camera) {
    camera.stop()
    lanes.clear()
  }
  camera = undefined
  music.stop()
}
function home() {
  stop()
  phase = 'menu'
  panel.close()
  select(index)
  show('game', false)
  show('console', !phone)
  show('help', !phone)
  show('demos', true)
}
function hit(note: Note, grade: Grade) {
  const t = performance.now() / 1000
  lanes.flash(note, grade, t)
  if (grade !== 'miss') {
    stage.hit(note.side, t)
    if (!note.sustain) music.hit(note.side)
  }
}

function play() {
  panel.close()
  phase = 'playing'
  lastBoth = performance.now()
  label('mode', autoplay ? 'AUTO PLAY' : 'SCORE')
  label('track', song.title)
  show('game', true)
  el('game').classList.toggle('live', !autoplay)
  lanes.reset()
  show('seen', !autoplay)
  for (const id of ['help', 'console', 'demos']) show(id, false)
  music.play(offset, step)
}

function pause(reason = '') {
  if (phase === 'playing') offset = Math.max(offset, music.time())
  stop()
  phase = 'paused'
  dialog('一時停止', reason, 'つづきから', () => start(autoplay, true))
}

function fail(reason: string) {
  if (phase === 'playing') offset = Math.max(offset, music.time())
  stop()
  phase = 'paused'
  dialog('準備できませんでした', reason, 'もう一度試す', () => start(autoplay, true))
}

// Software WebGL can deliver a valid result after the beat has expired.
// Probe once per session before starting the camera detector.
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

function calibrate(session: number) {
  phase = 'setup'
  dialog('左右の色枠に手を映そう', 'カメラを準備中…', '', home, 'preview')
  const hands = document.querySelectorAll<HTMLElement>('.hand')
  hands.forEach((hand, i) => {
    hand.classList.remove('on')
    hand.style.left = i ? '75%' : '25%'
    hand.style.top = '50%'
  })
  paws = new Paws()
  let stable = 0
  camera = new Camera(mirror)
  camera.sampleInterval = 18
  void camera.open(
    ({ points }, capturedAt) => {
      if (session !== version) return
      const both = paws.sample(points, capturedAt)
      if (points.length === 2) lastBoth = capturedAt
      if (phase !== 'setup') return
      const positions = paws.at(capturedAt)
      for (const [i, hand] of hands.entries()) {
        const point = points.length === 1 ? (Number(points[0].x >= 0.5) === i ? points[0] : null) : points[i]
        hand.classList.toggle('on', selected(positions[i]) !== -1)
        if (!point) {
          hand.style.left = i ? '75%' : '25%'
          hand.style.top = '50%'
        }
        if (point) {
          hand.style.left = point.x * 100 + '%'
          hand.style.top = point.y * 100 + '%'
        }
      }
      if (!both) stable = 0
      else if (!stable) stable = capturedAt
      label(
        'status',
        both
          ? 'そのままキープ！ 開始後は手を左右に動かしてキャッチ。'
          : '顔は中央に、手のひらは水色とピンクの枠に合わせてください。',
      )
      if (stable && capturedAt - stable >= 1250) play()
    },
    (reason) => {
      if (session === version) fail(reason)
    },
    hardwareTracking(),
  )
}
async function start(demo: boolean, resume = false) {
  stop()
  const session = version
  phase = 'loading'
  autoplay = demo
  if (!resume) {
    run = new Run(song)
    offset = 0
  }
  dialog(
    '準備中…',
    demo ? 'カメラを使わずにお手本を再生します。' : 'MediaPipeで両手を認識します。映像はPC内で処理します。',
    '',
    home,
  )
  try {
    await music.unlock()
    if (version !== session) return
    await music.load(song)
    if (version !== session) return
    if (demo) play()
    else calibrate(session)
  } catch {
    if (version === session) fail('音楽を再生できませんでした。通信とサウンド設定を確認してください。')
  }
}
function finish() {
  stop()
  phase = 'finished'
  if (autoplay) {
    dialog(
      'お手本はここまで！',
      '両手を左右に動かして、降ってくるノーツをキャッチしよう。',
      'カメラでスタート',
      () => start(false),
    )
    return
  }
  const high = run.score > best()
  if (high)
    try {
      localStorage.setItem(record(), String(run.score))
    } catch {
      /* Optional local best. */
    }
  const { perfect, good, miss } = run.hits
  el('result').innerHTML = '<strong>' + run.score + '</strong> pts'
  for (const [name, n] of Object.entries({
    PERFECT: perfect,
    GOOD: good,
    MISS: miss,
    'MAX COMBO': run.maxCombo,
  }))
    el('result').innerHTML += '<div>' + name + '<b>' + n + '</b></div>'
  dialog(
    miss === 0 ? 'FULL COMBO!' : high ? 'NEW BEST!' : 'FINISH!',
    '',
    'もう一度プレイ',
    () => start(false),
    'result',
  )
}

function frame(now: number) {
  requestAnimationFrame(frame)
  if (document.hidden) return
  if (camera) void camera.sample(now)
  const t = now / 1000
  if (phase !== 'playing') {
    if (!el('game').hidden || now - lastDraw < 32) return
    lastDraw = now
    stage.draw(t, t / step, index, true, reduced.matches)
    return
  }
  const time = music.time()
  const lead = offset - time
  const counting = lead > 0.005
  const cursors = autoplay ? run.demo(time) : paws.at(now)
  if (!autoplay) {
    const hands = el('seen').children
    for (const i of [0, 1] as const) hands[i].classList.toggle('on', selected(cursors[i]) !== -1)
    if (now - lastBoth > 1750) return pause('手が見えなくなったので、曲を止めました。')
  }
  if (!counting) run.advance(time, cursors, autoplay, hit)
  stage.draw(t, time / step, index, false, reduced.matches, !autoplay)
  lanes.draw(run, time, step, t, cursors, reduced.matches, autoplay ? undefined : mirror)
  label('count', counting ? String(Math.min(4, Math.ceil(lead / step))) : '')
  label('score', String(run.score).padStart(6, '0'))
  show('combo', !counting && run.combo > 1)
  const combo = el('combo').firstElementChild!
  if (combo.textContent !== String(run.combo)) combo.textContent = String(run.combo)
  el('progress').style.transform = 'scaleX(' + Math.max(0, time / length(song)) + ')'
  if (time >= length(song)) finish()
}

el('help').onclick = () => dialog('ノーツをキャッチ！', '', 'お手本を見る', () => start(true), 'guide')
el('prev').onclick = () => select(index - 1)
el('next-song').onclick = () => select(index + 1)
el('start').onclick = () => start(false)
el('watch').onclick = () => start(true)
el('back').onclick = home
el('pause').onclick = () => pause()
panel.addEventListener('cancel', home)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ['playing', 'setup', 'loading'].includes(phase)) pause()
})
window.addEventListener('pagehide', home)
home()
show('mobile', phone)
requestAnimationFrame(frame)
