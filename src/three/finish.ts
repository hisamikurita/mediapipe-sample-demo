import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One resolve and one full-screen pass. Use view-space depth to keep the
// wheel sharp and to apply the strongest light diffusion to distant scenery.
export class CameraFinish {
  readonly time = { value: 0 }
  readonly warp = { value: 0 }
  readonly space = { value: 0 }
  readonly cool = { value: 0 }
  private target: T.WebGLRenderTarget
  private size = new T.Vector2()
  private pass: FullScreenQuad

  constructor(engine: T.WebGLRenderer, camera: T.PerspectiveCamera) {
    this.target = new T.WebGLRenderTarget(1, 1, {
      samples: Math.min(engine.capabilities.maxSamples, 2),
      type: engine.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    })
    const material = new T.ShaderMaterial({
      depthWrite: false, depthTest: false,
      uniforms: {
        space: this.space,
        cool: this.cool,
        time: this.time,
        warp: this.warp,
        sceneColor: { value: this.target.texture },
        depth: { value: this.target.depthTexture },
        size: { value: this.size },
        lens: { value: new T.Vector2(camera.near, camera.far) },
      },
      vertexShader: `
        varying vec2 coord;
        void main() { coord=uv; gl_Position=vec4(position.xy,0.,1.); }
      `,
      fragmentShader: `
        varying vec2 coord;
        uniform float cool, time, warp, space;
        uniform vec2 lens, size;
        uniform sampler2D sceneColor, depth;
        float distanceAt(vec2 uv) {
          return lens.x*lens.y / (lens.y - texture2D(depth,uv).r*(lens.y-lens.x));
        }
        void main() {
          vec3 c = texture2D(sceneColor,coord).rgb;
          float z = distanceAt(coord);
          float scene = smoothstep(1.,3.,z);
          float farField = smoothstep(9.,95.,z);
          vec3 haze = vec3(0.);
          float occlusion = 0.;
          vec2 dir = vec2(.7071,.7071);
          for (int i=0;i<4;i++) {
            vec2 sampleDir = dir / size;
            float dz = (z-distanceAt(coord + sampleDir*min(8.,65./max(z,2.)))) / max(z,1.);
            occlusion += smoothstep(.004,.034,dz)*(1.-smoothstep(.036,.159,dz));
            vec3 n = texture2D(sceneColor,coord+sampleDir*(2.+float(i)*2.76)).rgb;
            haze += min(vec3(2.),max(n-.52,vec3(0.)));
            dir = mat2(0.,1.,-1.,0.)*dir;
          }
          c *= 1.-scene*occlusion*.107;
          c += haze * scene * (.028+.044*farField);
          c = mix(c,vec3(.64,.793,.93),.063*farField*(1.-space));
          // Cool the shadows and ease bright highlights into paper white.
          float luma = dot(c,vec3(.2126,.7152,.0722));
          float wash = smoothstep(.09,1.,cool+.25*(farField-1.))*smoothstep(9.,30.,z);
          c = mix(c,luma*vec3(.71,.92,1.19),.59*wash);
          c += scene*(1.-space)*vec3(.003,.006,.012)*(1.-smoothstep(.0,.36,luma));
          c *= mix(vec3(1.),vec3(1.045,1.004,.974),smoothstep(.23,1.,luma));
          vec3 h = max(c-.73,vec3(0.));
          c = min(c,vec3(.73))+.27*(1.-exp(-h/.27));
          vec2 radius = coord-.5;
          c *= 1.-.21*dot(radius,radius)*scene;
          if (warp > 0.) {
            float r = length(radius);
            vec2 streak = radius * smoothstep(.24,.61,r) * warp * scene;
            vec3 smear = texture2D(sceneColor,coord-streak*.038).rgb;
            smear += texture2D(sceneColor,coord-streak*.078).rgb;
            c = mix(c, smear*.5, .58*length(streak));
            float a = atan(radius.y, radius.x);
            float beam = pow(max(0.,sin(a*83.+sin(41.*a)*4.)),18.);
            float travel = smoothstep(.22,.68,sin(r*13.-time*11.+a*17.));
            c += vec3(.35,.93,1.) * length(streak) * (.16 + beam*travel);
          }
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }
      `,
    })
    this.pass = new FullScreenQuad(material)
  }

  draw(engine: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
    engine.getDrawingBufferSize(this.size)
    this.target.setSize(this.size.x, this.size.y)
    engine.setRenderTarget(this.target)
    engine.render(scene, camera)
    engine.setRenderTarget(null)
    this.pass.render(engine)
  }
}
