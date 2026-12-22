import { bikeGrip, freePalm, wheelGrip, type Grips, type PalmPositions } from './gesture'

// Orthographic Blender model renders at 250 px/unit from art/render.mjs.
// Each side can use a different frame without drawing a seam across the hub.
const sprites = new Map<string, HTMLImageElement[]>()
function frames(bike: boolean) {
  const key = bike ? 'bars' : 'wheel'
  let images = sprites.get(key)
  if (!images) {
    images = ['-empty', '-loose', ''].map((suffix) => {
      const img = new Image()
      img.src = import.meta.env.BASE_URL + key + suffix + '.webp'
      return img
    })
    sprites.set(key, images)
  }
  return images
}

export function warmController(bike: boolean) {
  frames(bike)
}

export function paintControl(ctx: CanvasRenderingContext2D, bike: boolean, grips: Grips) {
  const set = frames(bike)
  for (const side of [0, 1]) {
    const img = set[Math.round(grips[side] * 2)]
    if (!img.naturalWidth) continue
    const w = img.naturalWidth / 2
    const h = img.naturalHeight
    ctx.drawImage(img, w * side, 0, w, h, (side - 1) * w / 250, -h / 500, w / 250, h / 250)
  }
}

let palm: HTMLImageElement | undefined
export function flatControl(
  canvas: HTMLCanvasElement, bike: boolean, turn: number, grips: Grips, palms?: PalmPositions,
) {
  canvas.classList.toggle('bars', bike)
  const width = bike ? 1300 : 1150
  if (canvas.width !== width) {
    canvas.width = width
    canvas.height = 720
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(250, 0, 0, 250, canvas.width / 2, canvas.height / 2)
  ctx.save()
  ctx.rotate(turn * (bike ? bikeGrip.angle : wheelGrip.angle))
  paintControl(ctx, bike, grips)
  ctx.restore()
  if (!palms) return
  if (!palm) {
    palm = new Image()
    palm.src = import.meta.env.BASE_URL + 'wheel-palm.webp'
  }
  if (!palm.naturalWidth) return
  for (const i of [0, 1]) {
    if (grips[i] >= 0.25 || !palms[i]) continue
    const side = i * 2 - 1
    const { x, y } = freePalm(bike, side, palms[i])
    ctx.save()
    ctx.translate(x, -y)
    ctx.scale(side, 1)
    ctx.drawImage(palm, -0.4, -0.4, 0.8, 0.8)
    ctx.restore()
  }
}
