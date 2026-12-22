import { paintControl } from './controller'
import { bikeGrip, cameraReach, type Grips, type Point, wheelGrip, wheelPose } from './gesture'

export type Pose = ReturnType<typeof wheelPose>

// A failed GPU context stays on CPU until the next page load.
let gpuFailed = false

// One outstanding frame at a time, so slow detectors never queue stale inputs.
export class Camera {
  private worker?: Worker
  private stream?: MediaStream
  private stopped = false
  private pending = false
  private ready = false
  private lastTime = -1
  sampleInterval = 40
  private sentAt = -Infinity
  private timeout?: number
  private video = document.querySelector('video')!

  stop() {
    this.stopped = true
    clearTimeout(this.timeout)
    this.worker?.terminate()
    this.stream?.getTracks().forEach((track) => track.stop())
    if (this.video.srcObject === this.stream) this.video.srcObject = null
  }

  async open(onPose: (pose: Pose) => void, fail: (reason: string) => void, hardware: boolean) {
    if (!navigator.mediaDevices?.getUserMedia) {
      fail('カメラには HTTPS または localhost でアクセスしてください。')
      return
    }
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      })
    } catch (error) {
      if (this.stopped) return
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      fail(
        denied
          ? 'ブラウザの設定でカメラへのアクセスを許可してください。'
          : 'カメラの接続と、ほかのアプリで使用中でないかを確認してください。',
      )
      return
    }
    if (this.stopped) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }
    this.stream = stream
    this.video.srcObject = stream
    stream.getVideoTracks()[0].onended = () => {
      if (!this.stopped) fail('カメラの接続が切れました。')
    }
    const unavailable = () => {
      if (!this.stopped)
        fail('手の検出を開始できませんでした。ブラウザの更新やページの再読み込みをお試しください。')
    }
    this.timeout = window.setTimeout(unavailable, 25000)
    try {
      await this.video.play()
      if (this.stopped) return
      const video = this.video
      const preview = video.parentElement!
      preview.style.aspectRatio = video.videoWidth + '/' + video.videoHeight
      const model = new URL('hand_landmarker.task', document.baseURI).href
      const startDetector = (delegate: 'GPU' | 'CPU') => {
        if (this.stopped) return
        clearTimeout(this.timeout)
        this.ready = this.pending = false
        const fallback = () => {
          if (this.stopped) return
          this.worker?.terminate()
          this.worker = undefined
          if (delegate === 'CPU') return unavailable()
          // Restart in a fresh worker if WebGL or WASM initialization failed.
          // Reuse the live camera stream without a second permission prompt.
          gpuFailed = true
          startDetector('CPU')
        }
        try {
          const worker = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
          this.worker = worker
          this.timeout = window.setTimeout(fallback, delegate === 'GPU' ? 10000 : 25000)
          worker.onerror = worker.onmessageerror = () => {
            if (this.worker === worker) fallback()
          }
          worker.onmessage = ({ data }: MessageEvent<Point[][] | 'ready' | 'failed'>) => {
            if (this.stopped || this.worker !== worker) return
            if (data === 'failed') return fallback()
            if (data === 'ready') {
              this.ready = true
              return
            }
            clearTimeout(this.timeout)
            this.pending = false
            onPose(wheelPose(data, video.videoWidth / video.videoHeight))
          }
          worker.postMessage({ model, delegate })
        } catch { fallback() }
      }
      startDetector(hardware && !gpuFailed && typeof OffscreenCanvas !== 'undefined' ? 'GPU' : 'CPU')
    } catch {
      unavailable()
    }
  }

  async sample(now: number) {
    const video = this.video
    if (
      !this.ready ||
      this.stopped ||
      !this.worker ||
      this.pending ||
      now - this.sentAt < this.sampleInterval ||
      video.readyState < 2 ||
      this.lastTime === video.currentTime
    )
      return
    const worker = this.worker
    this.pending = true
    this.lastTime = video.currentTime
    this.sentAt = now
    try {
      const frame = await createImageBitmap(video)
      if (this.stopped || this.worker !== worker) frame.close()
      else worker.postMessage(frame, [frame])
    } catch {
      if (this.worker === worker) this.pending = false
    }
  }
}

export function drawPose(canvas: HTMLCanvasElement, pose: Pose, progress: number, bike: boolean, grips: Grips, turn: number) {
  const video = document.querySelector('video')!
  const ctx = canvas.getContext('2d')!
  if (canvas.width !== video.videoWidth) canvas.width = video.videoWidth
  if (canvas.height !== video.videoHeight) canvas.height = video.videoHeight
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const w = canvas.width,
    h = canvas.height
  const color = pose.angle !== null && Math.abs(pose.angle) < 0.18 ? '#49f9f3' : '#ffcf37'
  // Keep the guide centred even when the palms move across the preview.
  const grip = bike ? bikeGrip : wheelGrip
  const scale = w * cameraReach(w / h, bike) / grip.x
  ctx.save()
  ctx.translate(w / 2, h / 2 + scale * grip.y)
  ctx.rotate(turn * grip.angle)
  ctx.scale(scale, scale)
  ctx.globalAlpha = pose.points.length ? 1 : 0.65
  paintControl(ctx, bike, grips)
  ctx.strokeStyle = color
  ctx.lineWidth = 0.024
  for (const i of [0, 1]) {
    if (grips[i] >= 0.25) continue
    ctx.beginPath()
    ctx.arc((i * 2 - 1) * grip.x, -grip.y, 0.24, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  ctx.fillStyle = color
  ctx.fillRect(0, h - 10, progress * w, 10)
}
