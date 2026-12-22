import * as T from 'three'
import type { Race } from '../race'
import { features, featureX, iceAngle, rebound, shardCount, shardPose, shatterDuration, type ObstacleHit } from '../stage'
import { bank, heading, grade } from '../track'
import { point } from './course'
import { lift, tide } from './water'

// Clones of the Blender props also seen along the walls. Only the low,
// lane-bound copies participate in the race simulation.
export class StageObjects {
  readonly group = new T.Group()
  private props: T.Mesh<T.BufferGeometry, T.Material>[]
  private clock = { value: 0 }

  private splinters: T.InstancedMesh
  private chip = new T.Object3D()

  constructor(root: T.Group, orbit: T.Group) {
    const shard = orbit.getObjectByName('Ice_chip') as T.Mesh
    this.splinters = new T.InstancedMesh(shard.geometry,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), shardCount)
    this.splinters.frustumCulled = false
    this.splinters.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.splinters.visible = false
    this.group.add(this.splinters)
    const source = (prefix: string) => root.children.find(m => m.name.startsWith(prefix)) as T.Mesh<T.BufferGeometry, T.Material>
    const hoop = source('Orbit_'), rim = source('Peach_orbit_')
    const ball = source('Beach_ball'), cube = source('Ice')
    const gate = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true })
    const clock = this.clock
    gate.onBeforeCompile = shader => {
      shader.uniforms.time = clock
      shader.vertexShader = 'varying vec3 local;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nlocal = position;')
      shader.fragmentShader = 'varying vec3 local; uniform float time;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
        float phase = atan(local.y, local.x) * 10. + time * 5.;
        float edge = smoothstep(.79,1.04,length(local.xy));
        vec3 light = mix(vec3(.03,1.6,1.45),vec3(.006,.29,1.),edge);
        outgoingLight = mix(light, vec3(2.), smoothstep(.44,.57,cos(phase)));
        #include <opaque_fragment>
      `)
    }
    this.props = features.map(item => {
      const template = item.kind === 'ring' ? hoop : item.kind === 'ice' ? cube : ball
      const material = item.kind === 'ring' ? gate : template.material.clone()
      const mesh = new T.Mesh(template.geometry, material)
      if (item.kind === 'ring') {
        mesh.scale.setScalar(item.radius / .91)
        const halo = new T.Mesh(rim.geometry, new T.MeshBasicMaterial({ color: 0x72fff9, transparent: true }))
        halo.scale.setScalar(.126)
        mesh.add(halo)
      } else {
        material.transparent = true
        material.depthWrite = true
        mesh.scale.setScalar(item.kind === 'ice' ? item.radius / .865 : item.radius)
        mesh.castShadow = true
      }
      this.group.add(mesh)
      return mesh
    })
    this.group.visible = false
  }

  private shatter(hit: ObstacleHit, age: number) {
    const shard = this.chip
    this.splinters.visible = true
    for (let i = 0; i < this.splinters.count; i++) {
      const { s, x, height, spin, tumble, size } = shardPose(hit, age, i)
      shard.position.copy(point(s, x, height))
      shard.rotation.set(spin, tumble, -age * 13)
      shard.scale.set(size, size*.57, size*1.35)
      shard.updateMatrix()
      this.splinters.setMatrixAt(i, shard.matrix)
    }
    this.splinters.instanceMatrix.needsUpdate = true
  }

  update(race: Race, view: number, motion: boolean) {
    const { distance: s, elapsed: time, obstacleHit: hit } = race
    this.splinters.visible = false
    this.group.visible = true
    this.clock.value = tide.value
    for (let i = 0; i < features.length; i++) {
      const item = features[i], mesh = this.props[i]
      if (hit && hit.feature === item) {
        const age = time - hit.time
        mesh.visible = false
        if (!motion) continue
        if (item.kind === 'ice') {
          if (age < shatterDuration) this.shatter(hit, age)
        } else if (age < .82) {
          const flight = rebound(hit, age)
          const squash = Math.max(0,1 - age * 8)
          mesh.visible = true
          mesh.material.opacity = 1 - T.MathUtils.smoothstep(age, .5, .82)
          mesh.position.copy(point(flight.s,flight.x,flight.rise + item.radius*.78 + lift(item.s,hit.x,hit.time)))
          mesh.scale.set(1+.15*squash,1-.32*squash,1+.12*squash).multiplyScalar(item.radius)
          mesh.rotation.set(hit.time*.68 + age*8,age*6,-hit.x/item.radius-hit.side*age*11)
        }
        continue
      }
      const gap = item.s - s
      mesh.visible = gap > (item.kind === 'ring' ? -7 : -2) && gap < view
      if (!mesh.visible) continue
      const x = featureX(item, time)
      const ball = item.kind === 'ball'
      const h = ball ? lift(item.s, x, tide.value) + item.radius * .78 :
        item.kind === 'ice' ? item.radius + .17 + .12 * Math.sin(tide.value * 3) : 1.33
      mesh.position.copy(point(item.s, x, h))
      mesh.rotation.set(grade(item.s), heading(item.s), Math.atan(bank(item.s)), 'YXZ')
      if (item.kind === 'ice') mesh.rotateY(iceAngle)
      if (ball) {
        mesh.scale.setScalar(item.radius)
        mesh.rotateZ(-x / item.radius)
        mesh.rotateX(tide.value * .68)
      }
      if (item.kind === 'ring') {
        // The chase camera passes through the opening after the vehicle.
        const halo = mesh.children[0] as T.Mesh<T.BufferGeometry, T.Material>
        halo.material.opacity = mesh.material.opacity = T.MathUtils.smoothstep(gap, -7, 0)
      } else mesh.material.opacity = T.MathUtils.smoothstep(gap, -2, 1)
    }
  }
}
