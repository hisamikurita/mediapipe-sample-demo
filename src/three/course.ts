import { Vector3 } from 'three'
import { bank, center, deck, heading, height } from '../track.ts'

// Select the fork using the rider's lane. A camera offset can cross the
// centre line without changing the deck or inheriting the other deck's rise.
export function point(s: number, x = 0, y = 0, lateral = 0) {
  const a = heading(s)
  const lane = deck(s, x)
  const offset = lane.offset + lateral
  return new Vector3(center(s) + offset * Math.cos(a), height(s) + y + lane.rise + offset * bank(s), -s - offset * Math.sin(a))
}
