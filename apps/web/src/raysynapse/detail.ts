// Adapted from RaySynapse v0.1.0-alpha.14, engine/render/error-scale.hpp
// and LodView in engine/render/lod.hpp. See assets/LICENSE.
type Matrix = ArrayLike<number>
type Point = { x: number; y: number; z: number }
type Bounds = { center: Point; radius: number }
type Level = { error: number }

/** A conservative bound on a local metre after placing the mesh. The
 * largest absolute row sum of AᵀA is exact for rotation and axis scale,
 * and still bounds a shear introduced by a parent transform. */
function stretch(m: Matrix) {
  const xy = Math.abs(m[0] * m[4] + m[1] * m[5] + m[2] * m[6])
  const xz = Math.abs(m[0] * m[8] + m[1] * m[9] + m[2] * m[10])
  const yz = Math.abs(m[4] * m[8] + m[5] * m[9] + m[6] * m[10])
  return Math.sqrt(Math.max(
    m[0] ** 2 + m[1] ** 2 + m[2] ** 2 + xy + xz,
    m[4] ** 2 + m[5] ** 2 + m[6] ** 2 + xy + yz,
    m[8] ** 2 + m[9] ** 2 + m[10] ** 2 + xz + yz,
  ))
}

/** Pixels per local metre at the nearest possible depth. Use the full
 * display dimensions even while RaySynapse reconstructs a smaller input. */
export function errorScale(view: Matrix, world: Matrix, bounds: Bounds, width: number, height: number, bend = 0) {
  const { x, y, z } = bounds.center
  const east = world[0] * x + world[4] * y + world[8] * z + world[12]
  const up = world[1] * x + world[5] * y + world[9] * z + world[13]
  const south = world[2] * x + world[6] * y + world[10] * z + world[14]
  let s = stretch(world)
  // A terminal falls below the tangent by bend * distance². Bound
  // stretching by the largest gradient anywhere inside its sphere.
  if (bend) s *= 1 + 2 * Math.abs(bend) * (Math.hypot(east, south) + s * bounds.radius)
  const heightAtCentre = up - bend * (east * east + south * south)
  const w = view[3] * east + view[7] * heightAtCentre + view[11] * south + view[15]
  const depth = Math.abs(w) - Math.hypot(view[3], view[7], view[11]) * s * bounds.radius
  if (!(depth > 0)) return Infinity
  return .5 * s * Math.max(
    Math.hypot(view[0], view[4], view[8]) * width,
    Math.hypot(view[1], view[5], view[9]) * height,
  ) / depth
}

// Native LodView hysteresis. Refine as soon as a level exceeds the limit.
// Require headroom before using a coarser level so a hovering camera will
// not alternate every frame. Zero denotes the authored mesh throughout.
export function selectDetail(levels: readonly Level[], unit: number, prior = -1, limit = .75) {
  if (!(limit > 0 && unit > 0 && Number.isFinite(unit))) return 0
  let chosen = 0
  for (const { error } of levels) {
    const threshold = prior < 0 || chosen < prior ? limit : .75 * limit
    if (!(error >= 0 && error * unit <= threshold)) break
    chosen++
  }
  return chosen
}
