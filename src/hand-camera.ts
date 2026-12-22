import { handPose, type Point } from './hands'

export type Pose = ReturnType<typeof handPose>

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
            onPose(handPose(data, video.videoWidth / video.videoHeight), this.sentAt)
          }
          worker.postMessage({ model, delegate })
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
