import * as T from 'three'
import { trackAttributes, type MeshRequest, type MeshReply, type TrackResult } from './track-mesh'

const reduced = new WeakMap<T.BufferGeometry, T.BufferGeometry>()

function applyDetail(full: T.BufferGeometry, indices: Uint32Array) {
  if (indices.length >= full.index!.count * .9) return
  const geo = new T.BufferGeometry()
  // Both levels share the original GPU buffers except for the element list.
  for (const [name, attribute] of Object.entries(full.attributes)) geo.setAttribute(name, attribute)
  geo.setIndex(new T.BufferAttribute(indices, 1))
  geo.boundingBox = full.boundingBox
  geo.boundingSphere = full.boundingSphere
  reduced.set(full, geo)
}

export function detailSwitch(mesh: T.Mesh) {
  const full = mesh.geometry
  return (far: boolean) => {
    mesh.geometry = far ? reduced.get(full) ?? full : full
  }
}

export function prepareMeshes(track: Map<T.BufferGeometry, boolean>, detail: Set<T.BufferGeometry>) {
  const road = [...track.keys()], meshes = [...detail]
  const points = (geo: T.BufferGeometry) => geo.getAttribute('position').array as Float32Array
  const job: MeshRequest = {
    track: road.map(geo => ({ points: points(geo), ribbon: track.get(geo)! })),
    detail: meshes.map(geo => ({ points: points(geo), indices: new Uint32Array(geo.index!.array) })),
  }
  const apply = (results: TrackResult[]) => {
    results.forEach(({ lane, camber }, i) => {
      if (camber) {
        road[i].setAttribute('axle', new T.BufferAttribute(lane, 4))
        road[i].setAttribute('camber', new T.BufferAttribute(camber, 1))
      } else road[i].setAttribute('strand', new T.BufferAttribute(lane, 4))
    })
  }
  return new Promise<void>(resolve => {
    let worker: Worker | undefined
    let ready = false
    const finish = () => {
      worker?.terminate()
      clearTimeout(timer)
      if (!ready) apply(job.track.map(trackAttributes))
      resolve()
    }
    const timer = setTimeout(finish, 6000)
    try {
      worker = new Worker(new URL('./mesh.worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = worker.onmessageerror = finish
      worker.onmessage = ({ data }: MessageEvent<MeshReply>) => {
        if ('track' in data) {
          apply(data.track)
          ready = true
          resolve()
        } else {
          data.reduced.forEach((index, i) => applyDetail(meshes[i], index))
          finish()
        }
      }
      // Keep vertex positions available for drawing and the synchronous
      // fallback. Only the copied indices are given up to the worker.
      worker.postMessage(job, job.detail.map(part => part.indices.buffer as ArrayBuffer))
    } catch { finish() }
  })
}
