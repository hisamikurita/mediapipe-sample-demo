import { HandLandmarker } from '@mediapipe/tasks-vision'
import loader from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import binary from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'

type Init = { model: string; delegate: 'GPU' | 'CPU'; returnFrame: boolean }

let detector: HandLandmarker
let returnFrame = false

self.onmessage = async ({ data }: MessageEvent<Init | ImageBitmap>) => {
  try {
    if ('model' in data) {
      returnFrame = data.returnFrame
      detector = await HandLandmarker.createFromOptions(
        {
          wasmLoaderPath: new URL(loader, self.location.href).href,
          wasmBinaryPath: new URL(binary, self.location.href).href,
        },
        {
          baseOptions: { modelAssetPath: data.model, delegate: data.delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        },
      )
      self.postMessage('ready')
    } else {
      const result = detector.detectForVideo(data, performance.now())
      // Send the exact image back with its landmarks. Transferring the bitmap
      // keeps just one frame in flight and avoids a second camera read.
      if (returnFrame) self.postMessage({ hands: result.landmarks, frame: data }, { transfer: [data] })
      else self.postMessage({ hands: result.landmarks })
    }
  } catch (error) {
    console.warn('MediaPipe', error)
    self.postMessage('failed')
  } finally {
    if (!('model' in data)) data.close()
  }
}
