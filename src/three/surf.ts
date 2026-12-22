import { Group, type Object3D } from 'three'
import type { surfBalance } from '../motion.ts'

type Balance = ReturnType<typeof surfBalance>

// The driving pose reaches forward along local -Z. Draw the paws closer
// to the shoulders before opening the arms to balance on the board.
export function posePaw(arm: Object3D, ride: number, steer: number, release: number, pose?: Balance) {
  const side = Math.sign(arm.position.x)
  const loose = release * (1 - ride)
  arm.scale.z = 1 - .37 * ride
  const lift = side * (.09 + (pose?.lift ?? 0)) + steer * .19 + (pose?.reach ?? 0)
  arm.rotation.set(.31 * loose, -side * (.18 * loose + 1.28 * ride) + ride * (pose?.twist ?? 0), ride * lift, 'ZXY')
}

// The two complete silhouettes exchange visibility on the waterline.
export class SurfRig {
  private foil: Object3D
  private wake: Object3D
  private pulse: Object3D
  private hips = new Group()
  private hipY: number
  private switchMode: ((ride: number) => void)[] = []
  private previous = 0

  constructor(root: Object3D, board: Object3D) {
    const frame = root.getObjectByName('Lean') ?? root
    const suspension = frame.getObjectByName('Suspension')!
    const saddle = suspension.getObjectByName('Rider') ?? suspension
    const roadOnly = (node: Object3D) => this.switchMode.push(ride => { node.visible = !ride })
    for (const node of frame.children) {
      if (node !== suspension && node.name !== 'Boost' && node.name !== 'Contact') roadOnly(node)
    }
    for (const node of suspension.children) {
      if (!['Rider', 'Passenger', 'Patchy', 'PatchyGrip'].includes(node.name)) roadOnly(node)
    }
    for (const node of saddle.getObjectByName('PatchyGrip')?.children ?? []) {
      if (node.name !== 'Patchy_paws') roadOnly(node)
    }
    const shadow = root.getObjectByName('Contact')!
    const beam = shadow.scale.x
    this.switchMode.push(ride => { shadow.scale.x = beam + (.52 - beam) * ride })
    const passenger = suspension.getObjectByName('Passenger')
    if (passenger) {
      const rest = passenger.position.y
      this.switchMode.push(ride => { passenger.position.y = rest - .58 * ride })
    }
    const tail = saddle.getObjectByName('PatchyTail')
    if (tail && frame === root) {
      const z = tail.position.z
      this.switchMode.push(ride => { tail.position.z = z + (.32 - z) * ride })
    }
    this.foil = board.clone()
    this.foil.visible = false
    // Share banking and suspension motion so both soles stay on the deck.
    suspension.add(this.foil)
    this.wake = this.foil.getObjectByName('Wake')!
    this.pulse = this.foil.getObjectByName('Pulse')!
    const feet = this.foil.getObjectByName('Stance')!
    const rider = saddle.getObjectByName('Patchy')!
    const seated = rider.getObjectByName('SeatedFeet')!
    const drop = seated.position.y - feet.position.y
    // Keep the feet outside the moving upper body. Preserve the Blender
    // origin of the steering column, head and tail inside the hip joint.
    const upper = new Group()
    this.hipY = seated.position.y
    this.hips.position.copy(seated.position)
    upper.position.copy(seated.position).negate()
    upper.add(...rider.children.filter(child => child !== seated))
    this.hips.add(upper)
    rider.add(this.hips)
    rider.add(feet)
    feet.position.copy(seated.position)
    feet.visible = false
    upper.add(saddle.getObjectByName('PatchyGrip')!)
    const seatHeight = saddle === suspension ? 0 : saddle.position.y
    this.switchMode.push(ride => {
      rider.position.y = -(drop + seatHeight) * ride
      seated.visible = !ride
      feet.visible = !!ride
    })
  }

  update(ride: number, steer: number, time: number, turbo: number, pose?: Balance, carve = ride) {
    if (!ride && !this.previous) return
    if (ride !== this.previous) {
      this.previous = ride
      for (const move of this.switchMode) move(ride)
      this.foil.visible = !!ride
    }
    this.hips.position.y = this.hipY - (pose?.crouch ?? 0) * carve
    this.hips.rotation.set((pose?.pitch ?? 0) * carve, (pose?.twist ?? 0) * carve, (pose?.roll ?? 0) * carve, 'ZXY')
    this.pulse.scale.z = (.88 + .16 * Math.sin(time * 32)) * (turbo ? 1.8 : 1)
    const spray = 1 + ride * ((pose?.spray ?? 1) - 1)
    this.wake.scale.set(1 + .06 * Math.sin(time * 15), spray * (.94 + .19 * Math.sin(time * 21)), 1 + .07 * Math.cos(time * 18))
    this.wake.rotation.y = steer * .27
  }
}
