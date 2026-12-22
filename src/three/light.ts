import * as T from 'three'
import { paints } from '../vehicles'
import { current, portal, shoreline, spray, surf, tide } from './water'
import { dusk, festivalMaterial } from './festival'
import { orbitalRoad } from './orbit'
import { field, noise } from './noise'

// One reflection probe captures the road, festival grounds and sky for the bodywork.
export function studio(engine: T.WebGLRenderer, scene: T.Scene, harbour: T.Group, view: number, shadows: boolean) {
  const key = new T.DirectionalLight(0xffefd8, 2.65)
  const fill = new T.HemisphereLight(0xe3f2ff, 0x958a80, 1.48)
  key.position.set(-13, 20, 8)
  scene.fog = new T.Fog(0xd9e9ef, 39, view - 5)
  scene.add(key, key.target, fill, harbour)
  const probe = new T.WebGLCubeRenderTarget(128)
  const capture = new T.CubeCamera(0.8, 720, probe)
  capture.position.set(0, 1.45, 0)
  capture.update(engine, scene)
  engine.shadowMap.enabled = shadows
  engine.shadowMap.type = T.PCFShadowMap
  key.castShadow = shadows
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, { left: -16, right: 16, bottom: -16, top: 16, near: 1, far: 61 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00018
  key.shadow.radius = 2.4
  return { key, probe }
}

// Asphalt aggregate fades with distance, where it would alias into flashing pixels.
function asphalt(shader: T.WebGLProgramParametersWithUniforms) {
  shoreline(shader)
  shader.vertexShader =
    'varying vec2 street;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    street = position.xz;
  `,
    )
  shader.fragmentShader =
    'varying vec2 street;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    if (abs(waterline.y)>waterline.w+.39 && diffuseColor.g>diffuseColor.r*1.38) {
      vec2 turf = waterline.yx;
      float shade = .51+.48*smoothstep(.3,2.,abs(turf.x)-waterline.w);
      diffuseColor.rgb *= shade*(.54+.72*billow(vec3(street*.43,1.))+.24*(eddy(vec3(street*8.,1.))-.5));
    } else if (diffuseColor.r < .24 && diffuseColor.b < .43) {
      vec2 p = floor(street * 103.);
      vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
      v += dot(v, v.yzx + 33.33);
      float grit = fract((v.x + v.y)*v.z);
      float detail = 1.-smoothstep(.02,.12,length(fwidth(street)));
      vec2 path = waterline.yx;
      float grain = eddy(vec3(path*13.,.53))-.5;
      float tar = billow(vec3(path*vec2(1.75,.33),6.));
      float rubber = abs(abs(mod(path.x+1.9+.12*sin(path.y*.16),3.8)-1.9)-.78);
      float rut = (1.-smoothstep(.08,.38,rubber))*(.35+.65*tar);
      float fleck = 1.+(grit-.5)*.55*detail+grain*.26*(1.-smoothstep(.03,.18,length(fwidth(path))));
      diffuseColor.rgb *= vec3(.76,.76,.79)*fleck*(.84+.34*tar-.19*rut);
      diffuseColor.rgb += vec3(.018,.023,.032)*rut;
    }
  `,
    )
}

// The tree meshes have an occlusion gradient painted from the branch tips down
// to the fork. Backlit leaves still transmit part of their local colour.
function leaves(shader: T.WebGLProgramParametersWithUniforms) {
  // Keep the speckles attached to each crown, fading them before they alias.
  shader.vertexShader = 'varying vec3 branch;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    branch = position;
  `)
  shader.fragmentShader = 'varying vec3 branch;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 p = branch * 21.;
    vec3 lobes = sin(p + sin(p.yzx * 1.74) + cos(p.zxy * 2.13));
    float dapple = smoothstep(-1.3,1.6,lobes.x + lobes.y + lobes.z);
    float detail = 1. - smoothstep(.55,2.5,length(fwidth(p)));
    outgoingLight = mix(outgoingLight, diffuseColor.rgb, .43);
    outgoingLight *= 1. + (dapple - .5) * .34 * detail;
    #include <opaque_fragment>
  `)
}

function ripples(shader: T.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = 'varying vec2 bay;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    bay = position.xz;
  `)
  shader.fragmentShader = 'varying vec2 bay;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
    float glint = sin(bay.y*4.7+sin(bay.x*.9+bay.y))*.55
                + sin(bay.y*10.3+bay.x*.61+cos(bay.x*2.))*.32
                + cos(bay.x*1.75-bay.y*6.)*.13;
    float bright = smoothstep(.66,.96,glint) * (1.-smoothstep(.09,.5,fwidth(bay.y)));
    float fresnel = 1.-abs(dot(normalize(vViewPosition),normal));
    outgoingLight *= 1.+.105*glint;
    outgoingLight = mix(outgoingLight,vec3(.49,.88,1.),.54*fresnel*fresnel)+bright*.42;
    #include <opaque_fragment>
  `)
}

export const wind = { value: 0 }

// The upper ear stays pinned to the head. The soft lower lobes lift and
// trail the wind at slightly different phases, even through a head turn.
export function ears(shader: T.WebGLProgramParametersWithUniforms) {
  shader.uniforms.tide = tide
  shader.uniforms.wind = wind
  shader.vertexShader = 'uniform float tide, wind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float side = sign(position.x);
    float tip = 1. - smoothstep(-.045, .33, position.y);
    float gust = .56 + .28 * sin(tide * 10. + side) + .16 * sin(tide * 16. - side * .7);
    transformed += tip * wind * vec3(side * .052 * gust, .092 * gust, .13 * (.45 + gust));
  `)
}

function clouds(shader: T.WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, { tide, field, dusk })
  shader.vertexShader = 'varying vec3 skyRay;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    skyRay = position;
  `)
  shader.fragmentShader = noise + 'varying vec3 skyRay; uniform float tide, dusk;\n' +
    shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 ray = normalize(skyRay);
      vec2 uv = ray.xz / max(.07,ray.y+.015);
      vec3 bank = vec3(uv*1.1+vec2(tide*.014,0.), 2.3+tide*.017);
      float base = billow(bank*.5);
      float n = billow(bank*1.83+base*1.34);
      float density = smoothstep(.41,.67,.63*base+.37*n)*smoothstep(.036,.185,ray.y);
      vec3 sun = normalize(vec3(-.61,.38,-.71));
      float beam = max(0.,dot(ray,sun));
      vec3 shade = mix(vec3(.58,.72,.88),vec3(1.15,1.06,.96),smoothstep(.28,.67,n));
      outgoingLight = mix(outgoingLight,shade,density);
      outgoingLight += vec3(.93,.68,.42)*(.33*pow(beam,6.)+.61*pow(beam,188.));
      vec3 twilight = mix(vec3(1.,.32,.19),vec3(.26,.083,.41),smoothstep(-.054,.176,ray.y));
      twilight = mix(twilight,vec3(.017,.024,.16),smoothstep(.14,.48,ray.y));
      twilight += density*.31*vec3(1.,.42,.68)+vec3(1.,.42,.18)*pow(beam,16.);
      outgoingLight = mix(outgoingLight,twilight,dusk);
      #include <opaque_fragment>
    `)
}

function glazing(shader: T.WebGLProgramParametersWithUniforms) {
  shader.uniforms.field = field
  shader.fragmentShader = noise + shader.fragmentShader.replace('#include <opaque_fragment>', `
    vec3 dir = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float glint = eddy(dir*vec3(24.,1.6,24.));
    float angle = 1.-abs(dot(normal,normalize(vViewPosition)));
    float skylight = smoothstep(-.18,.45,dir.y+.21*glint);
    vec3 reflection = mix(vec3(.018,.057,.095),vec3(.46,.68,.92),skylight);
    outgoingLight = mix(outgoingLight, reflection, .21+.36*angle*angle);
    outgoingLight += vec3(1.,.66,.34)*pow(max(0.,dot(dir,normalize(vec3(-.61,.38,-.71)))),76.);
    #include <opaque_fragment>
  `)
}

export function surface(name: string, paint = 0): T.Material {
  const basic = { name, vertexColors: true }
  switch (name) {
    case 'Bulbs':
    case 'Canvas':
    case 'Canopy':
    case 'Screen':
    case 'Festival cloth':
    case 'Audience':
    case 'Firework':
    case 'Beam':
    case 'Receiver':
    case 'Meter':
      return festivalMaterial(name)
    case 'Skywash':
      return new T.MeshBasicMaterial({ ...basic, fog: false })
    case 'Atmosphere': {
      const sky = new T.MeshBasicMaterial({ ...basic, fog: false })
      sky.onBeforeCompile = clouds
      return sky
    }
    case 'Buoy': {
      const marker = new T.MeshBasicMaterial({ ...basic, side: T.DoubleSide })
      marker.onBeforeCompile = current
      return marker
    }
    case 'Surf': {
      const water = new T.MeshStandardMaterial({ ...basic, side: T.DoubleSide, roughness: .27, envMapIntensity: .14 })
      water.onBeforeCompile = surf
      return water
    }
    case 'Spindrift':
    case 'Foam': {
      const foam = new T.MeshBasicMaterial({ ...basic, transparent: true, depthWrite: false, side: T.DoubleSide })
      foam.forceSinglePass = true
      foam.onBeforeCompile = shader => spray(shader, name === 'Spindrift')
      foam.customProgramCacheKey = () => name
      return foam
    }
    case 'Opal':
    case 'Midnight': {
      const lane = new T.MeshPhysicalMaterial({ ...basic, side: T.DoubleSide, roughness: .23, metalness: .2,
        clearcoat: .86, envMapIntensity: .32, emissive: name === 'Opal' ? 0x4d3140 : 0x002493 })
      lane.onBeforeCompile = shader => shoreline(shader)
      return lane
    }
    case 'Portal': {
      const veil = new T.MeshBasicMaterial({ ...basic, transparent: true, depthWrite: false, side: T.DoubleSide })
      veil.forceSinglePass = true
      veil.onBeforeCompile = portal
      return veil
    }
    case 'Prism':
      return new T.MeshPhysicalMaterial({ ...basic, metalness: .29, roughness: .065,
        transparent: true, opacity: .65, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.44 })
    case 'Ceramic':
      return new T.MeshPhysicalMaterial({ ...basic, clearcoat: 1, roughness: .21, metalness: .14, envMapIntensity: .68 })
    case 'Orbital deck': {
      const track = new T.MeshStandardMaterial({ ...basic, side: T.DoubleSide,
        roughness: .32, metalness: .24, envMapIntensity: .105 })
      track.onBeforeCompile = orbitalRoad
      return track
    }
    case 'Road': {
      const road = new T.MeshLambertMaterial({ ...basic, side: T.DoubleSide })
      road.onBeforeCompile = asphalt
      return road
    }
    case 'Cabinet':
    case 'Kiosk': {
      const prop = new T.MeshStandardMaterial({ ...basic, roughness: .47, metalness: name === 'Cabinet' ? .36 : .08, envMapIntensity: .45 })
      prop.customProgramCacheKey = () => name
      prop.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 local;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n local = position;')
        shader.fragmentShader = 'varying vec3 local;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
          name === 'Cabinet' ? `
            // Fine staggered grille over the inset cones only.
            vec2 driver = vec2(local.x,mod(local.y-1.35+1.345,2.69)-1.345);
            vec2 p = local.xy*13.;
            float aa = length(fwidth(p));
            p.x += .5*mod(floor(p.y),2.);
            float cover = smoothstep(.29,.48,length(fract(p)-.5))*(1.-smoothstep(.38,1.3,aa));
            if (local.z>.77 && length(driver)<.96) outgoingLight = mix(outgoingLight,vec3(.012,.022,.058),.65*cover);
            #include <opaque_fragment>
          ` : `
            float shelter = smoothstep(1.,2.6,local.y)*(1.-smoothstep(1.5,3.,local.z));
            outgoingLight *= 1.-.44*shelter;
            outgoingLight += diffuseColor.rgb*.21*smoothstep(3.97,4.35,local.z);
            #include <opaque_fragment>
          `)
      }
      return prop
    }
    case 'Scenery':
    case 'Masonry':
      return new T.MeshLambertMaterial(basic)
    case 'Paving': {
      const turf = new T.MeshLambertMaterial({ ...basic, side: T.DoubleSide })
      turf.onBeforeCompile = shader => {
        shader.uniforms.field = field
        shader.vertexShader = 'varying vec3 lawn;\n' + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n lawn=position;')
        shader.fragmentShader = noise + 'varying vec3 lawn;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          float leafShade = billow(lawn*.43);
          float blade = eddy(lawn*7.);
          diffuseColor.rgb *= (.53+.74*leafShade+.33*(blade-.5))*vec3(.85,.94,.78);
        `)
      }
      return turf
    }
    case 'Bay': {
      const sea = new T.MeshLambertMaterial(basic)
      sea.onBeforeCompile = ripples
      return sea
    }
    case 'CurtainWall': {
      const panes = new T.MeshStandardMaterial({ ...basic, metalness: .51, roughness: .16, envMapIntensity: .94 })
      panes.onBeforeCompile = glazing
      return panes
    }
    case 'Foliage':
    case 'Spray': {
      const tree = new T.MeshLambertMaterial({ ...basic, side: T.DoubleSide })
      tree.onBeforeCompile = leaves
      return tree
    }
    case 'Shadow':
      return new T.ShaderMaterial({
        name,
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 location;
          void main(){location=position.xz/vec2(1.29,1.992);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 location;
          void main(){float f=1.-smoothstep(.62,1.,length(location));
          gl_FragColor=vec4(.012,.009,.03,f*.78);}`,
      })
    case 'Decals':
      return new T.MeshBasicMaterial({ ...basic, side: T.DoubleSide })
    case 'Windscreen':
      return new T.MeshStandardMaterial({
        ...basic, roughness: 0.08, metalness: 0.24, envMapIntensity: 1.5,
        transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide,
      })
    case 'Plush': {
      const coat = new T.MeshStandardMaterial({ ...basic, roughness: 0.81, envMapIntensity: 0.42 })
      coat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          outgoingLight = mix(outgoingLight, diffuseColor.rgb, .38);
          #include <opaque_fragment>
        `)
      }
      return coat
    }
    case 'Velvet':
    case 'Upholstery':
      return new T.MeshStandardMaterial({ ...basic, roughness: 0.68, envMapIntensity: 0.24 })
    case 'Onyx':
      return new T.MeshStandardMaterial({ ...basic, roughness: 0.28, envMapIntensity: 0.32 })
    case 'Balloon lacquer':
      return new T.MeshPhysicalMaterial({
        ...basic, roughness: 0.31, clearcoat: 0.65, clearcoatRoughness: 0.21, envMapIntensity: 0.64,
      })
    case 'Paint':
      if (paint)
        return new T.MeshStandardMaterial({ name, color: paints[paint], metalness: 0.17, roughness: 0.29 })
      return new T.MeshPhysicalMaterial({
        ...basic,
        metalness: 0.19,
        roughness: 0.21,
        clearcoat: 1,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.91,
      })
    case 'Glass':
      return new T.MeshPhysicalMaterial({
        ...basic,
        color: 0x8294ab,
        metalness: 0.56,
        roughness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.065,
        envMapIntensity: 1.64,
      })
    case 'Alloy':
      return new T.MeshStandardMaterial({ ...basic, metalness: 0.81, roughness: 0.19, envMapIntensity: 1.18 })
    case 'Rubber':
      return new T.MeshStandardMaterial({ ...basic, metalness: 0, roughness: 0.84, envMapIntensity: 0.18 })
    case 'Lens':
      return new T.MeshPhysicalMaterial({
        ...basic,
        metalness: 0.18,
        roughness: 0.24,
        clearcoat: 1,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.93,
      })
    default:
      return new T.MeshStandardMaterial({ ...basic, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.51 })
  }
}
