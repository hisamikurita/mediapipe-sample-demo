import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { trackAttributes, type MeshRequest, type MeshReply } from './track-mesh'

const send = (reply: MeshReply, transfer: ArrayBufferLike[]) =>
  self.postMessage(reply, { transfer: transfer as ArrayBuffer[] })

self.onmessage = async ({ data }: MessageEvent<MeshRequest>) => {
  const track = data.track.map(trackAttributes)
  // Release the first scene as soon as the water and tunnel coordinates
  // are ready. The originals can render while the lighter indices are built.
  send({ track }, track.flatMap(({ lane, camber }) => camber ? [lane.buffer, camber.buffer] : [lane.buffer]))
  if (!MeshoptSimplifier.supported) return send({ reduced: [] }, [])
  await MeshoptSimplifier.ready
  const reduced = data.detail.map(({ indices, points }) => {
    const count = Math.floor(indices.length * .28 / 3) * 3
    return MeshoptSimplifier.simplify(indices, points, 3, count, .009, ['RegularizeLight'])[0]
  })
  send({ reduced }, reduced.map(index => index.buffer))
}
