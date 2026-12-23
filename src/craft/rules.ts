import type { Point } from '../hands.ts'

export type Curve = [Point, Point, Point, Point]
export type Color = { l: number; h: number }

function trace([a, b, c, d]: Curve) {
  return Array.from({ length: 49 }, (_, i) => {
    const t = i / 48,
      u = 1 - t
    const mix = (k: 'x' | 'y') =>
      u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]
    return { x: mix('x'), y: mix('y') }
  })
}

function toSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)
  const k = Math.max(0, Math.min(1, t))
  return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy)
}

// Mean gap in both directions: a short curve lying on part of the target is not a match.
export function curveMatch(one: Curve, two: Curve) {
  const p = trace(one),
    q = trace(two)
  const gap = (from: Point[], to: Point[]) =>
    from.reduce(
      (sum, point) =>
        sum + Math.min(...to.slice(1).map((end, i) => toSegment(point, to[i], end))),
      0,
    ) / from.length
  return Math.max(0, 100 - (gap(p, q) + gap(q, p)) / 2)
}

// A fixed, muted chroma keeps every hue inside sRGB and leaves two axes to judge.
const chroma = 0.09
export const pick = (x: number, y: number): Color => ({ l: 0.82 - y * 0.3, h: x * 360 })
export const css = ({ l, h }: Color) => `oklch(${l} ${chroma} ${h})`
// Signed shortest way round the hue circle.
export const hueGap = (from: Color, to: Color) => ((((to.h - from.h) % 360) + 540) % 360) - 180

// Oklab distance, so a point lost means about the same visible error for any hue.
export function colorMatch(a: Color, b: Color) {
  const hue = 2 * chroma * Math.sin((Math.abs(hueGap(a, b)) * Math.PI) / 360)
  return Math.max(0, 100 - 500 * Math.hypot(a.l - b.l, hue))
}

// Test the whole path since the last frame, so a fast swipe cannot jump over a card.
export function swept(from: Point, to: Point, box: Point & { w: number; h: number }) {
  let start = 0,
    end = 1
  for (const [k, half] of [['x', box.w / 2], ['y', box.h / 2]] as const) {
    const d = to[k] - from[k],
      low = box[k] - half - from[k],
      high = box[k] + half - from[k]
    if (d === 0) {
      if (low > 0 || high < 0) return false
      continue
    }
    start = Math.max(start, Math.min(low / d, high / d))
    end = Math.min(end, Math.max(low / d, high / d))
  }
  return start <= end
}

export type Need = 0 | 1 | 'both' | 'any'

// Records the touch. A two-hand card falls only when both hands land within half a second.
export function struck(need: Need, hand: 0 | 1, touched: [number, number], now: number) {
  touched[hand] = now
  return need === 'both' ? now - touched[1 - hand] <= 0.5 : need === 'any' || need === hand
}

export function fileName(misses: number) {
  const steps = ['logo_final', '_v2', '_修正', '_最終', '_本当に最終']
  const extra = misses - steps.length + 1
  return steps.slice(0, misses + 1).join('') + (extra > 0 ? `(${extra})` : '') + '.ai'
}
