import type { Object3D } from 'three'

// The feet pivot at the hips. Bounce, Head, ArmL/R and Tail are the original
// joints of the Blender dancer. Keep its proportions fixed through each pose.
export function bindDancer(part: (name: string) => Object3D) {
  const root = part('Dancer')
  const torso = part('Bounce')
  const head = part('Head')
  const tail = part('Tail')
  const limbs = ['L', 'R'].map((tag) => ({ foot: part('Foot' + tag), arm: part('Arm' + tag) }))

  function pose(beat: number, facing: number, left: number, right: number, turn = 0) {
    const stride = Math.PI * beat
    const sway = Math.sin(stride)
    const step = sway * sway
    const glance = Math.sin(stride * 0.5)
    const jump = Math.sin(turn * Math.PI) ** 2
    const spin = 2 * Math.PI * turn * turn * (3 - 2 * turn)
    root.rotation.y = facing + 0.19 * glance + spin
    // Lean over the planted foot. The shoulders lead, with the headphones
    // and heart following at different points of the beat.
    torso.position.set(-0.046 * sway, 0.415 + 0.036 * step, 0.022 * step)
    torso.rotation.set(0.046 * step, 0.17 * glance, 0.067 * sway)
    head.rotation.set(-0.11 * step, 0.35 * glance + 0.16 * (right - left), 0.08 * sway)
    tail.rotation.set(-0.16 * step, -0.31 * glance, -0.095 + 0.088 * sway - 0.31 * jump)
    for (const [i, { foot, arm }] of limbs.entries()) {
      const side = i ? 1 : -1
      const lift = Math.max(0, side * sway)
      const flash = i ? right : left
      // Reach towards the lens on the upbeat, then raise the matching paw on hit.
      const reach = Math.max(0, -side * glance)
      arm.rotation.set(
        -0.34 * reach - 0.23 * flash,
        -side * (0.36 * reach + 0.22 * flash),
        side * (0.08 + 0.32 * sway * side + 0.44 * flash + 0.47 * jump),
      )
      foot.position.set(side * (0.158 + 0.058 * lift), 0.19 + 0.093 * lift, 0.084 * lift)
      foot.rotation.set(-0.31 * lift, side * 0.22 * lift, side * 0.12 * lift)
    }
  }
  return { root, pose }
}
