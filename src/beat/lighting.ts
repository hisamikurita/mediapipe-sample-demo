import * as T from 'three'

// Artist colours are sRGB. Keep the graphic light ramps in that space all
// the way to the default framebuffer. No offscreen bloom or shadow passes.
const vertexShader = `
varying vec3 world, local, N, paint;
uniform float blink;
void main() {
  local = position;
#ifdef EYES
  // Eye centres are 136 mm from the nose. Move their catchlights with them.
  if(abs(local.x)>.08) local.y=mix(local.y,.044,.915*blink);
#endif
  world = (modelMatrix * vec4(local,1.)).xyz;
  N = normalize(mat3(modelMatrix)*normal);
  paint = pow(color.rgb,vec3(.455));
  gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
}`
const common = `
varying vec3 world, local, N, paint;
uniform vec3 zenith, horizon, haze, sun;
uniform float time, kick, beat, stackX, solo, jump;
uniform vec2 hit;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.11369,.13787));
  p3 += dot(p3,p3.yzx + 19.19);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 q=floor(p), a=fract(p);
  a=a*a*(3.-2.*a);
  return mix(mix(hash(q),hash(q+vec2(1,0)),a.x),mix(hash(q+vec2(0,1)),hash(q+1.),a.x),a.y);
}
vec3 accent(float x) {
  return x<0. ? vec3(.12,.79,1.) : vec3(1.,.22,.55);
}
void main() {
  vec3 n = normalize(N), eye = normalize(cameraPosition-world);
  float side = world.x<0. ? hit.x : hit.y;
  vec3 col = paint;
`

const twilight = `
  vec2 p=world.xy/86.;
  float height=smoothstep(-.022,.261,p.y);
  col=mix(horizon,zenith,pow(height,.68));
  col=mix(col,haze,.74*smoothstep(-.15,.06,p.y)*(1.-smoothstep(.05,.17,p.y)));
  float r=length(p-vec2(0.,.003));
  col+=.31*sun*exp(-abs(r-.157)*15.);
  vec2 q=p*vec2(8.,53.)+vec2(time*.067,9.);
  float mist=noise(q)*.62+.25*noise(q*2.9)+.13*noise(q*6.);
  col=mix(col,horizon,.46*smoothstep(.51,.71,mist)*(1.-smoothstep(.05,.243,p.y)));
  float disc=1.-smoothstep(.16,.161,r);
  float band=smoothstep(.02,.03,abs(fract(p.y*58.)-.5));
  disc*=max(band,smoothstep(.023,.068,p.y));
  col=mix(col,mix(horizon,sun,smoothstep(-.09,.125,p.y)),disc);
  // Fixed constellations with scattered four-point glints.
  vec2 tile=p*32.;
  float seed=hash(floor(tile));
  vec2 d=abs(fract(tile)-.2-vec2(seed,hash(floor(tile)+13.))*.6);
  float st=length(d);
  float star=1.-smoothstep(.006,.023+seed*.013,st);
  float gleam=max(0.,1.-min(d.x,d.y)*58.-max(d.x,d.y)*6.);
  col+=(star+step(.90,seed)*gleam)*smoothstep(.08,.20,p.y)*(.65+.33*sin(time*2.+seed*156.));
`

const buildings = `
  float distanceZ=abs(world.z);
  float fog=smoothstep(6.,60.,distanceZ)*.62;
  float glow=smoothstep(0.,.7,world.y/max(1.,distanceZ)+.36);
  col*=.55+.36*max(n.y,0.)+.5*max(-n.x*sign(world.x),0.);
  col=mix(col,zenith,.18);
#ifdef WINDOWS
  vec2 uv=vec2(dot(world.xz,vec2(n.z,-n.x)),world.y) * vec2(2.98,3.13);
  vec2 aa=clamp(fwidth(uv)*.55,vec2(.001),vec2(.25));
  vec2 windowMask=1.-smoothstep(vec2(.307,.223)-aa,vec2(.307,.223)+aa,abs(fract(uv)-.5));
  float h=hash(floor(uv)+floor(distanceZ));
  vec3 on=mix(vec3(.49,.67,1.),vec3(1.,.6,.43),step(.78,h));
  on=mix(on,vec3(1.,.94,.54),step(.94,h));
  float blinds=step(.48,h)*(.31+.41*step(.67,h))+.064;
  col+=on*windowMask.x*windowMask.y*blinds*(1.-abs(n.y))*.87;
  col+=haze*.16*max(0.,-n.x*sign(world.x));
#endif
#ifdef DISTANT
  col=paint*(1.11+.14*kick)+.058;
#endif
  col=mix(col,haze,fog*(.34+.66*glow));
  col+=horizon*exp(-length(vec2(world.x*.85,world.y))/distanceZ*4.)*.34;
`

const deck = `
  vec2 p=world.xz;
  float d=length(p);
  float x=abs(p.x);
  vec2 f=abs(fract(p*2.)-.5);
  float edge=smoothstep(.485,.50,max(f.x,f.y));
  float reflections=exp(-abs(x-stackX)*4.)+.5*exp(-abs(x-stackX-.25)*8.);
  col*=.51;
  col+=mix(haze,vec3(.37,.28,1.),.5)*(.34+.16*cos(p.x*3.)+.14*cos(p.y*4.));
  col+=accent(p.x)*(.3*reflections*(1.+kick*.44+side*.5)+.21*edge);
  col+=.12*vec3(.8,.76,1.)*pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.3,.3,-.8)))),20.);
  if(world.y>-.02) {
    col+=vec3(.1,.07,.16);
    col+=vec3(.21,.09,.14)*exp(-abs(d-.846)*27.);
    col-=vec3(.015)*sin(120.*d);
    vec2 toe=vec2(abs(p.x)-.163,p.y-.05);
    col*=1.-.62*solo*exp(-dot(p*vec2(1.94,3.3),p*vec2(1.94,3.3)));
    col*=1.-.74*solo*(1.-.67*jump)*exp(-dot(toe,toe)*42.);
  } else {
    col*=.93-.65*exp(-pow(max(0.,d-.73)*5.,2.));
    col+=vec3(.67,.07,.31)*exp(-abs(d-.975)*9.);
    vec2 q=vec2(x-stackX,p.y+.32);
    col*=1.-.94*exp(-dot(q,q)*6.);
    col+=.31*accent(p.x)*exp(-abs(abs(q.x)-.19)*14.-abs(p.y-.32)*1.8);
  }
`

const surfaces = `
  // Soft key above the audience, sky fill, two coloured edge lights.
  vec3 key=normalize(vec3(-.56,.84,.82));
  float ndl=dot(n,key), facing=max(0.,dot(n,eye));
  float rim=pow(1.-min(1.,facing),2.4);
  float spec=max(0.,dot(n,normalize(eye+key)));
  vec3 sky=mix(vec3(.30,.22,.42),vec3(.67,.71,.89),n.y*.5+.5);
  col=paint*(sky+.53*smoothstep(-.59,.91,ndl));
  col+=mix(vec3(.23,.70,1.),vec3(1.,.23,.60),.5+.5*n.x)*rim*(.36+.14*kick);
  col+=horizon*pow(max(0.,dot(n,normalize(vec3(.59,.52,-.76)))),3.)*.64;
  col+=vec3(.91,.86,.98)*pow(min(spec,1.),GLOSS)*SHINE;
#ifdef METAL
  col+=.29*accent(n.x)*pow(abs(n.x),5.)+.22*smoothstep(.4,.65,n.y);
#endif
#ifdef FUR
  col+=.034*(hash(floor(local.xy*535.)+floor(local.z*480.))-.5);
  col*=.78+.22*smoothstep(-.28,.18,local.y);
  col*=.66+.34*smoothstep(0.,.15,world.y);
  col+=.13*vec3(.58,.83,1.)*pow(max(0.,dot(n,normalize(vec3(-.44,.85,-.56)))),3.);
#endif
#ifdef JACKET
  // Occlusion from the overhanging head, in torso coordinates.
  col*=1.-.43*smoothstep(.015,.198,local.y);
#endif
#ifdef CHEEKS
  vec3 muzzle = vec3(abs(local.x)-.065,local.y+.092,local.z+.413);
  col*=1.-.34*exp(-dot(muzzle,muzzle)*66.);
#endif
`

const beams = `
  // Local +Y is the axis after the GLB conversion.
  float fade=1.-smoothstep(.0,4.15,local.y);
  float thickness=smoothstep(.025,.78,abs(dot(eye,n)));
  gl_FragColor=vec4(paint+.23,fade*thickness*(.29+kick*.15));
  return;
`

const meter = `
  float idx=round(abs(world.x)*10.53);
  float level=.148+.087*sin(idx*.59+beat*2.)+.065*cos(idx*.3-beat)+.13*kick+.086*side;
  if(world.y>level)discard;
  col=paint*(.76+world.y);
`

export function lights() {
  const uniforms = {
    zenith: { value: new T.Color() },
    horizon: { value: new T.Color() },
    haze: { value: new T.Color() },
    sun: { value: new T.Color() },
    beat: { value: 0 },
    time: { value: 0 },
    kick: { value: 0 },
    blink: { value: 0 },
    jump: { value: 0 },
    hit: { value: new T.Vector2() },
    stackX: { value: 0 },
    solo: { value: 1 },
  }
  const palette = [
    [0x331470, 0xff905f, 0xef518c, 0xfff7b0],
    [0x131f77, 0x90ffe6, 0x148be7, 0xffffde],
    [0x090733, 0xd549be, 0x55168c, 0x9afaff],
  ]
  function select(index: number) {
    const [z, h, a, s] = palette[index]
    uniforms.zenith.value.setHex(z, T.LinearSRGBColorSpace)
    uniforms.horizon.value.setHex(h, T.LinearSRGBColorSpace)
    uniforms.haze.value.setHex(a, T.LinearSRGBColorSpace)
    uniforms.sun.value.setHex(s, T.LinearSRGBColorSpace)
  }
  const materials = new Map<string, T.ShaderMaterial>()
  const shaders: Record<string, string> = {
    Twilight: twilight,
    Windows: buildings,
    Masonry: buildings,
    Distant: buildings,
    Deck: deck,
    Beam: beams,
    Meter: meter,
    Neon: 'col=paint*(1.13+kick*.18+side*.24)+.052;',
    Decals: 'col=paint;',
  }
  function paint(mesh: T.Mesh<T.BufferGeometry, T.Material>) {
    const name = mesh.material.name
    const key = ['Jacket', 'Patchy_coat'].includes(mesh.name) ? mesh.name : name
    if (!materials.has(key)) {
      const beam = name === 'Beam'
      const metal = name === 'Alloy' || name === 'Paint'
      const gloss = name === 'Onyx' || name === 'Balloon lacquer'
      const soft = name === 'Plush' || name === 'Velvet'
      const code = shaders[name] ?? surfaces
      materials.set(
        key,
        new T.ShaderMaterial({
          name,
          uniforms,
          vertexShader,
          defines: {
            EYES: name === 'Onyx' || name === 'Decals',
            CHEEKS: key === 'Patchy_coat',
            JACKET: key === 'Jacket',
            WINDOWS: name === 'Windows',
            DISTANT: name === 'Distant',
            METAL: metal,
            FUR: soft,
            GLOSS: gloss ? '57.' : metal ? '24.' : '9.',
            SHINE: gloss ? '.7' : metal ? '.48' : soft ? '.073' : '.16',
          },
          fragmentShader: common + code + 'gl_FragColor=vec4(col,1.);}',
          vertexColors: true,
          transparent: beam,
          depthWrite: !beam,
          blending: beam ? T.AdditiveBlending : T.NormalBlending,
        }),
      )
    }
    mesh.material.dispose()
    mesh.material = materials.get(key)!
  }
  return { uniforms, select, paint }
}
