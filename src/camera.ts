import { paintControl } from './controller'
import { bikeGrip, cameraReach, type Grips, wheelGrip } from './gesture'
import type { Pose } from './hand-camera'
export { Camera, type Pose } from './hand-camera'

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
