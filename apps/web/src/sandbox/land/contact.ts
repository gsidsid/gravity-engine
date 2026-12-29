import { soilBytes } from '../simulation/survey.ts'

type Covers = { grass: Float32Array; mineral: Float32Array; earth: Float32Array; burnt: Float32Array }
type Axis = { indices: Uint16Array; weights: Float32Array; edges: Float64Array; uv: Float32Array; span: Float64Array }
export function axisSpace(n: number): Axis {
  return {
    indices: new Uint16Array(n), weights: new Float32Array(n),
    edges: new Float64Array(n), uv: new Float32Array(n), span: new Float64Array(n),
  }
}

const words = (a: Float32Array | Uint8Array) => new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4)

// A cover is constant only when every fine sample and every surveyed
// corner of its footprint agree. Include the outer interpolation strip.
// Check the four raw words, including signed zero. Soil is already a byte
// on the wire, so check a whole tuple at once before expanding it.
function constant(
  grid: Float32Array, src: Uint32Array, offset: number, soil: boolean,
  width: number, xs: Uint16Array, zs: Uint16Array,
) {
  const b = words(grid), k = 4 * (zs[0] * width + xs[0])
  const a = b[k], c = b[k + 1], d = b[k + 2], e = b[k + 3]
  if (soil) {
    const first = src[offset]
    const bytes = new Uint8Array(src.buffer, src.byteOffset + offset * 4, 4)
    for (let i = 0; i < 4; i++)
      if (!Object.is(grid[k + i], Math.fround(bytes[i] / 255))) return false
    for (let i = offset + 3; i < src.length; i += 3) if (src[i] !== first) return false
  } else {
    for (let i = 0; i < 4; i++)
      if (!Number.isFinite(grid[k + i]) || Object.is(grid[k + i], -0)) return false
    for (let i = offset; i < src.length; i += 8)
      if (src[i] !== a || src[i + 1] !== c || src[i + 2] !== d || src[i + 3] !== e) return false
  }
  for (let z = zs[0]; z <= zs[zs.length - 1] + 1; z++)
    for (let x = xs[0]; x <= xs[xs.length - 1] + 1; x++) {
      const j = 4 * (z * width + x)
      if (b[j] !== a || b[j + 1] !== c || b[j + 2] !== d || b[j + 3] !== e) return false
    }
  return true
}

/** Per moving mesh. A new grid, changed source, incomplete packet or lost
 * certificate always gets the ordinary write. The binder independently
 * checks the actual dynamic buffers, including after an excavation. */
export function contactWindow() {
  const xs = axisSpace(257), zs = axisSpace(257)
  const keep = { pasture: false, arid: false, earth: false, burnt: false }
  const known = new WeakMap<Covers, number>()
  let verified = 0
  function check(
    width: number, base: Covers, out: Covers, biomes?: Float32Array, soils?: Uint8Array,
  ) {
    const prior = known.get(out) ?? 0
    known.delete(out)
    verified = 0
    if (!biomes || !soils || biomes.length !== 257 * 257 * 8 || soilBytes !== 12 ||
        soils.length !== 257 * 257 * 12 || soils.byteOffset % 4) {
      keep.pasture = keep.arid = keep.earth = keep.burnt = false
      return false
    }
    const b = words(biomes), s = words(soils), k = 4 * (zs.indices[0] * width + xs.indices[0])
    function held(bit: number, grid: Float32Array, values: Float32Array, src: Uint32Array, offset: number) {
      if (!constant(grid, src, offset, src === s, width, xs.indices, zs.indices)) return false
      verified |= bit
      return !!(prior & bit) && Object.is(values[0], grid[k]) && Object.is(values[1], grid[k + 1]) &&
        Object.is(values[2], grid[k + 2]) && Object.is(values[3], grid[k + 3])
    }
    keep.pasture = held(1, base.grass, out.grass, b, 0)
    keep.arid = held(2, base.mineral, out.mineral, b, 4)
    keep.earth = held(4, base.earth, out.earth, s, 0)
    keep.burnt = held(8, base.burnt, out.burnt, s, 2)
    return keep.pasture && keep.arid && keep.earth && keep.burnt
  }
  // Invalid coverage or height can abort a refill part-way through.
  // Only the finished object may carry a certificate into the next one.
  function done(out: Covers) { if (verified) known.set(out, verified) }
  // External edits to a completed grid invalidate both the upload
  // shortcuts and the next packet's permission to reuse this storage.
  function invalidate(out: Covers) {
    known.delete(out)
    verified = 0
    keep.pasture = keep.arid = keep.earth = keep.burnt = false
  }
  return { xs, zs, keep, check, done, invalidate }
}
