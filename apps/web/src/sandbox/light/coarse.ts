// A light stand-in for small objects seen from far away. Vertices that share a
// grid cell, a facing and a material are merged, and triangles that collapse
// are dropped. Attributes come from an existing vertex, so codes kept in
// texture coordinates stay valid.

export type Soup = { index: Uint32Array; source: Uint32Array }

export function coarsen(
  position: ArrayLike<number>,
  normal: ArrayLike<number>,
  index: ArrayLike<number>,
  cell: number,
  code: (vertex: number) => number = () => 0,
): Soup {
  const map = new Map<string, number>(),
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
    const [x, y, z] = [0, 1, 2].map((a) => Math.round(position[i * 3 + a] / cell))
    let side = 0,
      most = 0
    for (let a = 0; a < 3; a++) {
      const n = normal[i * 3 + a]
      if (Math.abs(n) > most + 1e-4) {
        most = Math.abs(n)
        side = a * 2 + (n > 0 ? 1 : 0)
      }
    }
    const key = `${x},${y},${z},${side},${code(i)}`
    let at = map.get(key)
    if (at === undefined) map.set(key, (at = source.push(i) - 1))
    else if (reach(i) > reach(source[at])) source[at] = i
    return (to[i] = at)
  }
  for (let i = 0; i < index.length; i++) place(index[i])
  const out: number[] = [],
    seen = new Set<string>()
  for (let t = 0; t < index.length; t += 3) {
    const a = to[index[t]],
      b = to[index[t + 1]],
      c = to[index[t + 2]]
    const [p, q, r] = [a, b, c].map((v) => source[v] * 3)
    const u = [0, 1, 2].map((k) => position[q + k] - position[p + k]),
      v = [0, 1, 2].map((k) => position[r + k] - position[p + k])
    const area = Math.hypot(
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    )
    if (area < cell * cell * 0.02) continue
    const low = Math.min(a, b, c)
    const key = low === a ? `${a},${b},${c}` : low === b ? `${b},${c},${a}` : `${c},${a},${b}`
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
  const cells = new Map<string, number>(),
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
    const key = [0, 1, 2].map((a) => Math.round((at(v, a) - middle[a]) / step[a])).join()
    let id = cells.get(key)
    if (id === undefined) cells.set(key, (id = corner.push(v) - 1))
    else if (reach(v) > reach(corner[id])) corner[id] = v
    of[v] = id
  }
  const area = (p: number, q: number, r: number) => {
    const u = [0, 1, 2].map((a) => at(q, a) - at(p, a)),
      w = [0, 1, 2].map((a) => at(r, a) - at(p, a))
    return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0])
  }
  const kept = new Map<string, { t: number; size: number }>()
  for (let t = 0; t < index.length; t += 3) {
    const v = [index[t], index[t + 1], index[t + 2]],
      c = v.map((i) => of[i])
    if (c[0] === c[1] || c[1] === c[2] || c[2] === c[0]) continue
    if (area(corner[c[0]], corner[c[1]], corner[c[2]]) < cell * cell * 1e-4) continue
    const n = [0, 1, 2].map((a) => normal[v[0] * 3 + a]),
      side = n.reduce((m, x, a) => (Math.abs(x) > Math.abs(n[m]) + 1e-4 ? a : m), 0)
    const key = [...c].sort((x, y) => x - y).join() + (n[side] > 0 ? '+' : '-') + side
    const size = area(v[0], v[1], v[2]),
      old = kept.get(key)
    if (!old || size > old.size) kept.set(key, { t, size })
  }
  const source = Uint32Array.from(
    [...kept.values()].flatMap(({ t }) => [index[t], index[t + 1], index[t + 2]]),
  )
  return { index: Uint32Array.from(source.keys()), source, place: source.map((v) => corner[of[v]]) }
}

/** Vertex data of the merged soup, for every attribute of the original. */
export function gather(data: ArrayLike<number>, size: number, source: Uint32Array) {
  const out = new Float32Array(source.length * size)
  source.forEach((v, i) => {
    for (let k = 0; k < size; k++) out[i * size + k] = data[v * size + k]
  })
  return out
}

/** For each corner of a lump, a vertex with the paint that an eye in front of
 * its triangle would mostly see. The largest triangle nearby, which `lump`
 * takes, may as well be the floor inside. `code` tells paints apart. */
export function paintOf(
  at: ArrayLike<number>,
  index: ArrayLike<number>,
  form: Soup & { place: Uint32Array },
  cell: number,
  code: (vertex: number) => string,
) {
  // Twice the area along the normal, then the middle.
  const side = (a: number, b: number, c: number) => {
    const u = [0, 1, 2].map((k) => at[b + k] - at[a + k]),
      v = [0, 1, 2].map((k) => at[c + k] - at[a + k])
    return [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
      ...[0, 1, 2].map((k) => (at[a + k] + at[b + k] + at[c + k]) / 3),
    ]
  }
  const count = index.length / 3,
    old = new Float32Array(count * 6),
    key = Array.from({ length: count }, (_, t) => code(index[t * 3]))
  // Small triangles are looked up around a place, wide ones count everywhere.
  const step = 2 * cell,
    wide: number[] = [],
    near = new Map<string, number[]>()
  const box = (x: number) => Math.floor(x / step)
  for (let t = 0; t < count; t++) {
    const one = side(index[t * 3] * 3, index[t * 3 + 1] * 3, index[t * 3 + 2] * 3)
    old.set(one, t * 6)
    if (Math.hypot(one[0], one[1], one[2]) > cell * cell) wide.push(t)
    else {
      const where = [box(one[3]), box(one[4]), box(one[5])].join()
      const list = near.get(where)
      if (list) list.push(t)
      else near.set(where, [t])
    }
  }
  const paint = form.source.slice(),
    { place } = form
  for (let i = 0; i < place.length; i += 3) {
    const [x, y, z, a, b, c] = side(place[i] * 3, place[i + 1] * 3, place[i + 2] * 3)
    const size = Math.hypot(x, y, z)
    const share = new Map<string, { sum: number; most: number; t: number }>()
    const look = (t: number) => {
      const k = t * 6
      const facing = (old[k] * x + old[k + 1] * y + old[k + 2] * z) / size
      if (!(facing > 0)) return
      const u = old[k + 3] - a,
        v = old[k + 4] - b,
        w = old[k + 5] - c
      // Triangles are wound so that this product points inwards.
      const out = -(u * x + v * y + w * z) / size
      // A roof over a floor is another surface.
      if (out > cell) return
      const aside = u * u + v * v + w * w - out * out
      // What lies further out hides the rest. Of a wide triangle only the part
      // around this place counts.
      const area = Math.min(facing, 6 * cell * cell)
      const weight = area * Math.exp(-aside / (cell * cell + facing) + (4 * out) / cell)
      let one = share.get(key[t])
      if (!one) share.set(key[t], (one = { sum: 0, most: 0, t }))
      one.sum += weight
      if (weight > one.most) {
        one.most = weight
        one.t = t
      }
    }
    wide.forEach(look)
    for (let n = 0; n < 27; n++)
      near
        .get(
          [
            box(a) + (n % 3) - 1,
            box(b) + (Math.floor(n / 3) % 3) - 1,
            box(c) + Math.floor(n / 9) - 1,
          ].join(),
        )
        ?.forEach(look)
    let best = { sum: 0, t: -1 }
    for (const one of share.values()) if (one.sum > best.sum) best = one
    if (best.t >= 0) for (let k = 0; k < 3; k++) paint[i + k] = index[best.t * 3 + k]
  }
  return paint
}
