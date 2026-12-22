import * as T from 'three'
import type { Vehicle } from '../vehicles'
import { field, noise } from './noise'

// Offset from the Boost pivot to each outlet on the Blender models.
const pipes: Record<Vehicle, number> = { racer: .617, buggy: .415, bike: .335, tandem: .335 }

export class Exhaust {
  readonly plume = new T.Group()
  private uniforms = { field, time: { value: 0 }, throttle: { value: 0 }, speed: { value: 0 } }

  constructor() {
    // This box only bounds the integration interval. All visible density
    // comes from the air column, sampled along each viewing ray.
    const bounds = new T.BoxGeometry(1.12, 1.34, 3.65).translate(0, .41, 1.825)
    for (const side of [-1, 1]) {
      const vapor = new T.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { ...this.uniforms, phase: { value: side * 17 } },
        vertexShader: `
          varying vec3 eye, entry;
          void main() {
            eye = (inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
            entry = position;
            gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: noise + `
          varying vec3 eye, entry;
          uniform float time, throttle, speed, phase;
          void main() {
            vec3 ray = normalize(entry - eye);
            vec3 end = mix(vec3(-.56,-.26,0.),vec3(.56,1.08,3.65),step(vec3(0.),ray));
            vec3 reach = (end - entry) / (ray + vec3(.000001));
            float stepSize = max(0.,min(min(reach.x,reach.y),reach.z))/18.;
            float run = 1.16 + throttle*.73 + speed*1.67;
            float gas = 0., lit = 0.;
            for (int i=0; i<18; i++) {
              vec3 p = entry + ray * (float(i)+.5)*stepSize;
              float age = p.z/run;
              if (age>=1.) continue;
              float width = .053+.35*age;
              vec2 r = p.xy;
              r.y -= age*age*(.74-speed*.48);
              if(dot(r,r)>width*width*2.1) continue;
              vec3 wind = vec3(r*5.,phase+(p.z-time*(.94+throttle+speed*3.1))*3.);
              float twist = eddy(wind + time*.51);
              r += (vec2(twist,eddy(wind.yzx+3.))-.5)*width*1.15;
              float falloff = 1.-smoothstep(.02,1.,dot(r,r)/(width*width));
              float curl = billow(wind*1.91 + 1.58*twist + vec3(0.,-.97*time,0.));
              float density = smoothstep(.26,.72,curl) * falloff * (1.-smoothstep(.05,.98,age));
              gas += density;
              lit += density * (curl + r.y*.92);
            }
            float alpha = 1.-exp(-gas * stepSize * (1.54+throttle*2.07)*(1.-.55*speed));
            gl_FragColor = vec4(mix(vec3(.225,.29,.38),vec3(.96,.969,1.),lit/max(.001,gas)),alpha);
            #include <colorspace_fragment>
          }`,
      })
      this.plume.add(new T.Mesh(bounds, vapor))
    }
  }

  update(id: Vehicle, anchor: T.Object3D, time: number, revs: number, speed: number, visible: boolean) {
    if (this.plume.parent !== anchor.parent) anchor.parent!.add(this.plume)
    this.plume.visible = visible
    this.plume.position.copy(anchor.position)
    this.plume.children[0].position.x = -pipes[id]
    this.plume.children[1].position.x = pipes[id]
    this.uniforms.time.value = time
    this.uniforms.throttle.value = revs
    this.uniforms.speed.value = Math.min(1, speed / 65)
  }
}
