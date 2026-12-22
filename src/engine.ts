import { twoWheels, type Vehicle } from './vehicles.ts'

// Normalised revs shared by the sound, the suspension and the tail.
export function blip(seconds: number) {
  if (seconds < 0) return 0
  return (1 - Math.exp(-seconds * 14)) * Math.exp(-Math.max(0, seconds - 0.22) * 4.4)
}

export function idleRevs(t: number) {
  const phase = t % 5.4
  return 0.11 + 0.54 * blip(phase) + 0.4 * blip(phase - 0.79)
}

export function raceRevs(speed: number, boost: number, countdown: number) {
  if (countdown > 0) {
    const t = 3 - countdown
    return 0.13 + 0.47 * blip(t) + 0.57 * blip(t - 1) + 0.7 * blip(t - 2) + 0.6 * blip(t - 2.65)
  }
  // Close ratios at high speed. Revs drop on each upshift.
  const gear = speed < 15 ? 0 : speed < 28 ? 1 : speed < 40 ? 2 : 3
  const low = [0, 15, 28, 40][gear]
  const high = [15, 28, 40, 73][gear]
  return Math.min(1, (gear ? 0.42 : 0.26) + 0.4 * (speed - low) / (high - low) + (boost ? 0.2 : 0))
}

export function firingRate(id: Vehicle, revs: number) {
  if (twoWheels(id)) return 39 + revs * (id === 'bike' ? 117 : 99)
  return id === 'buggy' ? 25 + revs * 76 : 30 + revs * 86
}
