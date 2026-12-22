import * as T from 'three'

// One tileable, trilinearly filtered field for air and water. Sample it in
// world space so the fine structure stays put as the camera rotates.
const size = 64
const data = new Uint8Array(size ** 3)
let seed = 285
for (let i = 0; i < data.length; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  data[i] = seed >>> 24
}
const volume = new T.Data3DTexture(data, size, size, size)
volume.format = T.RedFormat
volume.magFilter = volume.minFilter = T.LinearFilter
volume.wrapS = volume.wrapT = volume.wrapR = T.RepeatWrapping
volume.needsUpdate = true
export const field = { value: volume }
export const noise = `
  uniform highp sampler3D field;
  float eddy(vec3 p) {
    vec3 cell = floor(p), u = fract(p);
    return texture(field,(cell + u*u*(3.-2.*u) + .5)/64.).r;
  }
  float billow(vec3 p) {
    return .53*eddy(p) + .27*eddy(p.yzx*2.06+9.7)
         + .135*eddy(p.zxy*4.31-6.5) + .065*eddy(p*8.73);
  }
`
