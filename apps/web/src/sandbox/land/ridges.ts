import { cell, corners, quads, tileIndices, type TileData } from './tile.ts'

const side = quads + 1
const grid = tileIndices()
const faces = quads * quads * 6
const maximum = cell * 0.25

/**
 * On exposed spurs the contact lattice can leave straight 30-pixel edges.
 * The midpoint of a cubic Hermite edge stands (slopeA - slopeB) / 8
 * above its chord, with the slopes taken along the full edge. Only split
 * convex edges, once on both adjacent triangles. Leave the tile rim alone
 * so an ordinary neighbour, a coarser one or its skirt still fits.
 */
export function ridges(d: TileData) {
  const { normal: n, climate: c, arid } = d
  const edges = new Uint16Array(3 * side * side)
  const source: number[] = [],
    rise: number[] = []
  const slope = (i: number, x: number, z: number) => (n[i] * x + n[i + 2] * z) / Math.max(n[i + 1], 24)
  function edge(u: number, v: number, slot: number, x: number, z: number) {
    const a = u * 4,
      b = v * 4
    if (Math.max(n[a + 3], n[b + 3]) < 54 || Math.max(c[a + 3], c[b + 3]) > 8) return
    if (Math.min(c[a + 1] + arid[a + 2], c[b + 1] + arid[b + 2]) < 150) return
    // Loose rock and trees use the unmodified triangles for their feet.
    // Include both tips opposite this edge, since both faces will rise.
    const p = 4 * (x < 0 ? u - 1 : x ? u + side : u + 1)
    const q = 4 * (x < 0 ? v + 1 : x ? v - side : v - 1)
    if (Math.max(c[p + 3], c[q + 3]) > 8) return
    const debris = Math.max(d.shape[a + 2], d.shape[b + 2], d.shape[p + 2], d.shape[q + 2])
    const h = ((slope(b, x, z) - slope(a, x, z)) * cell) / 8
    const height = Math.min(maximum, h) * Math.max(0, 1 - debris / 128)
    if (height < 0.24) return
    edges[slot] = corners + rise.length
    rise.push(height)
    source.push(u, v)
  }
  for (let j = 0; j < quads; j++)
    for (let i = 0; i < quads; i++) {
      const k = j * side + i
      if (j) edge(k, k + 1, 3 * k, 1, 0)
      if (i) edge(k, k + side, 3 * k + 1, 0, 1)
      edge(k + 1, k + side, 3 * k + 2, -1, 1)
    }
  if (!rise.length) return
  // One extra triangle on each side of a split. Rotate the unsplit
  // corner to the front to keep the original winding for all masks.
  const indices = new Uint16Array(grid.length + 6 * rise.length)
  const lengths = new Uint8Array(quads * quads)
  let offset = 0
  function face(a: number, b: number, c: number) {
    indices[offset++] = a
    indices[offset++] = b
    indices[offset++] = c
  }
  function section(a: number, b: number, c: number, ab: number, bc: number, ca: number) {
    if (!ab && !bc && !ca) return face(a, b, c)
    if (!ab) return section(b, c, a, bc, ca, ab)
    if (!bc && ca) return section(c, a, b, ca, ab, bc)
    face(ab, b, bc || c)
    if (!bc) return face(a, ab, c)
    if (!ca) {
      face(a, ab, bc)
      return face(a, bc, c)
    }
    face(a, ab, ca)
    face(ca, bc, c)
    face(ab, bc, ca)
  }
  for (let j = 0; j < quads; j++)
    for (let i = 0; i < quads; i++) {
      const k = j * side + i,
        m = 3 * k,
        diag = edges[m + 2]
      const start = offset
      section(k, k + 1, k + side, edges[m], diag, edges[m + 1])
      section(k + side, k + 1, k + side + 1, diag, edges[m + 4], edges[m + 3 * side])
      lengths[j * quads + i] = offset - start
    }
  indices.set(grid.subarray(faces), offset)

  const count = corners + rise.length
  function extend<T extends Float32Array | Int8Array | Uint8Array>(values: T, width: number) {
    const out = new (values.constructor as { new (n: number): T })(count * width)
    out.set(values)
    let at = values.length
    for (let i = 0; i < source.length; i += 2) {
      const a = source[i] * width,
        b = source[i + 1] * width
      for (let j = 0; j < width; j++) out[at++] = (values[a + j] + values[b + j]) * 0.5
    }
    return out
  }
  // The third UV component is zero on ordinary vertices (including
  // all two-component UV buffers). The shader fades it out around
  // the ship, well outside the footprint of the contact survey.
  function coordinates(uv: Float32Array) {
    const out = new Float32Array(3 * count)
    for (let i = 0; i < count; i++) {
      out[3 * i] = uv[2 * i]
      out[3 * i + 1] = uv[2 * i + 1]
      if (i >= corners) out[3 * i + 2] = rise[i - corners]
    }
    return out
  }
  const position = extend(d.position, 3)
  // Include the raised outline in the geometry bounds used for culling.
  for (let i = 0; i < rise.length; i++) position[(corners + i) * 3 + 1] += rise[i]
  return {
    count,
    indices,
    lengths,
    coordinates,
    maximum,
    position,
    normal: extend(n, 4),
    climate: extend(c, 4),
    arid: extend(arid, 4),
    pasture: extend(d.pasture, 4),
    earth: extend(d.earth, 4),
    state: extend(d.state, 4),
  }
}
