import type { Mesh, Object3D } from 'three'
import { freePalm, type Grips, type PalmPositions } from '../gesture.ts'

// Both hands share the same continuous Blender mesh. Each instance has its
// own weights, so the thumb and the heel curl with that palm alone.
export function bindPaws(control: Object3D) {
  const bike = control.name === 'BikeController'
  const hands = ['L', 'R'].map((label, i) => {
    const side = i * 2 - 1
    const hand = control.getObjectByName('DriverPaw' + label) as Mesh
    const anchor = hand.position.clone()
    const ink = hand.getObjectByName('PalmPrint' + label) as Mesh
    const weights = hand.morphTargetInfluences!
    const { Uncurl, Release } = hand.morphTargetDictionary!
    ink.morphTargetInfluences = weights
    hand.scale.set(side, 1, 1)
    const rest = bike ? 0 : -side * (Math.PI / 2 - 0.31)
    return (open: number, turn: number, palms?: PalmPositions) => {
      hand.visible = !palms || !!palms[i] || open < 0.98
      weights[Uncurl] = 1 - Math.abs(2 * open - 1)
      weights[Release] = Math.max(0, 2 * open - 1)
      ink.visible = open > 0.5
      hand.rotation.set(0, 0, rest * (1 - open) - turn * open)
      hand.position.copy(anchor)
      if (open <= 0) return
      // Keep a released paw upright in screen space, independent of steering.
      const { x, y } = freePalm(bike, side, palms?.[i])
      const c = Math.cos(turn), s = Math.sin(turn)
      hand.position.x += (x * c + y * s - anchor.x) * open
      hand.position.y += (y * c - x * s - anchor.y) * open
      hand.position.z += 0.1 * (open + Math.sin(Math.PI * open))
    }
  })
  return (grips: Grips, palms?: PalmPositions) => {
    hands[0](1 - grips[0], control.rotation.z, palms)
    hands[1](1 - grips[1], control.rotation.z, palms)
  }
}
