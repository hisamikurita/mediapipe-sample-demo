import * as T from 'three'
import { finish, type Race } from '../race'
import { forkAt, startLine, voyage } from '../track'
import { heartFlight } from '../story'
import { point } from './course'
import type { Assets } from './assets'

// Reuse the enamel balloon and folded paper from the two Blender rigs.
// During the return journey the real tail, including its physics, takes over.
export class Relay {
  readonly group = new T.Group()
  private heart: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  private trail: T.InstancedMesh
  private paper = new T.Object3D()
  private knot = new T.Vector3()

  constructor(assets: Assets) {
    const model = assets.vehicles.racer.getObjectByName('Heart_balloon') as T.Mesh
    const paper = assets.crew.getObjectByName('Paper_heart') as T.Mesh
    this.heart = new T.Mesh(model.geometry.clone().center(), new T.MeshStandardMaterial({
      color: 0xff554c, emissive: 0xff382b, roughness: .24,
    }))
    this.trail = new T.InstancedMesh(paper.geometry, paper.material, 11)
    this.trail.frustumCulled = false
    for (let i = 0; i < this.trail.count; i++)
      this.trail.setColorAt(i, new T.Color([0xff7669, 0xffffff, 0xffaba3][i % 3]))
    this.group.add(this.heart, this.trail)
    this.group.visible = false
  }

  follow(race: Race, balloon: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>, camera: T.Camera, time: number, motion: boolean) {
    const { distance: s, x } = race
    const { gust, approach, join, launch, dock, fade } = heartFlight(s)
    const t = motion ? time : 0
    const held = join * (1 - launch)
    const calling = T.MathUtils.smoothstep(s, voyage.entry, voyage.entry + 62) * (1 - join)
    balloon.material.emissiveIntensity = (.62 * calling + held) * (.88 + .38 * Math.cos(t * 5.2))
    this.group.visible = fade > 0
    const drift = Math.sin(t * 2.3)
    const lead = startLine + 20 * gust - 27 * approach
    // Keep the light on the chosen deck, even when the fork is banked.
    const altitude = 3.8 + .46 * drift + .65 * gust - .94 * approach
    const sway = -2.85 + 1.9 * Math.sin(t * 1.44) * gust
    const air = point(s + lead, x * gust, altitude, sway)
    // The heart reaches a fork before the driver. Ease it sideways as
    // the lane is chosen instead of jumping between the two decks.
    if (forkAt(s + lead) && Math.abs(x) < .9) {
      const alpha = T.MathUtils.smoothstep(Math.abs(x), 0, .9)
      air.lerp(point(s + lead, 0, altitude, sway), 1 - alpha)
    }
    // The same empty socket appears at the finish. Peel away before
    // the driver passes under the opening arch.
    if (s < 16) {
      const drop = T.MathUtils.smoothstep(s, 0, 4)
      air.lerp(point(startLine - 1.4, 0, 6.08 - 3.1 * drop), 1 - T.MathUtils.smoothstep(s, 4, 16))
    }
    balloon.localToWorld(balloon.geometry.boundingBox!.getCenter(this.knot))
    const pos = this.group.position.copy(air).lerp(this.knot, join)
    if (launch > 0) {
      const gate = point(Math.min(s + 31, finish), 0, 5.2, -1.8)
      gate.lerp(point(finish - 1.14, 0, 6.08), dock)
      pos.lerp(gate, launch)
      pos.y += 1.48 * Math.sin(launch * Math.PI)
    }
    this.group.quaternion.copy(camera.quaternion)
    const size = (4.42 + 1.09 * gust - 2.48 * approach + 1.36 * launch) * (1 - held) * fade
    this.heart.visible = size > .01
    this.heart.scale.setScalar(size)
    this.heart.rotation.set(-.09, .24 * drift, .16 * Math.sin(t * 3))
    this.heart.material.emissiveIntensity = .32 + .16 * drift
    this.trail.visible = motion
    if (!motion) return
    const paper = this.paper
    for (let i = 0; i < this.trail.count; i++) {
      const u = (i / this.trail.count + t * .85 + 5) % 1
      const angle = i * 2.4 + t * 2.6
      const radius = (.3 + size * .18) * (.48 + u)
      paper.position.set(Math.cos(angle) * radius - u * held * .26,
        Math.sin(angle) * radius - u * launch, u * (1.02 * size + .4))
      paper.rotation.set(.62 * Math.sin(angle), angle, .6 * Math.cos(angle))
      paper.scale.setScalar((.78 + size * .42) * Math.sin(Math.PI * u) * fade)
      paper.updateMatrix()
      this.trail.setMatrixAt(i, paper.matrix)
    }
    this.trail.instanceMatrix.needsUpdate = true
  }
}
