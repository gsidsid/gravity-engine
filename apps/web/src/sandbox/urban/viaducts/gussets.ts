import type { Works } from '../../port/kit'

// Half-width of the open break in the terrace edge rail.
const roadway = 9.8
const walkway = 4.55

// The diagonal between (+halfWidth,-50) and (-halfWidth,+50) is the
// intersection of the two portal frames. Slice only stock prototypes,
// never world-scale geometry. Edge points inherit coating and UVs.
export function divide(g: Works, w: number, far: boolean) {
  const t = g.g,
    triangles = t.idx.slice()
  t.idx.length = 0
  const side = far ? -1 : 1
  const stride = t.pos.length / 3,
    intersections = new Map<number, number>()
  // The original intervals address only the unsplit stock. Propagate
  // the trace from the edge itself, never from an incidental world Y.
  // A common diagonal cannot then melt one triangle but frost the next.
  const warm = g.heated?.length ? new Uint8Array(stride) : undefined
  if (warm) for (const [start, end] of g.heated!) warm.fill(1, start, end)
  function cut(a: number, b: number, toward: number) {
    const key = Math.min(a, b) * stride + Math.max(a, b)
    const previous = intersections.get(key)
    if (previous !== undefined) return previous
    const vertex = t.edgePoint(a, b, toward)
    if (warm?.[a] && warm[b]) {
      const runs = g.heated!, last = runs.at(-1)
      if (last && last[1] === vertex) last[1]++
      else runs.push([vertex, vertex + 1])
    }
    const k = 3 * vertex,
      n = t.norm
    const length = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1
    n[k] /= length
    n[k + 1] /= length
    n[k + 2] /= length
    intersections.set(key, vertex)
    return vertex
  }
  const distance = (i: number) => {
    const d = side * (t.pos[3 * i] * 50 + t.pos[3 * i + 2] * w)
    return Math.abs(d) < 1e-8 ? 0 : d
  }
  const polygon: number[] = []
  for (let i = 0; i < triangles.length; i += 3) {
    polygon.length = 0
    let a = triangles[i + 2],
      u = distance(a)
    for (let j = i; j < i + 3; j++) {
      const b = triangles[j],
        v = distance(b)
      if (u * v < 0) polygon.push(cut(a, b, u / (u - v)))
      if (v <= 0) polygon.push(b)
      a = b
      u = v
    }
    for (let j = 2; j < polygon.length; j++) t.idx.push(polygon[0], polygon[j - 1], polygon[j])
  }
}

// Survey columns in a placement matrix. The abutment is plumb even
// on a steep rackway. All vertical offsets remain real-world metres.
function frame(
  out: Float32Array,
  j: number,
  ux: number,
  uz: number,
  dx: number,
  dy: number,
  dz: number,
  x: number,
  y: number,
  z: number,
) {
  out[j] = ux
  out[j + 1] = 0
  out[j + 2] = uz
  out[j + 3] = 0
  out[j + 4] = 0
  out[j + 5] = 1
  out[j + 6] = 0
  out[j + 7] = 0
  out[j + 8] = dx
  out[j + 9] = dy
  out[j + 10] = dz
  out[j + 11] = 0
  out[j + 12] = x
  out[j + 13] = y
  out[j + 14] = z
  out[j + 15] = 1
}

/** Match the exact four curb corners, even if the bridge is oblique
 * to both terraces. A parallel pair needs just one affine placement.
 * For two differently oriented ports, the two triangular prisms share
 * a diagonal, translation and vertical axis. Neither side protrudes
 * over the curb or leaves a triangular gap beneath the wheels. */
export function fitSpan(row: readonly number[], i: number, outward: Float32Array, full: Float32Array) {
  const [x, y, z, bx, by, bz, width, kind] = row
  const dx = bx - x,
    dy = by - y,
    dz = bz - z
  const k = i * 4,
    j = i * 16
  let ax = outward[k + 1],
    az = -outward[k],
    cx = -outward[k + 3],
    cz = outward[k + 2]
  if (!(ax || az) || !(cx || cz)) {
    // A survey imported without a matching ward can still have a
    // stand-alone span. Use a square sill at any unsurveyed end.
    const run = Math.hypot(dx, dz)
    if (!(ax || az)) {
      ax = dz / run
      az = -dx / run
    }
    if (!(cx || cz)) {
      cx = dz / run
      cz = -dx / run
    }
  }
  const r = kind === 0 ? roadway : walkway
  const stretch = r / width
  const skewX = r * (ax - cx),
    skewZ = r * (az - cz)
  const mx = (x + bx + skewX) * 0.5,
    my = (y + by) * 0.5,
    mz = (z + bz + skewZ) * 0.5
  frame(full, j, ax * stretch, az * stretch, (dx + skewX) / 100, dy / 100, (dz + skewZ) / 100, mx, my, mz)
  if (Math.abs(skewX) + Math.abs(skewZ) < 0.00001) return
  const other = new Float32Array(16)
  frame(other, 0, cx * stretch, cz * stretch, (dx - skewX) / 100, dy / 100, (dz - skewZ) / 100, mx, my, mz)
  return other
}

type Heading = { dx: number; dz: number }
type Ramp = Heading & { x: number; z: number; y: number; run: number; grade: number }
// Invert the two horizontal placement matrices for a point on a ramp.
// Approaching at an angle, the left and right lanes roll onto the
// abutment at different times. Measuring from the centre alone would
// leave wheels suspended, or have the chassis enter the road surface.
export function deckHeight(a: Heading, p: Ramp, b: Heading) {
  const dx = p.dx * p.run,
    dz = p.dz * p.run
  const skewX = roadway * (a.dz - b.dz),
    skewZ = roadway * (b.dx - a.dx)
  const first = (dx + skewX) * a.dx + (dz + skewZ) * a.dz
  const last = (dx - skewX) * b.dx + (dz - skewZ) * b.dz
  const rise = p.grade * p.run
  return (x: number, z: number) => {
    const u = x - p.x,
      v = z - p.z
    const t = (u * a.dx + v * a.dz) / first
    const side = (u - t * (dx + skewX)) * a.dz - (v - t * (dz + skewZ)) * a.dx
    const ratio = side <= roadway * (1 - 2 * t) ? t : 1 + ((u - dx) * b.dx + (v - dz) * b.dz) / last
    return p.y + rise * Math.max(0, Math.min(1, ratio))
  }
}

/** Matching bearer transform. Do not scale the 278 mm expansion joint
 * by the length of the span. Its transverse axis follows the abutment,
 * the sliding axis follows the local direction and grade of travel. */
export function seat(out: Float32Array, body: Float32Array, j: number, sign: number) {
  const dx = body[j + 8],
    dy = body[j + 9],
    dz = body[j + 10]
  const t = sign / Math.hypot(dx, dy, dz)
  frame(
    out,
    0,
    sign * body[j],
    sign * body[j + 2],
    dx * t,
    dy * t,
    dz * t,
    body[j + 12] - sign * dx * 50,
    body[j + 13] - sign * dy * 50,
    body[j + 14] - sign * dz * 50,
  )
}
