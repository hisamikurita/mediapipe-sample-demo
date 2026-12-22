// Keys also name the Blender exports and the stills made by art/render.mjs.
export const vehicles = {
  racer: 'オープンカー',
  buggy: 'バギー',
  bike: 'バイク',
  tandem: 'タンデム',
} as const
export type Vehicle = keyof typeof vehicles
export const vehicleIds = Object.keys(vehicles) as Vehicle[]
export const twoWheels = (id: Vehicle) => id === 'bike' || id === 'tandem'

// Speeds in m/s, acceleration in m/s². Mass and response are relative
// to the roadster. Smaller drift keeps a straight line through a bend.
export const specs = {
  racer:  { speed: 51,   acceleration: 13,   mass: 1,    response: 1,    drift: 1,    type: 'バランス型' },
  buggy:  { speed: 48,   acceleration: 12,   mass: 1.55, response: .87,  drift: .81,  type: '重量級' },
  bike:   { speed: 57, acceleration: 15.2, mass: .58,  response: 1.26, drift: 1.18, type: '軽量スピード型' },
  tandem: { speed: 53,   acceleration: 12.2, mass: .92,  response: .93,  drift: .59,  type: '安定型' },
} as const satisfies Record<Vehicle, object>

// The rival paint numbers also index the colour-matched fallback images.
export const paints = ['#ffbf16', '#089fa2', '#de4644', '#4469bd', '#393854', '#ee5940', '#2660dd', '#ff842c']
export const rivalGrid: Vehicle[] = ['racer', 'buggy', 'bike', 'racer', 'racer', 'buggy', 'bike']
export const titleAngles = { racer: 2.43, buggy: 2.43, bike: 2.19, tandem: 1.91 }
export const titleImage = (id: Vehicle) => id === 'racer' ? 'harbour' : 'title-' + id
export const rearImage = (id: Vehicle) => id === 'racer' ? 'car-0' : 'rear-' + id

// Convex right half in metres, from nose to tail. Follow tyres, frame and
// bumpers, excluding mirrors, the driver's head, balloon and boost effects.
const sides = {
  racer: [[0.88, 1.815], [1.12, 1.51], [1.18, 1.29], [1.18, -1.29], [1.12, -1.51], [0.89, -1.84]],
  buggy: [[0.69, 1.64], [1.19, 1.55], [1.31, 1.32], [1.31, -1.32], [1.19, -1.55], [0.69, -1.64]],
  bike: [[0.1, 1.29], [0.26, 1.04], [0.46, 0.46], [0.46, -0.85], [0.34, -1.19], [0.18, -1.4]],
  tandem: [[0.1, 1.64], [0.26, 1.39], [0.46, 0.81], [0.46, -1.2], [0.34, -1.54], [0.18, -1.75]],
}
export const outlines = Object.fromEntries(vehicleIds.map((id) => {
  const half = sides[id]
  return [id, [...half, ...half.slice().reverse().map(([x, z]) => [-x, z])]]
})) as Record<Vehicle, number[][]>
