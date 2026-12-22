import { handPose, type Point } from './hands'

export type Pose = ReturnType<typeof handPose>
type Detection = { hands: Point[][]; frame?: ImageBitmap }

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

  constructor(private readonly mirror?: HTMLCanvasElement) {}

  private display(frame: ImageBitmap) {
    const mirror = this.mirror!
    if (mirror.width !== frame.width || mirror.height !== frame.height) {
      mirror.width = frame.width
      mirror.height = frame.height
      mirror.parentElement!.style.aspectRatio = mirror.width + '/' + mirror.height
    }
    const ctx = mirror.getContext('2d')!
    ctx.setTransform(-1, 0, 0, 1, mirror.width, 0)
    ctx.drawImage(frame, 0, 0)
    mirror.hidden = false
  }

  stop() {
    this.stopped = true
    clearTimeout(this.timeout)
    this.worker?.terminate()
    this.stream?.getTracks().forEach((track) => track.stop())
    if (this.video.srcObject === this.stream) this.video.srcObject = null
    if (this.mirror) {
      this.mirror.hidden = true
      this.mirror.width = 0
    }
  }

  async open(
    onPose: (pose: Pose, capturedAt: number) => void,
    fail: (reason: string) => void,
    hardware: boolean,
  ) {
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
      const model = new URL('../hand_landmarker.task', document.baseURI).href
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
          let slowFrames = 0
          const worker = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' })
          this.worker = worker
          this.timeout = window.setTimeout(fallback, delegate === 'GPU' ? 10000 : 25000)
          worker.onerror = worker.onmessageerror = () => {
            if (this.worker === worker) fallback()
          }
          worker.onmessage = ({ data }: MessageEvent<Detection | 'ready' | 'failed'>) => {
            if (this.stopped || this.worker !== worker) {
              if (typeof data !== 'string') data.frame?.close()
              return
            }
            if (data === 'failed') return fallback()
            if (data === 'ready') {
              this.ready = true
              return
            }
            clearTimeout(this.timeout)
            this.pending = false
            const aspect = data.frame
              ? data.frame.width / data.frame.height
              : video.videoWidth / video.videoHeight
            if (data.frame) {
              // Some drivers mask the software renderer. Switch during warm-up
              // if several consecutive frames exceed the tracking budget.
              if (delegate === 'GPU' && !this.mirror?.parentElement?.hidden) {
                slowFrames = performance.now() - this.sentAt > 100 ? slowFrames + 1 : 0
                if (slowFrames >= 3) {
                  data.frame.close()
                  return fallback()
                }
              }
              try {
                this.display(data.frame)
              } finally {
                data.frame.close()
              }
            }
            onPose(handPose(data.hands, aspect), this.sentAt)
          }
          worker.postMessage({ model, delegate, returnFrame: !!this.mirror })
        } catch {
          fallback()
        }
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
