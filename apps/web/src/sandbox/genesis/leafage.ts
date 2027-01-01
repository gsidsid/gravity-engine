import { add, atan2, child, clamp, cross, dot, exp, log2, size, unit, type P } from './exact.ts'
import { rankOf, type Axis, type Plant } from './grow.ts'
import { draw } from './swift.ts'

// Every leaf and every shoot of a grown tree in 16 bytes, for `leafMesh.wgsl.ts`.
//
// They stand in an order of their own keys, so the first thousand are a fair
// sample of the whole crown. A tree further off draws fewer of the same list,
// each a little larger, and no other form has to take over.
//
// Light inside a crown comes from the leaves themselves: how much of the sky
// and sun reaches each place, as a mean and a direction. It holds for any sun.

/** What an entry is. */
export const entry = { leaf: 0, stick: 1, shoot: 2 } as const
/** Texels of the table in a row, and entries drawn as one piece. */
export const wide = 2048,
  piece = 64
/** Heights of the tree that a position can name. */
export const box = { side: 1.1, low: -0.1, high: 1.35 } as const
/** Entries stand in blocks that are each a fair sample. Within a block each
 * piece has a corner of the crown of its own, to skip what is out of view. */
export const corners = (room: number) => (room > 10000 ? 8 : 4)
export type Leafage = {
  /** Middle and radius of what each piece holds, in heights of the tree. */
  bounds: Float32Array<ArrayBuffer>
  table: Uint32Array<ArrayBuffer>
  count: number
  total: number
  size: number
}

/** Metres that a needle is long. */
export const needleOf = (g: { leaf_m: number }) => 1.35 * g.leaf_m

const ways: P[] = []
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++) {
      const n = Math.abs(x) + Math.abs(y) + Math.abs(z)
      if (n === 1 || n === 3) ways.push(unit([x, y, z]))
    }

// The ground gives back a small part of the light that the sky gives.
const given = ways.map((w) => (w[1] < -0.1 ? 0.25 : 1)),
  whole = given.reduce((a, b) => a + b, 0)

/** What the crown lets through, at any place in it. `area` in square metres. */
function shade(at: Float32Array, area: Float32Array, height: number, radius: number, n: number) {
  const step = Math.max((2 * radius) / n, height / n) * 1.02,
    thick = new Float32Array(n * n * n)
  const cell = (x: number, y: number, z: number) => {
    const i = Math.floor(x / step + n / 2),
      j = Math.floor(y / step),
      k = Math.floor(z / step + n / 2)
    return i < 0 || j < 0 || k < 0 || i >= n || j >= n || k >= n ? -1 : (k * n + j) * n + i
  }
  for (let i = 0; i < area.length; i++) {
    const c = cell(at[i * 3], at[i * 3 + 1], at[i * 3 + 2])
    // Leaves point every way and overlap a cell unevenly, so nearly
    // all of their area is in the way of a ray.
    if (c >= 0) thick[c] += (0.9 * area[i]) / (step * step)
  }
  const light = new Float32Array(n * n * n * 4)
  for (let k = 0; k < n; k++)
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const c = ((k * n + j) * n + i) * 4
        for (let way = 0; way < ways.length; way++) {
          const w = ways[way]
          let sum = 0
          for (let s = 0.7; s < 9 && sum < 6; s++) {
            const a = Math.floor(i + 0.5 + w[0] * s),
              b = Math.floor(j + 0.5 + w[1] * s),
              d = Math.floor(k + 0.5 + w[2] * s)
            if (a < 0 || b < 0 || d < 0 || a >= n || b >= n || d >= n) break
            sum += thick[(d * n + b) * n + a]
          }
          const through = (given[way] * exp(-sum)) / whole
          light[c] += through
          for (let q = 0; q < 3; q++) light[c + 1 + q] += 3 * through * w[q]
        }
      }
  const out = [0, 0, 0, 0]
  return (x: number, y: number, z: number) => {
    const u = clamp(x / step + n / 2 - 0.5, 0, n - 1.001),
      v = clamp(y / step - 0.5, 0, n - 1.001),
      w = clamp(z / step + n / 2 - 0.5, 0, n - 1.001)
    const i = Math.floor(u),
      j = Math.floor(v),
      k = Math.floor(w)
    out.fill(0)
    for (let c = 0; c < 8; c++) {
      const a = c & 1,
        b = (c >> 1) & 1,
        d = c >> 2
      const m = (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j) * (d ? w - k : 1 - w + k),
        from = (((k + d) * n + j + b) * n + i + a) * 4
      for (let q = 0; q < 4; q++) out[q] += m * light[from + q]
    }
    return out
  }
}

const bits = (v: number, low: number, high: number, n: number) =>
  Math.round(clamp((v - low) / (high - low)) * (2 ** n - 1))
/** Two numbers from -1 to 1 for a direction, folded over an octahedron. */
function fold(d: P): [number, number] {
  const s = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]),
    x = d[0] / s,
    y = d[1] / s
  return d[2] >= 0
    ? [x, y]
    : [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)]
}

/** `needles`: the leaves are needles of this length, drawn by the shoot.
 * `bare`: share of the leaves that has fallen for the winter. */
export function leafage(plant: Plant, height: number, room: number, needles: number, bare = 0): Leafage {
  const H = 1 / height,
    g = plant.genome
  type One = {
    kind: number
    at: P
    along: P
    face?: P
    long: number
    thick: number
    key: number
    rank: number
    area: number
    age: number
  }
  const all: One[] = []
  const gone = (key: number) => bare > 0 && (key * 0.5698403) % 1 < bare
  const stick = (x: Axis, i: number, j: number, kind: number, n: number, more = 1) => {
    const a = x.points[i],
      way = add(x.points[j], a, -1),
      length = size(way),
      long = length * more
    if (long < 1e-4) return
    const key = child(x.key, 60 + n),
      own = Math.floor(draw(key, 1) * 16384)
    // What a larch drops leaves its twig behind.
    if (kind === entry.shoot && gone(own)) kind = entry.stick
    all.push({
      kind,
      at: a,
      along: [way[0] / length, way[1] / length, way[2] / length],
      long,
      thick: Math.max(0.0012, 0.5 * (x.radii[i] + x.radii[j])),
      key: own,
      rank: draw(key, 2),
      area: kind === entry.shoot ? long * needles * 1.5 : 0,
      age: 0,
    })
  }
  for (const x of plant.axes) {
    const end = x.points.length - 1
    if (needles) {
      // Old wood is bare. Needles stand on what grew in the last few years.
      const from = x.order === 0 ? Math.floor(end * 0.94) : x.order === 1 ? Math.floor(end * 0.55) : 0
      const every = Math.max(1, Math.ceil((end - from) / (x.order === 3 ? 1 : 3)))
      for (let i = from; i < end; i += every)
        stick(x, i, Math.min(end, i + every), entry.shoot, i, x.order === 3 ? 1.5 : 1.1)
    } else if (bare > 0 && x.order === 2) {
      // The twigs that carry these show once the leaves are gone.
      for (let i = 0; i < end; i += 2) stick(x, i, Math.min(end, i + 2), entry.stick, i)
    } else if (x.order === 3) {
      const mid = end >> 1
      stick(x, 0, mid, entry.stick, 0)
      stick(x, mid, end, entry.stick, 1)
    }
  }
  // Only the leaves that stand first in the list are looked at closely.
  const sticks = all.length,
    leaves = needles ? [] : plant.leaves,
    first_ = Float64Array.from(leaves, (l, i) =>
      l.kind === 'leaf' && !(bare > 0 && gone(Math.floor(draw(l.key, 91) * 16384))) ? Math.floor(rankOf(l.key) * 1048576) * 1048576 + i : Infinity,
    ).sort()
  let listed = first_.length
  while (listed && first_[listed - 1] === Infinity) listed--
  const grown = listed + (needles ? 0 : plant.skipped * (1 - bare))
  const total = sticks + grown,
    part = Math.min(1, room / Math.max(1, total)),
    kept = Math.min(listed, Math.ceil(grown * part))
  // Sheets of leaves show as many as a crown should have, so none has to be
  // larger than it grows to stand for others.
  const swollen = needles ? 1 : Math.max(1, plant.swollen ?? 1)
  const share = grown / Math.max(1, kept)
  if (part < 1) all.sort((a, b) => a.rank - b.rank).splice(Math.min(sticks, room - kept))
  for (let i = 0; i < kept; i++) {
    const l = leaves[first_[i] % 1048576]
    all.push({
      kind: entry.leaf,
      at: l.at,
      along: l.along,
      face: l.face,
      long: l.length / swollen,
      thick: 0,
      key: Math.floor(draw(l.key, 91) * 16384),
      rank: Math.floor(first_[i] / 1048576) / 1048576,
      area: share * l.length * l.length * g.slim * 0.75,
      age: l.age,
    })
  }

  const place = new Float32Array(all.length * 3),
    area = new Float32Array(all.length)
  let radius = 0.05 * height,
    sum = 0
  all.forEach((o, i) => {
    for (let c = 0; c < 3; c++) place[i * 3 + c] = o.at[c] + 0.5 * o.long * o.along[c]
    area[i] = needles ? o.area / part : o.area
    sum += o.long
    radius = Math.max(radius, Math.abs(place[i * 3]), Math.abs(place[i * 3 + 2]))
  })
  const lit = shade(place, area, height * 1.15, radius, room > 10000 ? 22 : 15)
  // A leaf that gets less light than it burns falls, so a crown is a shell with
  // branches showing inside it and gaps between its boughs.
  const lives = all.map(
    (o, i) =>
      o.kind === entry.stick ||
      lit(place[i * 3], place[i * 3 + 1], place[i * 3 + 2])[0] >
        (needles ? 0.03 : 0.08) * (0.4 + 1.8 * ((o.key * 0.618034) % 1)),
  )
  const count = lives.filter(Boolean).length
  const order = Uint32Array.from(
      Float64Array.from(
        all.flatMap((o, i) => (lives[i] ? [Math.floor(o.rank * 1048576) * 1048576 + i] : [])),
      ).sort(),
      (v) => v % 1048576,
    ),
    bounds = parted(order, place, corners(room), H),
    table = new Uint32Array(Math.ceil(room / wide) * wide * 4)
  for (let n = 0; n < count; n++) {
    const i = order[n],
      o = all[i],
      [u, v] = fold(o.along)
    // The turn of its face about its own length.
    const first = unit(cross(o.along, Math.abs(o.along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])),
      second = cross(o.along, first)
    let turned = 0
    if (o.face) turned = atan2(dot(o.face, second), dot(o.face, first)) / 6.283185307 + 0.5
    else turned = clamp((log2(o.thick * H) + 15) / 10)
    const l = lit(place[i * 3], place[i * 3 + 1], place[i * 3 + 2])
    table[n * 4] =
      (bits(o.at[0] * H, -box.side, box.side, 16) |
        (bits(o.at[2] * H, -box.side, box.side, 16) << 16)) >>>
      0
    table[n * 4 + 1] =
      (bits(o.at[1] * H, box.low, box.high, 16) |
        (Math.min(127, Math.floor(turned * 128)) << 16) |
        (bits(log2(o.long * H), -13, 0, 9) << 23)) >>>
      0
    table[n * 4 + 2] =
      (bits(u, -1, 1, 10) |
        (bits(v, -1, 1, 10) << 10) |
        (bits(l[0], 0, 1, 6) << 20) |
        (bits(l[2], -1, 1, 6) << 26)) >>>
      0
    table[n * 4 + 3] =
      (o.key |
        (o.kind << 14) |
        (bits(l[1], -1, 1, 6) << 16) |
        (bits(l[3], -1, 1, 6) << 22) |
        (bits(o.age, 0, 1, 4) << 28)) >>>
      0
  }
  return {
    table,
    bounds,
    count,
    total: (total * swollen * swollen * count) / Math.max(1, all.length),
    size: count ? sum / all.length : 1,
  }
}
/** Puts neighbours of a block into one piece, and says where each piece is. */
function parted(order: Uint32Array, place: Float32Array, many: number, H: number) {
  const span = (from: number, to: number) => {
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity]
    for (let n = from; n < to; n++)
      for (let c = 0; c < 3; c++) {
        const v = place[order[n] * 3 + c]
        low[c] = Math.min(low[c], v)
        high[c] = Math.max(high[c], v)
      }
    return { low, wide: high.map((v, c) => v - low[c]) }
  }
  const halve = (from: number, to: number, size: number) => {
    if (size <= piece || to - from <= piece) return
    const { wide } = span(from, to),
      c = wide.indexOf(Math.max(...wide))
    order.subarray(from, to).sort((a, b) => place[a * 3 + c] - place[b * 3 + c] || a - b)
    const middle = from + size / 2
    halve(from, Math.min(to, middle), size / 2)
    if (middle < to) halve(middle, to, size / 2)
  }
  for (let n = 0; n < order.length; n += many * piece)
    halve(n, Math.min(order.length, n + many * piece), many * piece)
  const bounds = new Float32Array(Math.ceil(order.length / piece) * 4)
  for (let n = 0; n < order.length; n += piece) {
    const { low, wide } = span(n, Math.min(order.length, n + piece))
    bounds.set(
      [...low.map((v, c) => (v + 0.5 * wide[c]) * H), 0.5 * size(wide as P) * H],
      (n / piece) * 4,
    )
  }
  return bounds
}
/** For tests: the way an entry points, from its two numbers. */
export function unfold(u: number, v: number): P {
  const z = 1 - Math.abs(u) - Math.abs(v),
    t = Math.max(0, -z)
  return unit([u + (u >= 0 ? -t : t), v + (v >= 0 ? -t : t), z])
}
