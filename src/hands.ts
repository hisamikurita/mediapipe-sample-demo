export type Point = { x: number; y: number; z?: number }

function palm(points: Point[], aspect: number) {
  let x = 0,
    y = 0
  for (const i of [0, 5, 9, 13, 17]) {
    x += points[i].x
    y += points[i].y
  }
  const span = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const thumb = points[4],
    index = points[8]
  return {
    x: 1 - x / 5,
    y: y / 5,
    tip: { x: 1 - (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 },
    // Thumb-to-index gap relative to the palm, so distance from the camera cancels out.
    pinch: span(thumb, index) / Math.max(1e-6, span(points[0], points[9])),
  }
}

// Mirrored camera coordinates, independent of MediaPipe's hand ordering.
export function handPose(hands: Point[][], aspect: number) {
  const points = hands
    .filter(
      (hand) =>
        hand.length >= 21 &&
        hand.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z ?? 0)),
    )
    .map((hand) => palm(hand, aspect))
    .sort((a, b) => a.x - b.x)
  const [left, right] = points
  if (!right || right.x - left.x < 0.14) return { points, aspect, angle: null }
  return { points, aspect, angle: Math.atan2(right.y - left.y, (right.x - left.x) * aspect) }
}
