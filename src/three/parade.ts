import * as T from 'three'
import { point } from './course'
import { roadAngles } from '../track'
import type { VictoryRun } from '../victory'

const ease = T.MathUtils.smoothstep

export class Parade {
  readonly hearts: T.InstancedMesh
  private paper = new T.Object3D()
  private focus = new T.Vector3()
  constructor(crew: T.Group) {
    const template = crew.getObjectByName('Paper_heart') as T.Mesh
    this.hearts = new T.InstancedMesh(template.geometry, template.material, 96)
    this.hearts.frustumCulled = false
    this.hearts.visible = false
    const palette = [0x096fca, 0xffffff, 0x76b7ed, 0xff7669, 0xffaba3]
    for (let i = 0; i < this.hearts.count; i++)
      this.hearts.setColorAt(i, new T.Color(palette[i % palette.length]))
  }

  follow(run: VictoryRun, camera: T.PerspectiveCamera, motion: boolean) {
    const { seconds: t, distance: s, x } = run
    const reveal = motion ? ease(t, .06, 3.81) : 1
    const pan = motion ? ease(t, .18, 1.48) : 1
    const { yaw } = roadAngles(s, x)
    const angle = yaw + reveal * 2.29
    const radius = 9.5 - reveal * 3.93
    const target = point(s, x, 1.15)
    camera.getWorldDirection(this.focus).multiplyScalar(8).add(camera.position)
    this.focus.lerp(target, pan)
    const pos = point(s, x, 1.82 + .11 * Math.cos(t * .56))
    pos.x += Math.sin(angle) * radius
    pos.z += Math.cos(angle) * radius
    camera.position.lerp(pos, pan)
    camera.lookAt(this.focus)
    camera.fov = T.MathUtils.lerp(camera.fov, 43, reveal)
    const shift = camera.aspect >= 1.15 ? .196 : .1
    camera.setViewOffset(camera.aspect, 1, -shift * camera.aspect * pan, 0, camera.aspect, 1)
    this.hearts.visible = motion
    if (!motion) return
    this.hearts.position.copy(target)
    // Flutter and tumble at different rates. Recycle above the frame.
    const paper = this.paper
    for (let i = 0; i < this.hearts.count; i++) {
      const age = (i * .618 + t * (.28 + .04 * Math.cos(7*i))) % 1
      const a = t * 3.1 + i * 15
      const side = i % 2 ? 1 : -1
      paper.position.set(side * (1.24 + 4.76 * (i * .387 % 1)) + .55 * Math.sin(a),
        5.8 - 7 * age + .16 * Math.cos(a),
        -5 + 12 * age + 3 * Math.sin(i * 4.2))
      paper.rotation.set(a * .63, i + t * 1.8, Math.sin(a * .67))
      paper.scale.setScalar((1.15 + .42 * Math.cos(i)) * ease(t, .1, .61) * (1 - ease(age, .81, 1)))
      paper.updateMatrix()
      this.hearts.setMatrixAt(i, paper.matrix)
    }
    this.hearts.instanceMatrix.needsUpdate = true
  }
}
