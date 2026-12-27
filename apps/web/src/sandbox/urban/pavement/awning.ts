import type { Works } from '../../port/kit'
import { atrium, cottage } from '../roofline/patterns'
import { casting, dispatch } from '../roofline/trades/plans'
import type { Footprint } from './survey'

// Positive distance is in shelter. Carry the exterior falloff past the
// shader's two metre windblown fringe before reverting to open pavement.
type Edge = [x: number, z: number, k: number]
type Roof = { west: number; east: number; south: number; north: number; sides: Edge[] }
const fringe = 2.08
const exposed: Edge = [0, 0, -fringe]
const eps = 1e-8

function projections(lots: readonly Footprint[], dx: number, dz: number) {
  const roofs: Roof[] = []
  for (const { awning } of lots) {
    if (!awning) continue
    const [x, z, u, v, h, family, k, turn] = awning
    const c = [1, 0, -1, 0][turn],
      s = [0, 1, 0, -1][turn]

    // Local +Z is always towards the entrance. Extend the inboard
    // boundary behind the lintel: a solid wall is never a drip edge.
    function cover(at: number, half: number, back: number, front: number, fold = 0) {
      const lateral = c * x - s * z + at,
        outward = s * x + c * z
      const left: Edge = [c, -s, half - lateral],
        right: Edge = [-c, s, half + lateral],
        lip: Edge = [-s, -c, front + outward]
      const sides: Edge[] = [lip, left, right, [s, c, -back - outward]]
      if (fold)
        for (const flank of [left, right]) {
          sides.push([
            (flank[0] + lip[0]) * Math.SQRT1_2,
            (flank[1] + lip[1]) * Math.SQRT1_2,
            (flank[2] + lip[2] - fold) * Math.SQRT1_2,
          ])
        }
      // The inlay cutter supplies unsigned bounds, the vertices are signed.
      const depth = (front - back) / 2,
        mid = (front + back) / 2,
        a = dx * (x + at * c + mid * s),
        b = dz * (z - at * s + mid * c),
        w = (s ? depth : half) + fringe,
        r = (s ? half : depth) + fringe
      roofs.push({ west: a - w, east: a + w, south: b - r, north: b + r, sides })
    }

    if (family === 3 || family === 4) {
      const hall = (family === 3 ? casting : dispatch)(k, u, v, h, true, false)
      const axis = family === 3 ? hall.x : 0
      // Furnace and depot canopies span both shutters. The furnace ridge
      // is off-axis, as is its smaller fire exit canopy on the rear lane.
      cover(axis, (hall.w + (family === 3 ? 1.05 : 2.64)) / 2, hall.b - 3.24, hall.brim)
      cover(axis, 1.71, hall.a - 1.265, hall.a + 2.4)
    } else if (family === 2) {
      // Continuous projecting occupied slab above the open arcade.
      cover(0, u - 0.2565, 0.257 - v, v - 0.685)
    } else if (family === 0) {
      cover(0, 2.665, v - 6.21, v - 0.876, 0.659)
      cover(0, 1.646, 0.4265 - v, 3.7 - v)
      for (const hand of [-1, 1]) {
        const q = cottage(u, v, h, k, hand, true, false)
        cover(q.x - hand * 0.043, (q.w - 0.581) / 2, q.b - 2.31, q.lip - 0.284)
      }
    } else if (family === 1) {
      cover(0, 4.57, v - 6.56, v - 0.913)
      for (const hand of [-1, 1]) {
        const q = atrium(u, v, h, k, hand, true, false)
        cover(q.x - hand * 1.199, (q.w - 3.348) / 2, q.b - 2.31, q.b + 1.714)
      }
    }
  }
  return roofs
}

// On a given triangle the sheltered distance is the largest of the
// individual canopies' distances to their nearest edge. Split only where
// the winning edge changes. In particular a drain crossing a drip line
// gets exactly the same fade as its neighbours, irrespective of its width.
export function eaves(g: Works, lots: readonly Footprint[], dx: number, dz: number) {
  const roofs = projections(lots, dx, dz)
  if (!roofs.length) return
  const shell = g.g,
    { pos, idx } = shell,
    { uv, tint, plate } = shell.content()
  const near: Roof[] = []
  const distance = (i: number, edge: Edge) => pos[3 * i] * edge[0] + pos[3 * i + 2] * edge[1] + edge[2]

  // Cut an existing triangle without repainting the new corners. Preserve
  // both its original occlusion gradient and its normal / stock attributes.
  function divide(poly: number[], a: Edge, b: Edge, lower: (piece: number[]) => void) {
    const above: number[] = [],
      below: number[] = []
    let i = poly[poly.length - 1],
      p = distance(i, a) - distance(i, b)
    for (const j of poly) {
      const q = distance(j, a) - distance(j, b)
      if ((p < -eps && q > eps) || (p > eps && q < -eps)) {
        const cross = shell.edgePoint(i, j, p / (p - q))
        // Shell.edgePoint interpolates finishes but omits panel IDs.
        if (plate.length === cross * 3) plate.push(0, 0, 0)
        above.push(cross)
        below.push(cross)
      }
      if (q >= -eps) above.push(j)
      if (q <= eps) below.push(j)
      i = j
      p = q
    }
    lower(below)
    return above
  }

  // Select a nearest edge at the first vertex. A competitor can only
  // beat that linear function somewhere if it beats it at a corner.
  function nearest(poly: number[], sides: Edge[], next: number) {
    let winner = sides[0]
    for (const side of sides) if (distance(poly[0], side) < distance(poly[0], winner)) winner = side
    for (const side of sides) {
      if (side === winner) continue
      let lighter = false,
        darker = false
      for (const i of poly) {
        const gap = distance(i, side) - distance(i, winner)
        if (gap > eps) lighter = true
        if (gap < -eps) darker = true
      }
      if (!darker) continue
      if (!lighter) {
        winner = side
        continue
      }
      poly = divide(poly, side, winner, (piece) => nearest(piece, sides, next))
    }
    project(poly, winner, next)
  }

  function project(poly: number[], old: Edge, at: number) {
    outer: for (; at < near.length; at++) {
      const sides = near[at].sides
      // Reject before slicing: a remote canopy has no effect even if
      // the infinite extension of one of its eaves crosses the triangle.
      for (const side of sides) {
        if (poly.every((i) => distance(i, side) <= distance(i, old) + eps)) continue outer
      }
      for (const side of sides) {
        if (!poly.some((i) => distance(i, side) < distance(i, old) - eps)) continue
        if (!poly.some((i) => distance(i, side) > distance(i, old) + eps)) continue outer
        poly = divide(poly, side, old, (piece) => project(piece, old, at + 1))
      }
      nearest(poly, sides, at + 1)
      return
    }
    for (const i of poly) {
      uv[2 * i] = -5 - 0.127 * distance(i, old)
      uv[2 * i + 1] = -74.5
    }
    for (let i = 2; i < poly.length; i++) idx.push(poly[0], poly[i - 1], poly[i])
  }

  // Visibility can vary over a single stone. An affine tint is
  // independent of the fan diagonal, so cut that entire inlay once.
  // Otherwise retain the original triangles for exact interpolation.
  function affine(start: number, end: number) {
    if (end - start <= 3) return true
    const base = 3 * start,
      a = 4 * start
    const x = pos[base],
      z = pos[base + 2],
      x1 = pos[base + 3] - x,
      z1 = pos[base + 5] - z,
      x2 = pos[base + 6] - x,
      z2 = pos[base + 8] - z,
      area = x1 * z2 - z1 * x2
    for (let i = start + 3; i < end; i++) {
      const h = pos[3 * i] - x,
        v = pos[3 * i + 2] - z
      const u = (h * z2 - v * x2) / area,
        w = (v * x1 - h * z1) / area
      for (let j = 0; j < 3; j++) {
        const ref = tint[a + j]
        if (
          Math.abs(ref + u * (tint[a + 4 + j] - ref) + w * (tint[a + 8 + j] - ref) - tint[4 * i + j]) >
          eps
        )
          return false
      }
    }
    return true
  }

  return (first: number, [x0, x1, z0, z1]: number[]) => {
    near.length = 0
    for (const roof of roofs)
      if (roof.east > x0 && roof.west < x1 && roof.north > z0 && roof.south < z1) near.push(roof)
    if (!near.length) return
    const start = idx[first]
    const end = pos.length / 3
    // One frontage can use signed distance directly, even beyond
    // the exterior fringe. Apply this choice to the entire fan so
    // corners shared with an entirely open triangle keep their depth.
    const single =
      near.length === 1 &&
      near[0].sides.every((side) => {
        for (let i = start; i < end; i++) if (distance(i, side) < -30) return false
        return true
      })
    const stamp = (poly: number[]) =>
      single ? nearest(poly, near[0].sides, 1) : project(poly, exposed, 0)
    if (affine(start, end)) {
      const poly = [start]
      if (idx[first + 1] === start + 1) for (let i = start + 1; i < end; i++) poly.push(i)
      else for (let i = end - 1; i > start; i--) poly.push(i)
      idx.length = first
      stamp(poly)
      return
    }
    const source = idx.splice(first)
    for (let i = 0; i < source.length; i += 3) stamp([source[i], source[i + 1], source[i + 2]])
  }
}
