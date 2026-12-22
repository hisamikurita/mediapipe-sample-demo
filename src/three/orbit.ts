import * as T from 'three'
import { inOrbit, roadEdgeAt } from '../track'
import { field, noise } from './noise'
import { point } from './course'
import { tide, shoreline } from './water'

// All geometry, including the skydome and the two atmospheric shells, comes
// from orbit.blend. The dome is centred on the camera, the beacons on the road.
const surfaces: Record<string, string> = {
  Night: `
    vec3 d = normalize(local);
    float n = billow(d * 5.7 + .91);
    float dust = billow(d*18. + n * 2.);
    float belt = exp(-7.*abs(d.y-.33*d.x-.13+.4*(n-.5)));
    vec3 night = mix(vec3(.001,.003,.018), vec3(.009,.021,.096),n);
    vec3 gas = mix(vec3(.16,.047,.35),vec3(.013,.23,.69),smoothstep(.3,.7,n));
    c = night + gas * belt * pow(dust,2.) * 1.75;
    vec2 sky = d.xy / max(.15,abs(d.z));
    for(int j=0;j<3;j++) {
      float f = float(j);
      vec2 p = sky*(66.+f*116.);
      vec2 cell = floor(p);
      vec3 rand = fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973)+f);
      rand += dot(rand,rand.yzx+33.33);
      rand = fract((rand.xxy + rand.yzz) * rand.zyx);
      vec2 v = (fract(p)-.15-.7*rand.xy)/(1.+f*1.5);
      float intensity = pow(rand.z,41.) * (1.+.15*sin(time*2.+rand.y*80.));
      float bright = .00128/(.00049+dot(v,v));
      c += mix(vec3(.4,.65,1.),vec3(1.,.82,.58),rand.y)*bright*intensity;
    }
  `,
  Earth: `
    vec3 d = normalize(local);
    float facing = max(0.,dot(eye,d));
    vec3 sun = normalize(vec3(-.83,.46,.29));
    float noon = smoothstep(-.22,.35,dot(d,sun));
    vec3 p = d*17. + vec3(time*.025,0.,0.);
    float continent = billow(p+3.*billow(p*.36));
    float wind = billow(p*1.83-9.);
    float swirl = billow(4.*p + vec3(3.1*wind,-wind,wind));
    float cloud = smoothstep(.455,.72,swirl*.62 + wind*.38);
    vec3 ocean = mix(vec3(.002,.035,.24),vec3(.035,.48,.68),smoothstep(.49,.59,continent));
    ocean = mix(ocean,vec3(.09,.32,.32),smoothstep(.58,.6,continent));
    float street = smoothstep(.66,.86,eddy(p*17.)) * smoothstep(.49,.57,continent);
    c = mix(ocean,vec3(.85,.93,1.),cloud) * (.045+noon);
    c += vec3(1.5,.7,.26)*street*(1.-noon)*(1.-cloud);
    c += vec3(.046,.35,1.2)*pow(1.-facing,3.4);
    c += vec3(.74,1.4,1.9)*pow(1.-facing,12.);
  `,
  Dawn: `
    float rim = abs(dot(eye,normalize(local)));
    float strength = smoothstep(.0,.205,rim);
    c = mix(vec3(.02,.18,.94),vec3(.22,.96,1.55),strength);
    alpha *= strength*strength*.86;
  `,
  Luna: `
    vec3 d = normalize(local);
    float lit = max(0.,dot(normalize(face),normalize(vec3(.84,.44,-.26))));
    float dust = billow(9.*d);
    c = vec3(.075,.048,.13)*dust + vec3(1.48,.92,.66)*pow(lit,.7)*(.32+dust);
    c += vec3(.34,.25,.27)*pow(1.-max(0.,dot(d,eye)),4.);
  `,
}

function celestial(name: string, opacity: T.IUniform<number>) {
  return new T.ShaderMaterial({
    uniforms: { field, time: tide, opacity },
    // Blend the sky before drawing any road geometry, including when MSAA is off.
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
    depthTest: false, depthWrite: false,
    side: name === 'Night' ? T.BackSide : T.FrontSide,
    vertexShader: `
      varying vec3 local, face, look;
      void main() {
        local = position;
        face = normal;
        look = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz - position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: noise + `
      varying vec3 local, face, look;
      uniform float time, opacity;
      void main(){
        vec3 eye = normalize(look), c;
        float alpha = opacity;
        ${surfaces[name]}
        gl_FragColor = vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  })
}

export function orbitalRoad(shader: T.WebGLProgramParametersWithUniforms) {
  shoreline(shader, `
    float across = abs(waterline.y), s = waterline.x;
    float rib = abs(fract(s*.25)-.5);
    float edge = pow(smoothstep(2.,waterline.w+.1,across),3.);
    float seam = smoothstep(.461,.492,rib);
    float line = 1. - smoothstep(.012,.05,abs(across-waterline.w*.65));
    float sweep = pow(.5+.5*sin(s*.12-tide*4.),6.);
    outgoingLight *= (.50 + .17*edge) * (1.-.41*seam);
    outgoingLight += vec3(.013,.10,.26)*(line + edge*(1.+.62*sweep));
    outgoingLight += vec3(.035,.26,.52) * edge * (1.-smoothstep(.01,.042,rib));
  `)
}

// Keep the baked split, lane markings and turbo pads, replacing the four
// asphalt sections in orbit before batching.
export function installOrbit(harbour: T.Group, kit: T.Group) {
  for (const child of [...harbour.children]) {
    const name = child.name
    const deck = /^Causeway_(\d+)/.exec(name)
    if (deck && inOrbit(Number(deck[1]))) child.removeFromParent()
  }
  for (const mesh of [...kit.children]) {
    if (/^(Causeway|Guidance)_/.test(mesh.name)) harbour.add(mesh)
  }
}

const stations = [447, 564, 681, 794]

export class Orbit {
  readonly group = new T.Group()
  private sky: T.Object3D
  private earth: T.Object3D
  private opacity = { value: 0 }
  private stations: T.Mesh[] = []
  private stones: T.InstancedMesh[] = []
  private transform = new T.Object3D()
  private bay: T.Mesh<T.BufferGeometry,T.Material>

  constructor(kit: T.Group, harbour: T.Group) {
    this.bay = harbour.getObjectByName('Bay') as T.Mesh<T.BufferGeometry,T.Material>
    this.bay.renderOrder = -18
    this.bay.material.transparent = true
    this.bay.material.depthWrite = false
    this.sky = kit.getObjectByName('Celestial')!
    for (const node of this.sky.children) {
      if (!(node instanceof T.Mesh)) continue
      const name = node.material.name
      node.material = celestial(name, this.opacity)
      node.renderOrder = -15 + ['Night', 'Luna', 'Dawn', 'Earth'].indexOf(name)
    }
    this.earth = this.sky.getObjectByName('Earth')!
    this.group.add(this.sky)
    harbour.getObjectByName('Sky')!.traverse(child => { child.renderOrder = -22 })
    const probe = kit.getObjectByName('Relay_station') as T.Mesh
    const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .37, roughness: .3, side: T.DoubleSide })
    probe.material = metal
    for (let i = 0; i < stations.length; i++) {
      const station = probe.clone()
      this.stations.push(station)
      this.group.add(station)
    }
    for (let i = 0; i < 3; i++) {
      const rock = kit.getObjectByName('Meteor_' + i) as T.Mesh
      const stones = new T.InstancedMesh(rock.geometry, new T.MeshLambertMaterial({ vertexColors: true }), 22)
      stones.frustumCulled = false
      stones.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.group.add(stones)
      this.stones.push(stones)
    }
    this.group.visible = false
  }

  update(camera: T.Camera, s: number, weight: number, view: number, time: number) {
    this.group.visible = weight > 0
    this.bay.visible = weight < .78
    this.bay.material.opacity = 1 - T.MathUtils.smoothstep(weight, .12, .78)
    if (!this.group.visible) return
    this.opacity.value = weight
    this.sky.position.copy(camera.position)
    this.sky.rotation.y = camera.rotation.y * .86 + .036 * Math.sin((s-500)/126)
    this.sky.rotation.z = -.12 + (s-500)*.00029
    this.earth.rotation.y = time*.013
    const appear = T.MathUtils.smoothstep(weight, 0, .21)
    for (const [i, satellite] of this.stations.entries()) {
      const station = stations[i]
      const side = i%2 ? 1 : -1
      const gap = station-s
      satellite.visible = gap > -18 && gap < view
      if (!satellite.visible) continue
      const t = time*.69 + 2*i
      satellite.scale.setScalar(appear * T.MathUtils.smoothstep(view - gap, 0, 24))
      satellite.position.copy(point(station, side*(roadEdgeAt(station) + (i ? 8 : 6)), 6.2 + 1.1*Math.sin(t)))
      satellite.rotation.set(.08+.16*Math.cos(t), -.52*side+.13*Math.sin(t), side*.37+.23*Math.sin(.7*t))
    }
    const tmp = this.transform
    for (const [i, cloud] of this.stones.entries()) {
      cloud.count = 0
      for (let j=0; j<22; j++) {
        const k = j*3+i
        const q = 382+k*6.7
        if (q-s < -24 || q-s > view) continue
        const theta = k*2.39996 + .097*time
        const side = k%2 ? 1 : -1
        const x = side * (18+12*(1+Math.sin(theta)))
        tmp.position.copy(point(q, x, -4 + 17*Math.cos(theta*1.34)))
        tmp.rotation.set(k+.24*time, 3*j, -.19*time)
        const size = (.5 + (k*37 % 11)*.285) * appear * T.MathUtils.smoothstep(view - q + s, 0, 32)
        tmp.scale.set(size, size*.72, size*.89)
        tmp.updateMatrix()
        cloud.setMatrixAt(cloud.count++,tmp.matrix)
      }
      cloud.instanceMatrix.needsUpdate = true
    }
  }
}
