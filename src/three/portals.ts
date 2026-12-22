import * as T from 'three'
import { bank, center, heading, height, roadEdgeAt, voyage } from '../track.ts'
import { point } from './course.ts'

import { stationOf, axleHeight } from './track-mesh.ts'
export { stationOf }

// Each section of a spiral revolves about its own centre line. A single
// rotation about the mesh origin would swing the ribbon through the road.
function bindRibbon(mesh: T.Mesh, clock: T.IUniform<number>) {
  const material = mesh.material = (mesh.material as T.Material).clone()
  const rate = { value: mesh.name.startsWith('Peach') ? -1.04 : .78 }
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.uniforms.rate = rate
    shader.vertexShader = `
      attribute vec4 axle;
      attribute float camber;
      uniform float clock, rate;
      vec3 revolve(vec3 v) {
        vec3 right = vec3(cos(axle.w), 0., -sin(axle.w));
        float u = dot(v, right);
        float angle = clock * rate;
        float c = cos(angle), s = sin(angle);
        vec2 p = mat2(c, s, -s, c) * vec2(u, v.y - camber * u);
        v += right * (p.x - u);
        v.y = p.y + camber * p.x;
        return v;
      }
    ` + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = revolve(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = axle.xyz + revolve(position - axle.xyz);')
  }
}

// A highlight runs around the rim and travels from one hoop to the next.
// The angle comes from the local mesh so linked copies share the shader.
function orbitLight(base: T.Material, clock: T.IUniform<number>) {
  const material = base.clone()
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = clock
    shader.vertexShader = 'varying vec3 hoop;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      #ifdef USE_INSTANCING
        hoop = vec3(position.xy, instanceMatrix[3].z);
      #else
        hoop = vec3(position.xy, modelMatrix[3].z);
      #endif
    `)
    shader.fragmentShader = 'uniform float clock; varying vec3 hoop;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float phase = atan(hoop.y, hoop.x) * 2. + hoop.z * .085 + clock * 3.8;
      float beam = .5 + .5 * cos(phase);
      outgoingLight *= .58 + .42 * beam;
      outgoingLight += vec3(.95, .95, .86) * pow(beam, 12.);
      #include <opaque_fragment>
    `)
  }
  return material
}

const { entry, sea, shore, exit } = voyage
const cycle = T.MathUtils.euclideanModulo
const ease = T.MathUtils.smoothstep

// Keep the original Blender silhouettes, colours and spacing. Props on
// different layers advance toward the driver at different speeds.
function flight(mesh: T.Mesh) {
  const { x, y, z } = mesh.position
  const home = stationOf(x, z)
  const warm = home < sea + 1
  const start = warm ? entry : shore
  const length = (warm ? sea : exit) - start
  const across = (x - center(home)) / Math.cos(heading(home))
  const up = y - height(home) - axleHeight - bank(home) * across
  const phase = Math.atan2(up, across)
  const radius = Math.hypot(up, across)
  const size = mesh.scale.x
  const speed = mesh.name.startsWith('Pearl') ? 8 : warm ? 17 : 23
  const spin = (warm ? 1 : -1) * (.63 + .35 * Math.sin(home))
  const initial = mesh.rotation.clone()
  return (s: number, view: number, time: number) => {
    const q = cycle(home - start - time * speed, length)
    const at = start + q
    if (at < s - 23 || at > s + view + 12) return false
    const angle = phase + time * (warm ? .63 : -.79) + .24 * Math.sin(time * 1.7 + home)
    const above = Math.sin(angle)
    // Come closer overhead, keeping the racing line and the chase camera clear.
    const r = roadEdgeAt(at) + 4.05 + (radius - 9.75) * .45 + .32 * Math.sin(time * 2 + home) - 3 * ease(above, .34, 1)
    mesh.position.copy(point(at, r * Math.cos(angle), axleHeight + r * above))
    mesh.rotation.set(initial.x + spin * time, initial.y + time * 1.17, initial.z - spin * time * .52)
    mesh.scale.setScalar(size * ease(Math.min(q, length - q), 0, 15))
    return true
  }
}

function bob(mesh: T.Mesh) {
  const ball = mesh.name.startsWith('Beach_ball')
  const { x, y, z } = mesh.position
  const initial = mesh.rotation.clone()
  return (s: number, view: number, time: number) => {
    if (-z < s - 24 || -z > s + view + 12) return false
    const phase = time * (ball ? 2.9 : .67) + z
    mesh.position.x = x + (ball ? .63 : 1.32) * Math.cos(phase * .5)
    mesh.position.y = y + (ball ? .86 : 1.13) * Math.sin(phase)
    mesh.rotation.y = initial.y + (ball ? time * 1.7 : .08 * Math.cos(phase))
    mesh.rotation.x = initial.x + (ball ? time * .93 : 0)
    return true
  }
}

// Animated objects can travel beyond their original 90 m neighbourhood.
// Batch them separately and upload only the transforms in sight.
export class SceneryMotion {
  readonly group = new T.Group()
  private clock = { value: 0 }
  private batches: { batch: T.InstancedMesh; items: { mesh: T.Mesh; move: ReturnType<typeof flight> }[] }[] = []

  constructor(root: T.Group) {
    const copies = new Map<T.BufferGeometry, T.Mesh[]>()
    let light: T.Material | undefined
    for (const obj of [...root.children]) {
      if (!(obj instanceof T.Mesh)) continue
      if (/^(Peach|Azure)_ribbons_/.test(obj.name)) bindRibbon(obj, this.clock)
      if (/^(Peach|Azure)_orbit_/.test(obj.name)) {
        light ??= orbitLight(obj.material, this.clock)
        obj.material = light
      }
      if (!/^(Orbit_|Lozenge_|Pearl_|Candy_|Ice|Beach_ball|Balloon)/.test(obj.name)) continue
      const list = copies.get(obj.geometry) ?? []
      list.push(obj)
      copies.set(obj.geometry, list)
      root.remove(obj)
    }
    for (const [geo, meshes] of copies) {
      const batch = new T.InstancedMesh(geo, meshes[0].material, meshes.length)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.frustumCulled = false
      batch.count = 0
      this.group.add(batch)
      const items = meshes.map(mesh => ({ mesh, move: /^(Beach_ball|Balloon)/.test(mesh.name) ? bob(mesh) : flight(mesh) }))
      this.batches.push({ batch, items })
    }
  }

  update(s: number, view: number, time: number) {
    this.clock.value = time
    for (const { batch, items } of this.batches) {
      batch.count = 0
      for (const { mesh, move } of items) {
        if (!move(s, view, time)) continue
        mesh.updateMatrix()
        batch.setMatrixAt(batch.count++, mesh.matrix)
      }
      batch.visible = batch.count > 0
      if (batch.visible) batch.instanceMatrix.needsUpdate = true
    }
  }
}
