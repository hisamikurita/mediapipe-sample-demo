import * as T from 'three'
import { Tail } from '../tail.ts'
import type { Body } from '../collision.ts'

// Deform the original Blender tube. Draco can reorder or split its vertices,
// so bind each vertex to a cross section once, using its rest position.
export class TailRig {
  private model: Tail
  private cord: T.BufferGeometry
  private original: T.BufferGeometry
  private heart: T.Object3D
  private sections: number[]
  private centers: T.Vector3[]
  private rotations: T.Quaternion[]
  private offsets: T.CatmullRomCurve3
  private v = new T.Vector3()
  private w = new T.Vector3()

  constructor(cord: T.Mesh, heart: T.Object3D, tandem: boolean) {
    this.model = new Tail(tandem)
    this.heart = heart
    const { rings, rest } = this.model
    this.original = cord.geometry
    // Each player and rival needs a separate mutable position/normal buffer.
    this.cord = cord.geometry = this.original.clone()
    for (const attr of [this.cord.attributes.position, this.cord.attributes.normal]) {
      if (attr instanceof T.BufferAttribute) attr.setUsage(T.DynamicDrawUsage)
    }
    this.cord.computeBoundingSphere()
    this.cord.boundingSphere!.radius += 0.5
    this.centers = rings.map((p) => p.clone())
    this.rotations = rings.map(() => new T.Quaternion())
    this.offsets = new T.CatmullRomCurve3(rest.slice(0, -1).map(() => new T.Vector3()), false, 'catmullrom')
    this.sections = Array.from({ length: this.original.attributes.position.count }, (_, i) => {
      this.v.fromBufferAttribute(this.original.attributes.position, i)
      let nearest = 0
      for (let j = 1; j < rings.length; j++) {
        if (this.v.distanceToSquared(rings[j]) < this.v.distanceToSquared(rings[nearest])) nearest = j
      }
      return nearest
    })
  }

  reset() {
    this.model.reset()
  }

  update(time: number, body: Body, revs: number, motion: boolean) {
    if (motion) this.model.advance(time, body, revs)
    else this.model.reset()
    const { points, rest, rings } = this.model
    const knot = points.length - 2
    // Swing the rigid heart around the moving knot, not around the seat.
    this.v.subVectors(rest[knot + 1], rest[knot]).normalize()
    this.w.subVectors(points[knot + 1], points[knot]).normalize()
    this.heart.quaternion.setFromUnitVectors(this.v, this.w)
    this.heart.position.copy(rest[knot]).applyQuaternion(this.heart.quaternion).negate().add(points[knot])

    for (let i = 0; i <= knot; i++) this.offsets.points[i].subVectors(points[i], rest[i])
    const last = rings.length - 1
    for (let i = 0; i <= last; i++) this.offsets.getPoint(i / last, this.centers[i]).add(rings[i])
    for (let i = 0; i <= last; i++) {
      const a = Math.max(0, i - 1), b = Math.min(last, i + 1)
      this.v.subVectors(rings[b], rings[a]).normalize()
      this.w.subVectors(this.centers[b], this.centers[a]).normalize()
      this.rotations[i].setFromUnitVectors(this.v, this.w)
    }
    const { position, normal } = this.cord.attributes
    for (let i = 0; i < this.sections.length; i++) {
      const j = this.sections[i]
      const rot = this.rotations[j]
      const v = this.v.fromBufferAttribute(this.original.attributes.position, i)
      v.sub(rings[j]).applyQuaternion(rot).add(this.centers[j])
      position.setXYZ(i, v.x, v.y, v.z)
      v.fromBufferAttribute(this.original.attributes.normal, i).applyQuaternion(rot)
      normal.setXYZ(i, v.x, v.y, v.z)
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}
