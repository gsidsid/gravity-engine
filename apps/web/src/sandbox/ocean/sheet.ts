import { heightRange, patches } from './cascades.ts'

// A radial mesh centered on the vessel. Triangles share vertices across
// the full sheet, including the segment where the azimuth wraps.
export const sheet = { rings: 274, segments: 224, inner: 8, reach: 56000 } as const
const { rings, segments, inner, reach } = sheet
const radius = (r: number) => inner * Math.expm1((Math.log1p(reach / inner) * r) / rings)

// Each height is decoded from a byte and the three blending weights have
// unit Euclidean length, so their sum is at most sqrt(3).
export const patchLift = Math.ceil(
  Math.sqrt(3) * (128 / 127) * heightRange * (patches[0].metres + 1.4 * patches[1].metres),
)

/** Retain the full mesh for terrain coverage checks and other passes. */
export function oceanGrid() {
  const positions = new Float32Array((1 + rings * segments) * 3)
  const indices = new Uint16Array((rings * 2 - 1) * segments * 3)
  let head = 0
  for (let r = 0; r < rings; r++) {
    const distance = radius(r + 1)
    const row = r * segments + 1
    for (let i = 0; i < segments; i++) {
      const theta = (Math.PI * 2 * i) / segments
      const a = row + i,
        b = row + ((i + 1) % segments)
      positions[a * 3] = distance * Math.sin(theta)
      positions[a * 3 + 2] = distance * Math.cos(theta)
      indices[head++] = r ? a - segments : 0
      indices[head++] = a
      indices[head++] = b
      if (r) {
        indices[head++] = a - segments
        indices[head++] = b
        indices[head++] = b - segments
      }
    }
  }
  return { positions, indices }
}

// Every sector starts or ends on a quadrant boundary or lies entirely
// inside one quadrant. The extrema of x and z occur at its four corners.
const sectors = 16,
  perSector = segments / sectors,
  rows = 8
const bands = Math.ceil(rings / rows),
  all = (1 << sectors) - 1
const boxes = Array.from({ length: bands }, (_, band) => {
  const lo = radius(band * rows),
    hi = radius(Math.min(rings, (band + 1) * rows))
  const parts = Array.from({ length: sectors }, (_, i) => {
    const a = (2 * Math.PI * i) / sectors,
      b = (2 * Math.PI * (i + 1)) / sectors
    const bounds = (u: number, v: number) => {
      const min = Math.min(lo * u, lo * v, hi * u, hi * v),
        max = Math.max(lo * u, lo * v, hi * u, hi * v)
      return [(min + max) / 2, (max - min) / 2]
    }
    const [x, dx] = bounds(Math.sin(a), Math.sin(b)),
      [z, dz] = bounds(Math.cos(a), Math.cos(b))
    return { x, z, dx, dz }
  })
  // Same wave limits as the vertex shader. Allow for rounding of the
  // radius at the ends of the curl and the wind spectrum.
  return { parts, hi, curl: lo < 87 ? 4.01 / (lo * 0.031 + 0.22) : 0, lift: lo < 962 ? patchLift : 0 }
})

/** Build one camera-only index stream in the original ring and triangle
 * order. Keep a sector unless every displaced vertex is outside the same
 * side of the frustum. No reliance on the eye being above the waves. */
export function visibleWater(indices: Uint16Array, radiusM: number) {
  const packed = new Uint16Array(indices.length),
    masks = new Uint16Array(bands)
  const bend = 0.500001 / radiusM
  let previous: Uint16Array | undefined
  return (m: ArrayLike<number>, swell: number, roller: number) => {
    // Fall back on extreme transforms, including zoom beyond our
    // roundoff allowance in homogeneous clip space.
    if (!(swell >= 0 && swell < 64 && Math.abs(roller) < 64 && radiusM >= 1e6)) return indices
    for (let i = 0; i < 16; i++) if (!(Math.abs(m[i]) <= (i < 12 ? 12 : 524288))) return indices
    // Sixteen grouped swells reach 2.02 * swell. Breaker and wash
    // together add up to 3.12 * (swell + roller). Reserve four metres
    // for the jet, impact, churn and roundoff in the two clip tests.
    const lift = 4 + 6 * swell + 4 * Math.abs(roller)
    let changed = !previous
    for (let j = 0; j < bands; j++) {
      const band = boxes[j],
        drift = band.curl * swell
      const height = lift + band.lift + bend * (band.hi + 2 * drift) ** 2
      const top = height * (Math.abs(m[5]) + Math.abs(m[7]))
      const side = height * (Math.abs(m[4]) + Math.abs(m[7]))
      let mask = 0
      for (let i = 0; i < sectors; i++) {
        const p = band.parts[i],
          dx = p.dx + drift,
          dz = p.dz + drift
        const w = m[3] * p.x + m[11] * p.z + m[15] + Math.abs(m[3]) * dx + Math.abs(m[11]) * dz + 1
        if (Math.abs(m[0] * p.x + m[8] * p.z + m[12]) > w + side + Math.abs(m[0]) * dx + Math.abs(m[8]) * dz)
          continue
        if (Math.abs(m[1] * p.x + m[9] * p.z + m[13]) > w + top + Math.abs(m[1]) * dx + Math.abs(m[9]) * dz)
          continue
        mask |= 1 << i
      }
      if (mask !== masks[j]) changed = true
      masks[j] = mask
    }
    if (!changed) return previous!
    // Copy contiguous runs, including adjacent rings, in a single set().
    let head = 0,
      start = 0,
      cursor = 0
    function flush() {
      if (cursor > start) {
        packed.set(indices.subarray(start, cursor), head)
        head += cursor - start
      }
    }
    for (let r = 0; r < rings; r++) {
      const mask = masks[Math.floor(r / rows)],
        span = perSector * (r ? 6 : 3)
      if (mask === all) {
        cursor += span * sectors
        continue
      }
      if (!mask) {
        flush()
        cursor += span * sectors
        start = cursor
        continue
      }
      for (let i = 0; i < sectors; i++) {
        if (mask & (1 << i)) cursor += span
        else {
          flush()
          cursor += span
          start = cursor
        }
      }
    }
    flush()
    previous = head === indices.length ? indices : packed.subarray(0, head)
    return previous
  }
}
