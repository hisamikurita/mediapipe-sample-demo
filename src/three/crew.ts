import * as T from 'three'

type Outfit = 'marine' | 'pizza' | 'suit' | 'bones'
export const outfits: Outfit[] = ['marine', 'pizza', 'suit', 'bones', 'pizza', 'marine', 'bones']
const inks = { marine: 0x1251df, pizza: 0xffbf0c, suit: 0x232330, bones: 0x242227 }
const hearts = { marine: 0x1154ff, pizza: 0xffce00, suit: 0x103be0, bones: 0xff701d }
const prints = new Map<Outfit, T.Texture>()

// A seamless two-by-two repeat, drawn once at textile resolution. The blue
// of a life ring's centre is the same dye as the fabric underneath.
function textile(id: Outfit) {
  if (prints.has(id)) return prints.get(id)!
  const tile = document.createElement('canvas')
  tile.width = tile.height = 512
  const c = tile.getContext('2d')!
  c.fillStyle = '#' + inks[id].toString(16)
  c.fillRect(0, 0, 512, 512)
  c.lineJoin = c.lineCap = 'round'
  function disc(x: number, y: number, r: number, fill: string, line = '') {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fillStyle = fill
    c.fill()
    if (line) { c.strokeStyle = line; c.stroke() }
  }
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(128 + i % 2 * 256, 128 + Math.floor(i / 2) * 256)
    const dir = i === 0 || i === 3 ? 1 : -1
    if (id === 'marine') {
      c.rotate(.15 * dir)
      if (dir > 0) {
        c.strokeStyle = 'white'
        c.lineWidth = 17
        c.beginPath()
        c.arc(0, -59, 21, 0, Math.PI * 2)
        c.stroke()
        c.stroke(new Path2D('M0 -37V71 M-34 -18H34 M-67 26 Q-57 57 0 73 Q57 57 67 26'))
        c.fillStyle = 'white'
        c.fill(new Path2D('M-75 3L-90 48L-40 24Z M75 3L90 48L40 24Z'))
      } else {
        c.lineCap = 'butt'
        c.lineWidth = 43
        for (let j = 0; j < 8; j++) {
          c.beginPath()
          c.arc(0, 0, 62, j * Math.PI / 4, (j + 1) * Math.PI / 4 + .012)
          c.strokeStyle = j % 2 ? '#ff3831' : 'white'
          c.stroke()
        }
      }
    } else if (id === 'pizza') {
      c.rotate(.56 * dir)
      c.strokeStyle = '#853610'
      c.lineWidth = 5
      const wedge = new Path2D('M-77 51 L-7 -96 Q0 -109 7 -96 L77 51 Q0 88 -77 51Z')
      c.fillStyle = '#ffda43'
      c.fill(wedge)
      c.stroke(wedge)
      for (const [x,y] of [[0,-34],[-28,24],[29,20]]) disc(x,y,16,'#f14326','#7e3012')
      for (const [x,y] of [[-2,2],[3,46],[25,-9]]) disc(x,y,4,'#d07523')
      const crust = new Path2D('M-75 40 Q0 71 75 40 C95 32 101 62 86 68 Q0 102 -86 68 C-101 62 -95 32 -75 40Z')
      c.fillStyle = '#f88618'
      c.fill(crust)
      c.stroke(crust)
    } else if (id === 'bones') {
      c.rotate(.66 * dir)
      c.fillStyle = 'white'
      c.fillRect(-73, -15, 146, 30)
      for (const x of [-67,67]) for (const y of [-16,16]) disc(x,y,21,'white')
    }
    c.restore()
  }
  const tex = new T.CanvasTexture(tile)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  prints.set(id, tex)
  return tex
}

function dress(mesh: T.Mesh, id: Outfit) {
  const name = mesh.name
  const mat = mesh.material as T.MeshStandardMaterial
  if (name === 'Heart_balloon') {
    mat.vertexColors = false
    mat.color.setHex(hearts[id])
    return
  }
  const head = name === 'Patchy_coat'
  const torso = name === 'Patchy_at_the_wheel'
  const arm = name.startsWith('RiderPaw')
  if (!head && !torso && !arm && !['Stance','SeatedFeet'].includes(name)) return
  if (id === 'suit' && head) return
  const plain = id === 'suit' || (id === 'bones' && torso)
  mat.onBeforeCompile = shader => {
    shader.uniforms.fabric = { value: textile(id) }
    shader.uniforms.cut = { value: head ? 0 : torso ? 1 : arm ? 2 : 3 }
    shader.uniforms.printed = { value: !plain }
    shader.uniforms.cuffs = { value: id === 'suit' }
    shader.vertexShader = 'varying vec3 cloth;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncloth = position;')
    shader.fragmentShader = 'varying vec3 cloth; uniform sampler2D fabric; uniform int cut; uniform bool printed, cuffs;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      if (diffuseColor.r < .65) {
        vec2 uv;
        if (cut == 0) {
          vec3 n = normalize(cloth / vec3(.521,.444,.435));
          uv = vec2(atan(n.x,-n.z)*1.114, asin(clamp(n.y,-1.,1.))*1.114);
          uv += vec2(.18,.08 + .073*sin(4.*atan(n.x,-n.z)));
        } else if (cut == 1) {
          uv = vec2(atan(cloth.x,.14-cloth.z)*.7958,cloth.y*3.) + vec2(.24,.18);
        } else {
          uv = vec2(cloth.x + .7*cloth.y, cloth.z - .45*cloth.y)*3.35 + .24;
        }
        vec3 dye = textureGrad(fabric,uv,fract(dFdx(uv)+.5)-.5,fract(dFdy(uv)+.5)-.5).rgb;
        if (!printed) dye = vec3(.015,.015,.021);
        if (cuffs && cut==2 && cloth.z < -.38) dye = diffuseColor.rgb;
        diffuseColor.rgb = dye;
      }`).replace('#include <opaque_fragment>', `
        outgoingLight = mix(outgoingLight, diffuseColor.rgb, .26);
        #include <opaque_fragment>
      `)
  }
}

export function fitDriver(root: T.Object3D, kit: T.Group, outfit?: Outfit) {
  const head = root.getObjectByName('PatchyHead')!
  const body = root.getObjectByName('Patchy_at_the_wheel')!.parent!
  const piece = (name: string) => kit.getObjectByName(name)!.clone()
  for (const name of ['Patchy_muzzle', 'Patchy_eyes_and_nose', 'Patchy_catchlights'])
    head.getObjectByName(name)!.removeFromParent()
  const eyes = piece('Eyes'), highlights = piece('Spark'), squeeze = piece('Squeeze'), tongue = piece('Tongue')
  head.add(piece('Muzzle'), piece('Nose'), eyes, highlights, squeeze, tongue)
  if (outfit === 'suit') {
    head.add(piece('Spectacles'))
    body.add(piece('Lapels'))
  } else if (outfit === 'bones') body.add(piece('Ribs'))
  if (outfit) root.traverse(node => {
    if (node instanceof T.Mesh) {
      const base = node.material
      node.material = base.clone()
      node.material.onBeforeCompile = base.onBeforeCompile
      node.material.customProgramCacheKey = base.customProgramCacheKey
      dress(node, outfit)
    }
  })
  squeeze.visible = tongue.visible = false
  return (joy: number, time: number, recoil: number) => {
    squeeze.visible = joy > .67 || recoil > .27
    eyes.visible = highlights.visible = !squeeze.visible
    tongue.visible = joy > .04 && recoil < .1
    tongue.scale.y = .14 + .9 * joy
    tongue.rotation.z = Math.sin(time * 21) * .14 * joy
  }
}
