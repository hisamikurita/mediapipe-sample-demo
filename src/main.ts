import { specs, titleImage, twoWheels, vehicleIds, vehicles, type Vehicle } from './vehicles'
import { flatControl, warmController } from './controller'
import { Camera, drawPose, type Pose } from './camera'
import { holding, PawTracker, steering, type Grips } from './gesture'
import { Race, formatTime } from './race'
import { LapMap } from './lap-map'
import { courseCue } from './signals'
import { createRenderer, type Renderer } from './renderer'
import { idleRevs, raceRevs } from './engine'
import { VictoryRun } from './victory'
import { World } from './three/scene'
import { impactDuration, warpSpeed } from './stage'
import { catchAt, storyLine } from './story'
import { Sound } from './audio'

const byId = (id: string) => document.getElementById(id)!
const panel = (id: string) => byId(id) as HTMLDialogElement
const menu = byId('menu'),
  game = byId('game')
const setup = panel('setup'),
  guide = panel('guide'),
  pausePanel = panel('break'),
  result = panel('result')
const status = byId('status'),
  instruction = byId('instruction')
const overlay = byId('overlay') as HTMLCanvasElement
const loading = document.querySelector<HTMLElement>('.loading')!
const impact = byId('impact')
const message = byId('message'),
  tips = byId('tips'),
  wheel = byId('wheel') as HTMLCanvasElement
const sound = new Sound()
const touches = new Map<number, number>()
const recordKey = 'tokyo-shift-best-v1'

let phase: 'menu' | 'setup' | 'countdown' | 'racing' | 'paused' | 'finished' = 'menu'
let camera: Camera | undefined
let cameraMode = false
let paws = new PawTracker()
let selected: Vehicle = 'racer'
let race = new Race()
let parade: VictoryRun | undefined
const dissolve = document.createElement('canvas')
dissolve.className = 'dissolve'
dissolve.onanimationend = () => dissolve.remove()
let renderer: Renderer | undefined
let loadingModels: Promise<Renderer> | undefined
let preparation = 0
let countdown = 0,
  lastFrame = 0,
  lastSeen = 0,
  levelSince = 0,
  neutral = 0,
  turn = 0
let best = Infinity
const road = byId('road') as HTMLCanvasElement
let lastPreview = -Infinity
let previewAngle = 0
let selectionRevision = 0
let animateUntil = 0
let dragStart = 0
let ignition = performance.now()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

function showRecord() {
  byId('record').parentElement!.hidden = !isFinite(best)
  byId('record').textContent = isFinite(best) ? formatTime(best) : ''
}
try {
  const time = Number(localStorage.getItem(recordKey))
  if (time > 0) best = time
} catch {
  /* A private window may not provide persistent storage. */
}
showRecord()

const lapMap = new LapMap(document.querySelector<HTMLElement>('.progress')!)

const charge = byId('charge')
const chargeIcon = charge.querySelector('use')!
const cue = byId('cue')
const cueIcon = cue.querySelector('use')!
function signal(icon = '', side = 0, label = '') {
  if (tips.textContent !== label) tips.textContent = label
  if (cue.dataset.icon === icon && cue.dataset.side === String(side)) return
  cue.hidden = !icon
  cue.dataset.icon = icon
  cue.dataset.side = String(side)
  if (icon) cueIcon.setAttribute('href', '#i-' + icon)
}

function flash(kind: string, icon = '') {
  if (message.dataset.count === kind) return
  message.dataset.count = kind
  message.hidden = !kind
  message.className = icon ? 'notice' : ''
  message.querySelector('span')!.textContent = kind
  if (icon) message.querySelector('use')!.setAttribute('href', '#i-' + icon)
}

const garage = byId('garage')
const vehicleKey = 'tokyo-shift-vehicle'
const choices = vehicleIds.map((id) => {
  const button = document.createElement('button')
  const image = new Image()
  button.type = 'button'
  button.dataset.vehicle = id
  image.alt = ''
  image.src = import.meta.env.BASE_URL + 'select-' + id + '.webp'
  const name = document.createElement('span')
  name.textContent = vehicles[id]
  button.append(image, name)
  button.onclick = () => {
    sound.unlock()
    selectionRevision++
    animateUntil = performance.now() + 2200
    selectVehicle(id)
    try {
      localStorage.setItem(vehicleKey, id)
    } catch {
      // The choice still applies to the current session.
    }
  }
  garage.append(button)
  return button
})

// Inspect the suspended model in the garage without changing the race heading.
// Pointer capture also ends the drag if the mouse is released outside the canvas.
road.addEventListener('pointerdown', (event) => {
  if (phase !== 'menu' || event.button !== 0 || !event.isPrimary) return
  dragStart = event.clientX
  road.setPointerCapture(event.pointerId)
})
road.addEventListener('pointermove', (event) => {
  if (phase !== 'menu' || !road.hasPointerCapture(event.pointerId) || !event.isPrimary) return
  previewAngle += (event.clientX - dragStart) * 2 * Math.PI / (road.clientWidth * 0.48)
  dragStart = event.clientX
  lastPreview = -Infinity
})

function selectVehicle(id: Vehicle) {
  selected = id
  const spec = specs[id]
  byId('vehicle-type').textContent = spec.type
  byId('top-speed').textContent = String(Math.round(spec.speed * 3.6))
  const score = (key: string, rating: number) => {
    const bar = byId(key) as HTMLMeterElement
    bar.value = Math.max(1, Math.min(5, Math.round(rating)))
    bar.style.setProperty('--level', bar.value * 20 + '%')
  }
  score('launch', spec.acceleration - 10)
  score('mass', spec.mass * 4 - 1)
  garage.style.setProperty('--pick', String(vehicleIds.indexOf(id)))
  previewAngle = 0
  ignition = performance.now()
  lastPreview = -Infinity
  const file = titleImage(id)
  // CSS resolves a relative URL in var() against the built stylesheet in assets/.
  const url = new URL(import.meta.env.BASE_URL + file + '.webp', document.baseURI)
  menu.style.setProperty('--hero', 'url("' + url.href + '")')
  for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.vehicle === id))
}

try {
  const stored = localStorage.getItem(vehicleKey)
  selected = vehicleIds.find((id) => id === stored) ?? 'racer'
} catch {
  // Start with the roadster when storage is unavailable.
}
selectVehicle(selected)

// Keep the original still visible until the first live title frame is ready.
// A failed preload is retried through the regular Play / Retry flow.
function loadRenderer() {
  return loadingModels ??= createRenderer(road, race).catch((error) => {
    loadingModels = undefined
    throw error
  })
}
void loadRenderer().then((loaded) => { renderer = loaded }).catch(() => {})

document.addEventListener('pointerdown', (event) => {
  if (phase !== 'menu' || byId('sound').contains(event.target as Node)) return
  sound.unlock()
  ignition = performance.now()
})

function clearInput() {
  touches.clear()
  turn = 0
}

function stopCamera() {
  camera?.stop()
  camera = undefined
}

function closePanels() {
  parade = undefined
  game.classList.remove('parade')
  dissolve.remove()
  for (const dialog of document.querySelectorAll('dialog[open]')) (dialog as HTMLDialogElement).close()
}

function showRace(visible: boolean) {
  if (visible) {
    previewAngle = 0
    road.removeAttribute('title')
    if (road.parentElement !== game) game.prepend(road)
  }
  if (!visible) lastPreview = -Infinity
  menu.hidden = visible
  game.hidden = !visible
  byId('pause').hidden = !visible
  byId('help').hidden = visible
}

function home() {
  preparation++
  phase = 'menu'
  sound.silence()
  stopCamera()
  closePanels()
  clearInput()
  showRace(false)
  showRecord()
}

async function prepare(useCamera: boolean, restart: boolean) {
  const attempt = ++preparation
  sound.unlock()
  sound.silence()
  sound.chime([440, 659])
  stopCamera()
  closePanels()
  clearInput()
  if (restart) race = new Race(selected)
  cameraMode = useCamera
  byId('setup-privacy').hidden = !cameraMode
  if (cameraMode) setup.setAttribute('aria-describedby', 'setup-privacy')
  else setup.removeAttribute('aria-describedby')
  if (useCamera || !wheel.hidden) warmController(twoWheels(selected))
  byId('touch').hidden = cameraMode
  if (!renderer) {
    phase = 'setup'
    byId('setup-title').textContent = 'レースの準備'
    byId('preview').hidden = true
    byId('retry').hidden = true
    status.textContent = '車とコースを読み込んでいます…'
    instruction.textContent = ''
    setup.showModal()
    try {
      renderer = await loadRenderer()
    } catch (error) {
      if (attempt !== preparation) return
      console.error(error)
      status.textContent = 'レースの読み込みに失敗しました'
      instruction.textContent = '通信環境を確認してもう一度お試しください。'
      byId('retry').hidden = false
      return
    }
    if (attempt !== preparation) return
    setup.close()
  }
  if (!cameraMode) {
    start()
    return
  }

  phase = 'setup'
  // Switch cameras, upload the selected model and draw the grid before
  // starting the hand tracker. Software WebGL may block on the first frame.
  if (road.parentElement !== game) game.prepend(road)
  renderer.draw(race, 0, race.elapsed ? 1.5 : 3)
  paws = new PawTracker(twoWheels(selected))
  levelSince = lastSeen = neutral = 0
  byId('preview').hidden = false
  byId('retry').hidden = true
  loading.hidden = false
  byId('setup-title').textContent = 'カメラの準備'
  overlay.width = 0
  status.textContent = 'カメラを起動中…'
  instruction.textContent = 'カメラの使用を許可し、両手を映してください。'
  setup.showModal()
  camera = new Camera()
  void camera.open(updateHands, cameraFailed, renderer instanceof World && renderer.hardwareAccelerated)
}

function cameraFailed(reason: string) {
  if (phase !== 'setup') {
    pause(reason)
    return
  }
  stopCamera()
  byId('preview').hidden = true
  byId('retry').hidden = false
  status.textContent = 'カメラを利用できません'
  instruction.textContent = reason
}

function updateHands(pose: Pose) {
  const now = performance.now()
  const { angle } = pose
  if (angle !== null) {
    turn = steering(angle - neutral)
    lastSeen = now
  }
  paws.update(pose, now)
  if (phase !== 'setup') return
  loading.hidden = true
  if (angle === null || Math.abs(angle) >= 0.18) {
    levelSince = 0
    status.textContent = angle === null ? '両手を肩幅に広げてください' : '両手の高さをそろえてください'
    instruction.textContent = angle === null ? '両手のひらをカメラに向けてください。' : 'ハンドルを水平にして1秒待ちます。'
  } else {
    // The camera and the driver's shoulders may not be perfectly level.
    neutral = levelSince ? 0.85 * neutral + 0.15 * angle : angle
    if (!levelSince) levelSince = now
    status.textContent = 'そのまま1秒キープ'
    instruction.textContent = race.elapsed ? 'まもなく再開します。' : '指を伸ばしたままで運転できます。'
  }
  const progress = levelSince ? (now - levelSince) / 1000 : 0
  drawPose(overlay, pose, progress, twoWheels(selected), paws.sample(now), turn)
  if (progress >= 1) start()
}

function start() {
  closePanels()
  showRace(true)
  phase = 'countdown'
  countdown = race.elapsed ? 1.5 : 3
  if (!cameraMode) renderer!.draw(race, turn, countdown)
  lastFrame = performance.now()
  flash(String(Math.ceil(countdown)))
  signal(cameraMode ? 'hands' : 'touch', 0, cameraMode ? '曲がりたい側の手を下げます' : '左右のボタンでハンドル操作')
  updateHud(cameraMode ? paws.sample(lastFrame) : holding)
  sound.chime([493])
}

function pause(reason = '') {
  if (phase !== 'racing' && phase !== 'countdown') return
  phase = 'paused'
  stopCamera()
  clearInput()
  sound.silence()
  byId('pause-note').textContent = reason
  pausePanel.showModal()
}

function complete() {
  phase = 'finished'
  clearInput()
  parade = new VictoryRun(race)
  game.classList.remove('boosting')
  game.classList.add('parade')
  byId('pause').hidden = true
  sound.silence()
  sound.chime([523, 659, 784, 1046, 784, 1046])
  stopCamera()
  byId('place').textContent = String(race.position)
  const image = byId('finish-car') as HTMLImageElement
  image.src = import.meta.env.BASE_URL + 'select-' + race.vehicle + '.webp'
  image.alt = vehicles[race.vehicle]
  byId('stats').textContent = formatTime(race.elapsed)
  const newRecord = race.elapsed < best
  if (newRecord) {
    best = race.elapsed
    try {
      localStorage.setItem(recordKey, String(best))
    } catch {
      /* Keep this session's best. */
    }
  }
  byId('best-label').textContent = newRecord ? '自己ベスト更新' : 'ベストタイム'
  byId('personal').textContent = formatTime(best)
  byId('corner-count').textContent = race.line.corners + ' 回'
  byId('draft-count').textContent = race.line.passes + ' 回'
  byId('boost-count').textContent = race.padCount + ' 回'
  result.showModal()
}

function touchTurn() {
  const held = [...touches.values()]
  return Number(held.includes(1)) - Number(held.includes(-1))
}

function hudText(id: string, text: string) {
  const label = byId(id)
  if (label.textContent !== text) label.textContent = text
}

function updateHud(grips: Grips) {
  const contact = race.obstacleHit
  impact.hidden = !contact || phase !== 'racing'
  if (contact && !impact.hidden) {
    const age = race.elapsed - contact.time
    impact.dataset.side = contact.side > 0 ? 'right' : 'left'
    impact.dataset.kind = contact.feature.kind
    impact.style.setProperty('--flash', String(Math.max(0, 1 - age / .43)))
    impact.style.setProperty('--readout', String(Math.min(1, (impactDuration - age) / .25)))
    hudText('impact-kind', contact.feature.kind === 'ice' ? '氷に衝突' : 'ボールに衝突')
    hudText('impact-loss', '−' + Math.round(contact.loss * 3.6) + ' km/h')
  }
  hudText('speed', String(Math.round(race.speed * 3.6)))
  byId('speed-meter').style.transform = 'scaleX(' + Math.min(1, race.speed / warpSpeed) + ')'
  game.classList.toggle('boosting', race.turbo > 0)
  const { slipstream, corner, kick, source, cornerSide, remaining } = race.line
  const draft = kick ? source === 'draft' : slipstream > corner
  const fill = kick ? remaining : Math.max(slipstream, corner)
  charge.hidden = fill === 0
  if (!charge.hidden) {
    charge.style.setProperty('--fill', fill * 100 + '%')
    charge.classList.toggle('ready', fill === 1 && !kick)
    charge.classList.toggle('active', kick > 0)
    charge.classList.toggle('left', !draft && cornerSide < 0)
    const icon = draft ? '#i-draft' : '#i-curve'
    if (chargeIcon.getAttribute('href') !== icon) chargeIcon.setAttribute('href', icon)
  }
  hudText('boost-status', kick ? (draft ? 'スリップストリーム' : 'コーナー加速') : '')
  hudText('time', formatTime(race.elapsed))
  const s = race.distance
  lapMap.draw(race)
  hudText('story', phase === 'racing' && !tips.textContent ? storyLine(s) : '')
  hudText('rank', String(race.position))
  if (!wheel.hidden) {
    flatControl(wheel, twoWheels(race.vehicle), cameraMode ? turn : race.steer, grips,
      cameraMode ? paws.positions : undefined)
  }
}

function frame(now: number) {
  requestAnimationFrame(frame)
  if (document.hidden) return
  if (phase === 'menu') {
    if (menu.hidden || guide.open) return
    const revs = idleRevs(Math.max(0, now - ignition) / 1000)
    sound.rev(selected, revs, true)
    if (renderer instanceof World && now - lastPreview >= (now < animateUntil ? 14 : 32) &&
        (!reducedMotion.matches || lastPreview === -Infinity)) {
      renderer.preview(selected, now / 1000, revs, previewAngle, selectionRevision)
      if (road.parentElement !== menu) {
        road.title = '左右にドラッグしてマシンを回す'
        menu.prepend(road)
      }
      lastPreview = now
    }
    return
  }
  if (phase === 'finished' && parade && renderer) {
    const dt = Math.min(.1, Math.max(0, (now - lastFrame) / 1000))
    if (dt < 1 / 32) return
    lastFrame = now
    if (!reducedMotion.matches) parade.coast(dt)
    renderer.draw(parade, 0)
    if (parade.endOfShot) {
      // Snapshot while the WebGL drawing buffer is valid. The next camera
      // shot continues underneath this brief dissolve with no hard cut.
      dissolve.width = road.width
      dissolve.height = road.height
      dissolve.getContext('2d')?.drawImage(road, 0, 0)
      game.append(dissolve)
      parade.nextShot()
    }
    return
  }
  if (camera) void camera.sample(now)
  if (phase !== 'racing' && phase !== 'countdown') return
  const interval = (now - lastFrame) / 1000
  if (phase === 'racing' && renderer instanceof World) {
    const level = renderer.adapt(interval)
    if (camera) camera.sampleInterval = [40, 55, 70][level]
  }
  const dt = Math.min(0.1, Math.max(0, interval))
  lastFrame = now
  if (cameraMode && now - lastSeen > 250) {
    turn = 0
    if (now - lastSeen > 1100) return pause('両手を見失いました。再開するとカメラを調整できます。')
  }
  if (phase === 'racing') {
    const hint = courseCue(race)
    if (cameraMode && now - lastSeen > 250) signal('hands', 0, '両手をカメラに映してください')
    else signal(hint?.icon, hint?.side, hint?.label)
  }
  const grips = cameraMode ? paws.sample(now) : holding
  const positions = cameraMode ? paws.positions : undefined
  if (phase === 'countdown') {
    const old = Math.ceil(countdown)
    countdown -= dt
    if (countdown <= 0) {
      phase = 'racing'
      flash('GO')
      sound.chime([987, 987])
      signal()
    } else if (Math.ceil(countdown) !== old) {
      flash(String(Math.ceil(countdown)))
      sound.chime([493])
    }
    sound.rev(race.vehicle, raceRevs(race.speed, race.turbo, countdown))
    renderer!.draw(race, cameraMode ? turn : touchTurn(), countdown, grips, positions)
    updateHud(grips)
    return
  }

  const beforeDistance = race.distance,
    beforeFalls = race.falls,
    beforeHit = race.hit,
    previousContact = race.obstacleHit,
    beforeWarp = race.warp,
    beforeBoost = race.turbo
  const input = cameraMode ? turn : touchTurn()
  race.step(dt, input)
  if (beforeDistance < catchAt && race.distance >= catchAt) sound.chime([659, 988, 1319, 1568])
  if (race.falls > beforeFalls) sound.chime([392, 311, 196])
  if (race.obstacleHit && race.obstacleHit !== previousContact) sound.impact(race.obstacleHit.feature.kind)
  else if (race.hit > beforeHit) sound.chime([124, 87, 55])
  if (race.warp > beforeWarp) sound.chime([523, 784, 1046, 1319, 1568, 2093])
  else if (race.turbo > beforeBoost && !race.warp) sound.chime([523, 784, 1046, 1568])
  sound.rev(race.vehicle, raceRevs(race.speed, race.turbo, 0))
  renderer!.draw(race, cameraMode ? turn : race.steer, 0, grips, positions)
  updateHud(grips)
  if (race.elapsed > 0.8) {
    if (race.hit && !race.obstacleHit) flash('接触', 'crash')
    else if (race.warp) flash('超加速', 'ring')
    else if (race.turbo && !race.line.kick) flash('加速', 'next')
    else flash('')
  }
  if (race.finished) complete()
}
requestAnimationFrame(frame)

byId('camera').onclick = () => prepare(true, true)
byId('play-touch').onclick = () => prepare(false, true)
byId('retry').onclick = () => prepare(cameraMode, false)
byId('switch').onclick = () => prepare(false, false)
byId('pause').onclick = () => pause()
byId('resume').onclick = () => prepare(cameraMode, false)
byId('help').onclick = () => {
  sound.silence()
  guide.showModal()
}
for (const el of document.querySelectorAll('.close,.dismiss,.home')) el.addEventListener('click', home)
for (const el of document.querySelectorAll('.restart'))
  el.addEventListener('click', () => prepare(cameraMode, true))
for (const el of [guide, setup, result]) el.addEventListener('cancel', home)
pausePanel.oncancel = (event) => {
  event.preventDefault()
  prepare(cameraMode, false)
}

const soundButton = byId('sound'),
  fullscreen = byId('fullscreen')
soundButton.onclick = () => {
  sound.toggle()
  ignition = performance.now()
  soundButton.querySelector('use')!.setAttribute('href', sound.enabled ? '#i-sound' : '#i-mute')
  soundButton.ariaLabel = sound.enabled ? 'サウンドをオフにする' : 'サウンドをオンにする'
}
fullscreen.hidden = !document.fullscreenEnabled
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    fullscreen.hidden = true
  }
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement
  fullscreen.querySelector('use')!.setAttribute('href', full ? '#i-exit' : '#i-full')
  fullscreen.ariaLabel = full ? '全画面を終了する' : '全画面にする'
}
window.onkeydown = (event) => {
  if (phase !== 'racing' && phase !== 'countdown') return
  if (event.code === 'Escape' || event.code === 'KeyP') {
    event.preventDefault()
    if (!event.repeat) pause()
  }
}
for (const button of document.querySelectorAll<HTMLButtonElement>('#touch button')) {
  button.onpointerdown = (e) => {
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, Number(button.dataset.direction))
  }
  button.onlostpointercapture =
    button.onpointerup =
    button.onpointercancel =
      (e) => touches.delete(e.pointerId)
  button.oncontextmenu = (e) => e.preventDefault()
}
window.onresize = () => {
  renderer?.resize()
  lastPreview = -Infinity
  if (!game.hidden) {
    renderer?.draw(parade ?? race, cameraMode ? turn : race.steer, countdown,
      cameraMode ? paws.sample(performance.now()) : holding, cameraMode ? paws.positions : undefined)
  }
}
window.onblur = () => pause()
document.onvisibilitychange = () => {
  if (document.hidden) {
    sound.silence()
    if (phase === 'setup') home()
    else pause()
  }
}
window.onpagehide = home
