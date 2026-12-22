import * as T from 'three'
import { voyage } from '../track.ts'
import { field, noise } from './noise.ts'

export const tide = { value: 0 }
const { entry, sea, shore, exit } = voyage
const edges = { value: new T.Vector4(entry, sea, shore, exit) }

// Keep these two travelling swells in phase with the vertex displacement.
export function lift(s: number, x: number, t: number) {
  const u = T.MathUtils.smoothstep(Math.min(s - sea, shore - s), 0, 36)
  return u * (.52 * Math.sin(s * .124 + x * .23 - 1.77 * t)
    + .196 * Math.sin(s * .199 - x * .37 + 1.22 * t))
}

type Shader = T.WebGLProgramParametersWithUniforms
export function current(shader: Shader) {
  Object.assign(shader.uniforms, { tide, edges })
  shader.vertexShader = `
    uniform float tide;
    uniform vec4 edges;
    attribute vec4 strand;
    varying vec4 waterline;
  ` + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    waterline = strand;
    float s = strand.x, x = strand.y;
    float wave = smoothstep(0.,36., min(s - edges.y, edges.z - s));
    float swell = .52*sin(s*.124+x*.23-1.77*tide)+.196*sin(s*.199-x*.37+1.22*tide);
    float roll = sin(.254*s - 2.54*tide+sign(x));
    float crest = smoothstep(.36,6.,strand.z) * smoothstep(-.7,.3,abs(x)-strand.w);
    transformed.y += wave * (swell + crest * (.85*roll+.27*sin(.86*s+3.7*tide)));
    transformed.x -= wave * sign(x)*crest*(.94*roll+.39*sin(s*.66-tide*2.4));
  `)
}

function mist(shader: Shader) {
  Object.assign(shader.uniforms, { field, tide, edges })
  shader.fragmentShader = noise + `
    varying vec4 waterline;
    uniform vec4 edges;
    uniform float tide;
  ` + shader.fragmentShader
}

// Road and water share a sliding, broken reflection at all four boundaries.
export function shoreline(shader: Shader, surface = '') {
  current(shader)
  mist(shader)
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    ${surface}
    vec4 d = abs(waterline.x - edges);
    float outer = min(d.x,d.w), inner = min(d.y,d.z);
    float gap = min(outer,inner);
    if (gap < 54.) {
      float v = billow(vec3(waterline.y*.95, waterline.x*.102 + tide*.7, tide*.21));
      float seam = 1. - smoothstep(0., 10.+44.*v, gap);
      vec3 tint = outer < inner ? (d.x<d.w ? vec3(1.,.66,.52) : vec3(.085,.39,1.)) : vec3(.033,.66,.95);
      outgoingLight = mix(outgoingLight, tint * (.66+.68*v),seam);
      outgoingLight += vec3(.4,.61,.63) * (1.-smoothstep(0.,9.*v,gap));
    }
    #include <opaque_fragment>
  `)
}

export function portal(shader: Shader) {
  current(shader)
  mist(shader)
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec4 d = abs(waterline.x - edges);
    float depth = min(min(d.x,d.y),min(d.z,d.w));
    vec3 p = vec3(waterline.yz * .195, waterline.x*.062 + tide*.53);
    float wisp = billow(p + .6*sin(p.zxy*1.4+tide*.33));
    float coverage = smoothstep(0.,.92,depth/58. + (wisp-.5)*.86);
    diffuseColor.a *= coverage * smoothstep(0.,11.,depth);
    outgoingLight *= .69+.51*wisp;
    outgoingLight += vec3(.65,.85,1.)*(1.-coverage)*(.55+wisp);
    #include <opaque_fragment>
  `)
}

export function surf(shader: Shader) {
  // Evaluate light on the displaced surface. Waves travelling obliquely
  // through each other break the reflected sky into small glints.
  shoreline(shader, `
    vec3 q = vec3(waterline.y, waterline.z, waterline.x);
    vec3 p = q*vec3(1.08,.92,.53) + vec3(-.5,.57,-1.54)*tide;
    float chop = billow(p + .52*sin(p.zyx*1.32+.62*tide));
    float detail = 1.-smoothstep(.06,.45,length(fwidth(q)));
    float cap = smoothstep(.53,.8,billow(p*.37+.8*chop-vec3(0.,tide*.66,0.)));
    float ripple = eddy(p*3.2 + chop*1.9+tide*.94);
    vec3 grad = vec3(dFdx(chop+.13*ripple),dFdy(chop+.13*ripple),0.);
    vec3 n = normalize(normal - grad * detail * 1.65);
    vec3 eyeDir = normalize(vViewPosition);
    float rim = 1.-abs(dot(eyeDir,n));
    vec3 refl = inverseTransformDirection(reflect(-eyeDir,n), viewMatrix);
    float light = max(dot(refl,normalize(vec3(-.41,.52,-.77))), 0.);
    float glint = pow(light,56.)*(.4+1.55*ripple);
    float froth = 1.-smoothstep(.0,.025,abs(chop-.54)+.04*(ripple-.5));
    float frothEdge = smoothstep(-2.6,.1,abs(q.x)-waterline.w);
    float white = clamp((cap+.58*froth) * (.18+.61*frothEdge) * (.36+.64*detail)
                  + smoothstep(.6,.96,diffuseColor.r),0.,1.);
    vec3 deep = mix(vec3(.002,.05,.215),diffuseColor.rgb,.36+chop*.47);
    vec3 water = mix(deep, vec3(.39,.81,1.),.68*rim*rim);
    water += vec3(.06,.25,.27)*cap + vec3(1.,.94,.82)*glint;
    outgoingLight = mix(water*.89+.14*outgoingLight,vec3(.86,.97,1.),white);
  `)
}

export function spray(shader: Shader, wake: boolean) {
  if (!wake) current(shader)
  Object.assign(shader.uniforms, { field, tide, wake: { value: wake } })
  shader.vertexShader = 'varying vec3 sprayPoint;\n' + shader.vertexShader.replace('#include <project_vertex>', `
    sprayPoint = position;
    #include <project_vertex>
  `)
  shader.fragmentShader = noise + `
    varying vec3 sprayPoint;
    uniform float tide;
    uniform bool wake;
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 p = sprayPoint * (wake ? vec3(8.,6.,3.) : vec3(1.4,2.,1.2));
    p += wake ? vec3(.34,1.1,-8.)*tide : vec3(.65,2.91,1.36)*tide;
    float froth = billow(p+.69*sin(p.yzx+tide));
    float alpha = smoothstep(.22,.77,froth+.33*diffuseColor.r-.145);
    diffuseColor.a = alpha*sqrt(diffuseColor.r);
    if(wake) diffuseColor.a *= 1.-smoothstep(1.6,3.25,sprayPoint.z);
    outgoingLight = mix(vec3(.28,.74,.92),vec3(1.,1.,1.),froth*1.36);
    #include <opaque_fragment>
  `)
}
