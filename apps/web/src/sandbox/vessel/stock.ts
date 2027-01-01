import { digest } from '../../raysynapse/detailStock.ts'
import { extendGear, type GearMotion } from '../undercarriage/articulation.ts'
import { resolveHull, type HullShape } from './shape.ts'
import { vesselAsset } from './stockAsset.ts'

// All values are exact Float32 channels. The colour alpha already holds
// the sky visibility baked from the author's double-precision triangles.
export const channels = { position: 3, normal: 3, color: 4, uv: 2, uv2: 2, plate: 3 } as const
type Field = keyof typeof channels
type Layout = {
  vertices: number
  indices: number
  offset: number
  sizes: number[]
  coarse: number
  closed: number
  narrow?: boolean
  joints?: GearMotion['pieces']
}
export type VesselAsset = {
  url: string
  bytes: number
  unpacked: number
  payload: string
  parts: Record<string, Layout>
}
export type StockPart = Record<Field, Float32Array<ArrayBuffer>> & {
  indices: Uint16Array | Uint32Array
  light: undefined
  coarse: number
  closed: number
  motion?: GearMotion
}

async function fetchArchive(asset: VesselAsset, signal: AbortSignal) {
  const response = await fetch(asset.url, { signal, redirect: 'error', priority: 'low' })
  if (!response.ok || signal.aborted) return
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length === asset.bytes && !signal.aborted) return bytes
}

async function fetchParts(asset: VesselAsset, signal: AbortSignal, downloaded: () => void) {
  const [bytes, { MeshoptDecoder: decoder }] = await Promise.all([fetchArchive(asset, signal), import('meshoptimizer/decoder')])
  if (!bytes || signal.aborted) return
  downloaded()
  if (await digest(bytes) !== asset.payload || signal.aborted) return
  const stream = new Response(bytes).body!.pipeThrough(new DecompressionStream('gzip'), { signal })
  const [data] = await Promise.all([new Response(stream).arrayBuffer(), decoder.ready])
  if (data.byteLength !== asset.unpacked) return
  // Keep only meshopt bytes between mounts. A recovery, refit or a new
  // landing rig gets its own writable buffers, including the joint poses.
  return (name: string): StockPart => {
    const { vertices, indices, offset, sizes, coarse, closed, joints, narrow } = asset.parts[name]
    let at = offset, channel = 0
    function next() {
      const size = sizes[channel++]
      const src = new Uint8Array(data, at, size)
      at += size
      return src
    }
    function read(stride: number) {
      const array = new Float32Array(vertices * stride)
      decoder.decodeVertexBuffer(new Uint8Array(array.buffer), vertices, stride * 4, next())
      return array
    }
    const fields = {} as Record<Field, Float32Array<ArrayBuffer>>
    for (const key of Object.keys(channels) as Field[]) fields[key] = read(channels[key])
    let motion: GearMotion | undefined
    if (joints) {
      motion = { pieces: structuredClone(joints), local: fields.position, normals: fields.normal }
      fields.position = new Float32Array(motion.local.length)
      fields.normal = new Float32Array(motion.normals.length)
      extendGear(motion, fields.position, fields.normal)
    }
    const index = narrow ? new Uint16Array(indices) : new Uint32Array(indices)
    decoder.decodeIndexSequence(new Uint8Array(index.buffer), indices, index.BYTES_PER_ELEMENT, next())
    return { ...fields, indices: index, light: undefined, coarse, closed, motion }
  }
}

const standard = JSON.stringify(resolveHull())

export function vesselStock(asset?: VesselAsset) {
  let pending: Promise<void> | undefined, controller: AbortController | undefined
  let parts: Awaited<ReturnType<typeof fetchParts>>
  let local = false
  function prepare() {
    if (!asset || !globalThis.crypto?.subtle || typeof DecompressionStream === 'undefined') return
    if (!pending) {
      const request = controller = new AbortController()
      pending = fetchParts(asset, request.signal, () => { local = true }).then(read => {
        if (!request.signal.aborted) parts = read
      }).catch(() => request.abort()).finally(() => { controller = undefined })
    }
    return pending
  }
  // Only yield to work already on this machine. The adapter can win
  // against the last local decompression tasks even on a cache hit.
  function finishLocal() {
    if (local && controller) return pending
  }
  function group(names: readonly string[], shape?: HullShape) {
    // Assembly is synchronous. A late transfer should neither hold up
    // the first image nor compete with the rest of a slow launch.
    if (!parts || !asset) { controller?.abort(); return }
    if (!names.every(name => Object.hasOwn(asset.parts, name))) return
    if (shape && JSON.stringify(shape) !== standard) return
    try { return names.map(parts) }
    catch { parts = undefined }
  }
  return { prepare, finishLocal, group, part: (name: string, shape?: HullShape) => group([name], shape)?.[0] }
}

export const stock = vesselStock(vesselAsset)
