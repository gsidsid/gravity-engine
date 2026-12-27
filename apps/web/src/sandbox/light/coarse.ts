// A light stand-in for small objects seen from far away. Vertices that share a
// grid cell, a facing and a material are merged, and triangles that collapse
// are dropped. Attributes come from an existing vertex, so codes kept in
// texture coordinates stay valid.

import type { Slices } from '../view/slices'

export type Soup = { index: Uint32Array; source: Uint32Array }

// Most fittings occupy a few dozen cells. Pack those integer tuples into
// exact JS numbers, falling back to strings for long spans and custom paints.
// 3 × 8 bits of position, 3 for facing, 26 for a signed paint index.
function cellKey(x: number, y: number, z: number, side = 0, paint = 0) {
  if (x >= -128 && x < 128 && y >= -128 && y < 128 && z >= -128 && z < 128 &&
      Number.isInteger(paint) && paint >= -33554432 && paint < 33554432)
    return ((((x + 128) * 256 + y + 128) * 256 + z + 128) * 8 + side) * 67108864 + (paint + 33554432)
  return `${x},${y},${z},${side},${paint}`
}

function triangleKey(a: number, b: number, c: number, side = 0) {
  return a < 65536 && b < 65536 && c < 65536
    ? ((a * 65536 + b) * 65536 + c) * 8 + side
    : `${a},${b},${c},${side}`
}

function area(p: ArrayLike<number>, a: number, b: number, c: number) {
  a *= 3
  b *= 3
  c *= 3
  const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]
  const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2]
  return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u)
}

export function coarsen(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  index: ArrayLike<number>,
  cell: number,
  code: (vertex: number) => number = () => 0,
): Soup {
  const map = new Map<string | number, number>(),
    source: number[] = [],
    to = new Int32Array(position.length / 3).fill(-1)
  // The outermost vertex speaks for its cell, which keeps the outline.
  const middle = [0, 0, 0]
  for (let i = 0; i < position.length; i++) middle[i % 3] += (3 * position[i]) / position.length
  const reach = (i: number) =>
    Math.hypot(
      position[i * 3] - middle[0],
      position[i * 3 + 1] - middle[1],
      position[i * 3 + 2] - middle[2],
    )
  const place = (i: number) => {
    if (to[i] >= 0) return to[i]
    const x = Math.round(position[i * 3] / cell)
    const y = Math.round(position[i * 3 + 1] / cell)
    const z = Math.round(position[i * 3 + 2] / cell)
    let side = 0,
      most = 0
    for (let a = 0; a < 3; a++) {
      const n = normal[i * 3 + a]
      if (Math.abs(n) > most + 1e-4) {
        most = Math.abs(n)
        side = a * 2 + (n > 0 ? 1 : 0)
      }
    }
    const key = cellKey(x, y, z, side, code(i))
    let at = map.get(key)
    if (at === undefined) map.set(key, (at = source.push(i) - 1))
    else if (reach(i) > reach(source[at])) source[at] = i
    return (to[i] = at)
  }
  for (let i = 0; i < index.length; i++) place(index[i])
  const out: number[] = [],
    seen = new Set<string | number>()
  for (let t = 0; t < index.length; t += 3) {
    const a = to[index[t]],
      b = to[index[t + 1]],
      c = to[index[t + 2]]
    if (area(position, source[a], source[b], source[c]) < cell * cell * 0.02) continue
    const low = Math.min(a, b, c)
    const key = low === a ? triangleKey(a, b, c) : low === b ? triangleKey(b, c, a) : triangleKey(c, a, b)
    if (seen.has(key)) continue
    seen.add(key)
    out.push(a, b, c)
  }
  return { index: Uint32Array.from(out), source: Uint32Array.from(source) }
}

/** A lump for objects of a few pixels. Here only places are merged, across
 * edges and materials alike. Of all triangles that fall together the largest
 * one gives its paint, so every corner keeps the attributes of `source` and
 * takes the position of `place`. A long, thin object keeps its thickness. */
export function lump(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  index: ArrayLike<number>,
  cell: number,
): Soup & { place: Uint32Array } {
  const at = (v: number, a: number) => position[v * 3 + a]
  const cells = new Map<string | number, number>(),
    of = new Int32Array(position.length / 3)
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < position.length; i++) {
    low[i % 3] = Math.min(low[i % 3], position[i])
    high[i % 3] = Math.max(high[i % 3], position[i])
  }
  const middle = low.map((x, a) => (x + high[a]) / 2),
    step = low.map((x, a) => Math.max(1e-6, Math.min(cell, 0.75 * (high[a] - x))))
  const reach = (v: number) =>
    Math.hypot(at(v, 0) - middle[0], at(v, 1) - middle[1], at(v, 2) - middle[2])
  const corner: number[] = []
  for (let v = 0; v < of.length; v++) {
    const key = cellKey(
      Math.round((at(v, 0) - middle[0]) / step[0]),
      Math.round((at(v, 1) - middle[1]) / step[1]),
      Math.round((at(v, 2) - middle[2]) / step[2]),
    )
    let id = cells.get(key)
    if (id === undefined) cells.set(key, (id = corner.push(v) - 1))
    else if (reach(v) > reach(corner[id])) corner[id] = v
    of[v] = id
  }
  const kept = new Map<string | number, { t: number; size: number }>()
  for (let t = 0; t < index.length; t += 3) {
    const p = index[t], q = index[t + 1], r = index[t + 2]
    const a = of[p], b = of[q], c = of[r]
    if (a === b || b === c || c === a) continue
    if (area(position, corner[a], corner[b], corner[c]) < cell * cell * 1e-4) continue
    let side = p * 3
    if (Math.abs(normal[p * 3 + 1]) > Math.abs(normal[side]) + 1e-4) side = p * 3 + 1
    if (Math.abs(normal[p * 3 + 2]) > Math.abs(normal[side]) + 1e-4) side = p * 3 + 2
    const first = Math.min(a, b, c), last = Math.max(a, b, c)
    const key = triangleKey(first, a + b + c - first - last, last, (side - p * 3) * 2 + (normal[side] > 0 ? 1 : 0))
    const size = area(position, p, q, r),
      old = kept.get(key)
    if (!old || size > old.size) kept.set(key, { t, size })
  }
  const source = new Uint32Array(kept.size * 3)
  const sequence = new Uint32Array(source.length), place = new Uint32Array(source.length)
  let i = 0
  for (const { t } of kept.values()) {
    for (let k = 0; k < 3; k++, i++) {
      source[i] = index[t + k]
      sequence[i] = i
      place[i] = corner[of[source[i]]]
    }
  }
  return { index: sequence, source, place }
}

/** Vertex data of the merged soup, for every attribute of the original. */
export function gather(data: ArrayLike<number>, size: number, source: Uint32Array) {
  const out = new Float32Array(source.length * size)
  source.forEach((v, i) => {
    for (let k = 0; k < size; k++) out[i * size + k] = data[v * size + k]
  })
  return out
}

// Where the paint of a triangle is sampled, as weights of its corners.
const samples = [
  [1, 1, 1],
  [4, 1, 1],
  [1, 4, 1],
  [1, 1, 4],
  [3, 3, 1],
  [1, 3, 3],
  [3, 1, 3],
].map((w) => w.map((x) => x / (w[0] + w[1] + w[2])))

/** For each corner of a lump, a vertex with the paint that an eye in front of
 * its triangle would mostly see. The largest triangle nearby, which `lump`
 * takes, may as well be the floor inside. `code` tells paints apart. Thousands
 * of triangles take a tenth of a second, so this pauses. */
export function* paintOf(
  at: ArrayLike<number>,
  index: ArrayLike<number>,
  form: Soup & { place: Uint32Array },
  cell: number,
  code: (vertex: number) => string | number,
): Slices<Uint32Array> {
  // Twice the area along the normal, the middle, and the distance from there
  // to the furthest corner.
  const side = (a: number, b: number, c: number) => {
    const u = [0, 1, 2].map((k) => at[b + k] - at[a + k]),
      v = [0, 1, 2].map((k) => at[c + k] - at[a + k]),
      m = [0, 1, 2].map((k) => (at[a + k] + at[b + k] + at[c + k]) / 3)
    return [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
      ...m,
      Math.max(...[a, b, c].map((p) => Math.hypot(at[p] - m[0], at[p + 1] - m[1], at[p + 2] - m[2]))),
    ]
  }
  // Small triangles are listed by the box that holds their middle, so that only
  // those around a place are tried. Wide ones are always tried.
  const count = index.length / 3,
    old = new Float32Array(count * 7),
    small = 2 * cell,
    wides: number[] = []
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity]
  for (let t = 0; t < count; t++) {
    const one = side(index[t * 3] * 3, index[t * 3 + 1] * 3, index[t * 3 + 2] * 3)
    old.set(one, t * 7)
    if (one[6] > small) wides.push(t)
    for (let k = 0; k < 3; k++) {
      low[k] = Math.min(low[k], one[3 + k])
      high[k] = Math.max(high[k], one[3 + k])
    }
  }
  const box = (x: number, k: number) => Math.floor((x - low[k]) / small),
    many = high.map((x, k) => box(x, k) + 1),
    boxes: (number[] | undefined)[] = Array(many[0] * many[1] * many[2])
  for (let t = 0; t < count; t++) {
    if (old[t * 7 + 6] > small) continue
    const [i, j, l] = [0, 1, 2].map((k) => box(old[t * 7 + 3 + k], k))
    ;(boxes[(i * many[1] + j) * many[2] + l] ??= []).push(t)
  }
  const paint = form.source.slice(),
    { place } = form,
    top = new Float64Array(samples.length),
    first = new Int32Array(samples.length),
    points = new Float64Array(samples.length * 3),
    meet = new Float64Array(3)
  /** Whether the place in `meet` lies outside the edge from e to f. */
  const beyond = (k: number, e: number, f: number) => {
    const ex = at[f] - at[e],
      ey = at[f + 1] - at[e + 1],
      ez = at[f + 2] - at[e + 2],
      gx = meet[0] - at[e],
      gy = meet[1] - at[e + 1],
      gz = meet[2] - at[e + 2]
    return (
      (ey * gz - ez * gy) * old[k] +
        (ez * gx - ex * gz) * old[k + 1] +
        (ex * gy - ey * gx) * old[k + 2] <
      0
    )
  }
  for (let i = 0; i < place.length; i += 3) {
    if (i % 96 === 0) yield
    const corners = [place[i] * 3, place[i + 1] * 3, place[i + 2] * 3]
    const [x, y, z, a, b, c, wide] = side(corners[0], corners[1], corners[2])
    const size = Math.hypot(x, y, z)
    samples.forEach((w, n) => {
      for (let k = 0; k < 3; k++)
        points[n * 3 + k] =
          w[0] * at[corners[0] + k] + w[1] * at[corners[1] + k] + w[2] * at[corners[2] + k]
    })
    // Look along the normal from one cell further out, since a roof over a floor
    // is another surface. What is met first hides the rest.
    top.fill(-3 * cell)
    first.fill(-1)
    const look = (t: number) => {
      const k = t * 7
      const facing = (old[k] * x + old[k + 1] * y + old[k + 2] * z) / size
      if (!(facing > 0)) return
      const u = old[k + 3] - a,
        v = old[k + 4] - b,
        w = old[k + 5] - c
      const away = (u * x + v * y + w * z) / size
      const round = old[k + 6]
      if (away - round > 3 * cell || away + round < -cell) return
      if (u * u + v * v + w * w - away * away > (wide + round) ** 2) return
      const p = index[t * 3] * 3,
        q = index[t * 3 + 1] * 3,
        r = index[t * 3 + 2] * 3
      for (let n = 0; n < samples.length; n++) {
        const ox = points[n * 3],
          oy = points[n * 3 + 1],
          oz = points[n * 3 + 2]
        // Triangles are wound so that this normal points inwards.
        const out =
          -((at[p] - ox) * old[k] + (at[p + 1] - oy) * old[k + 1] + (at[p + 2] - oz) * old[k + 2]) /
          facing
        if (out > cell || out <= top[n]) continue
        meet[0] = ox - (out * x) / size
        meet[1] = oy - (out * y) / size
        meet[2] = oz - (out * z) / size
        if (beyond(k, p, q) || beyond(k, q, r) || beyond(k, r, p)) continue
        top[n] = out
        first[n] = t
      }
    }
    wides.forEach(look)
    const [from, to] = [0, 1, 2].reduce<number[][]>(
      ([from, to], k) => {
        const inwards = [x, y, z][k] / size,
          ends = corners.map((v) => at[v + k])
        const deep = [-cell * inwards, 3 * cell * inwards]
        from.push(Math.max(0, box(Math.min(...ends) + Math.min(...deep) - small, k)))
        to.push(Math.min(many[k] - 1, box(Math.max(...ends) + Math.max(...deep) + small, k)))
        return [from, to]
      },
      [[], []],
    )
    for (let i = from[0]; i <= to[0]; i++)
      for (let j = from[1]; j <= to[1]; j++)
        for (let l = from[2]; l <= to[2]; l++) boxes[(i * many[1] + j) * many[2] + l]?.forEach(look)
    const votes = new Map<string | number, { t: number; sum: number }>()
    for (const t of first) {
      if (t < 0) continue
      const key = code(index[t * 3]),
        one = votes.get(key)
      if (one) one.sum++
      else votes.set(key, { t, sum: 1 })
    }
    let best = { t: -1, sum: 0 }
    for (const one of votes.values()) if (one.sum > best.sum) best = one
    if (best.t >= 0) for (let k = 0; k < 3; k++) paint[i + k] = index[best.t * 3 + k]
  }
  return paint
}
