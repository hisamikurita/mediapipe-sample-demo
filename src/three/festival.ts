import * as T from 'three'
import { tide } from './water'
import { festivalCue } from '../story'

// The controller is driven by the race clock. No individual crowd, lamp
// or firework needs to be updated on the CPU.
export const dusk = { value: 0 }
const show = { value: 0 }
const motion = { value: 1 }

export function lightStage(s: number, parade: boolean, animate: boolean) {
  const cue = festivalCue(s)
  dusk.value = parade ? 1 : cue.dusk
  show.value = parade ? 1 : cue.power
  motion.value = animate ? 1 : 0
}

const effect: Record<string, string> = {
  Canopy: `
    level = .56+.46*smoothstep(4.,12.,position.y);
  `,
  'Festival cloth': `
    level = .49+.55*smoothstep(0.,4.,position.y);
  `,
  Screen: `
    level = .9+.21*sin(3.5*time+position.x*.67+seed)+power*.51;
  `,
  Canvas: `
    float slack = 1.-smoothstep(5.32,6.31,position.y-.022*position.x*position.x);
    transformed.z += slack*.36*sin(time*3.8 + 1.54*position.x + seed);
    transformed.y += slack*.122*cos(time*3. + position.x + seed);
  `,
  Audience: `
    level = .38+.62*smoothstep(.04,1.6,position.y);
    float person = floor(position.x/1.36+2.);
    float beat = time*7.4+seed+person;
    float foot = smoothstep(.04,.52,position.y);
    transformed.y += foot*(.048+.23*power)*pow(.5+.5*cos(beat),3.);
    transformed.x += foot*(.05+.08*power)*sin(beat*.5);
  `,
  Bulbs: `
    float wave = sin(position.x*.56+seed+time*3.);
    level = .92+.36*wave+power*(1.6+wave);
  `,
  Meter: `
    float beat = time*6.7;
    float x = abs(position.x);
    float bar = floor((x-2.45)/.287);
    float row = floor((position.y-5.39)/.279);
    float peak = 4.8+1.77*sin(beat+bar*.58)+1.5*sin(beat*.43-bar*.79);
    bool band = x>2.44 && x<6.14;
    float live = origin.z > -100. ? .33 : power;
    level = band ? .056+step(row,peak+2.*live)*(.36+1.81*live)
                 : 1.+live*(1.33+.57*sin(beat+x*4.+position.y));
  `,
  Receiver: `
    level = .034 + power * (1.97+.42*sin(time*7.1));
  `,
  Beam: `
    float height = max(0.,position.y-8.);
    transformed.x += height*.34*sin(time*1.34+position.x*.13);
    level = power * (1.-smoothstep(8.,43.,position.y))*.17;
  `,
  Firework: `
    float t = fract(time*.54+seed);
    transformed *= 1.-pow(1.-t,4.);
    transformed.y -= .95*t*t;
    level = motion*power*smoothstep(.0,.09,t)*(1.-smoothstep(.38,.88,t));
  `,
}

export function festivalMaterial(name: string) {
  const soft = name === 'Beam' || name === 'Firework'
  const options = { name, vertexColors: true, side: T.DoubleSide }
  const mat = ['Audience','Canvas','Festival cloth','Canopy'].includes(name)
    ? new T.MeshLambertMaterial(options)
    : new T.MeshBasicMaterial({ ...options, transparent: soft, depthWrite: !soft,
      blending: soft ? T.AdditiveBlending : T.NormalBlending })
  if (!effect[name]) return mat
  mat.forceSinglePass = true
  mat.customProgramCacheKey = () => name
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { time: tide, power: show, motion })
    shader.vertexShader = 'uniform float time, power, motion; varying float level;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vec3 origin = modelMatrix[3].xyz;
        #ifdef USE_INSTANCING
          origin += instanceMatrix[3].xyz;
        #endif
        float seed = fract(origin.z * .071 + origin.x*.316) * 6.283;
        level = 1.;
        ${effect[name]}
      `)
    if (name === 'Screen' || name === 'Canopy' || name === 'Festival cloth') {
      shader.vertexShader = 'varying vec3 weave;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n weave = position;')
      shader.fragmentShader = 'varying vec3 weave;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
        name === 'Screen' ? `
          vec2 panel = weave.xy*9.;
          float grid = 1.-smoothstep(.22,.66,length(fwidth(panel)));
          float pixels = smoothstep(.25,.56,length(fract(panel)-.5));
          outgoingLight *= (1.-.43*grid*pixels)*(1.+.18*cos(weave.y*4.-time*4.));
          #include <opaque_fragment>
        ` : `
          vec2 stitch = vec2(weave.x+weave.z,weave.y)*127.;
          float visibility = 1.-smoothstep(1.,4.,length(fwidth(stitch)));
          outgoingLight *= 1.+.068*visibility*(cos(stitch.x)+cos(stitch.y));
          #include <opaque_fragment>
        `)
    }
    shader.fragmentShader = 'varying float level; uniform float time;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        ${soft ? 'diffuseColor.a *= level;' : 'outgoingLight *= level;'}
        #include <opaque_fragment>
      `)
  }
  return mat
}
