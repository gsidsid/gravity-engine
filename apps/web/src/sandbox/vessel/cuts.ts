import type { Part } from '../simulation/airframe'
import type { Slices } from '../view/slices'
import { nacelleCut } from './nacelle.ts'
import { finStump, wingStump } from './shape.ts'
export { finStump, wingStump } from './shape.ts'
import { trace } from './skin'
import { flightPaint as paint } from './paint'
import { add, type Coating, mul, Shell, type V } from './geometry'

// The hull, cut ahead of time along every joint where it may break. Each part keeps
// its own triangles with a torn edge, a lining that gives the sheets their thickness,
// and the frames, spars and cables that show once its neighbour is gone. To break the
// ship is then only a choice of triangles, however many parts go at once.

const kinds = {
  position: 3,
  normal: 3,
  color: 4,
  uv: 2,
  uv2: 2,
  plate: 3,
} as const
export type Kind = keyof typeof kinds
export const sizes: Record<Kind, number> = kinds
const names = Object.keys(kinds) as Kind[]
export type Soup = { data: Record<Kind, ArrayLike<number>>; index: ArrayLike<number> }

/** Pieces that a destroyed part falls into. */
export const CHUNKS = 6
export type Cuts = {
  data: Record<Kind, Float32Array>
  /** Triangles of each part by the chunk they belong to, skin first and then its lining. */
  skin: ArrayLike<number>[][]
  lining: ArrayLike<number>[][]
  /** What shows in `part` when `beside` is gone. */
  caps: { part: number; beside: number; index: ArrayLike<number> }[]
}

/** Chromate primer on what never sees daylight. */
const primer: Coating = [0x5d5f42, 0.62, 0.12]
const wall: Coating = [0x34362b, 0.7, 0.12]
/** Thickness of the skin with the ribs that hold it. */
const SKIN = 0.04

const boxOf = ({ points_m }: Part) =>
  [0, 1, 2].map((k) => {
    const side = points_m.map((p) => p[k])
    return [Math.min(...side), Math.max(...side)] as const
  })

type Field = (x: number, y: number, z: number) => number
function hash(x: number, y: number, z: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
function noise(x: number, y: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z)
  const soft = (t: number) => t * t * (3 - 2 * t)
  const u = soft(x - i),
    v = soft(y - j),
    w = soft(z - k)
  let sum = 0
  for (let n = 0; n < 8; n++) {
    const a = n & 1,
      b = (n >> 1) & 1,
      c = n >> 2
    sum += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w)
  }
  return sum - 0.5
}
/** Sheets tear in long runs with short teeth. */
const ragged: Field = (x, y, z) =>
  0.55 * noise(x * 1.1, y * 1.1, z * 1.1) +
  0.3 * noise(x * 4.3, y * 4.3, z * 4.3) +
  0.14 * noise(x * 13, y * 13, z * 13)

// A side engine has its own attachment. The axial drive sections are
// pressure hull stations, including in saved designs without side pods.
const isPod = (part: Part) => part.system === 'engine' && part.on !== undefined
const podsOf = (parts: readonly Part[]) => parts.flatMap((p, i) => {
  if (!isPod(p)) return []
  const z = boxOf(p)[2]
  return [{ i, side: Math.sign(z[0]+z[1]) }]
})

/** Where the parts meet: which part a place belongs to, without the torn edges. */
export function partAt(parts: readonly Part[]) {
  const bodies = parts.flatMap((p, i) => (p.lifting || isPod(p) ? [] : [{ i, end: boxOf(p)[0][1] }]))
  const foils = parts.flatMap((p, i) => (p.lifting && !p.hinge ? [{ i, box: boxOf(p) }] : []))
  const pods = podsOf(parts)
  const on = (y: number, z: number) =>
    foils.find(({ box: [, up, out] }) => {
      const side = Math.sign(out[0] + out[1])
      const flat = up[1] - up[0] < out[1] - out[0]
      return flat ? side * z > wingStump : side * z > 4 && y > finStump
    })?.i
  return (x: number, y: number, z: number) =>
    on(y, z) ?? pods.find(p => p.side*z > nacelleCut(x))?.i ??
    (bodies.find((b) => x <= b.end) ?? bodies[bodies.length - 1]).i
}

class Mesh {
  readonly data = {} as Record<Kind, number[]>
  private readonly mids = new Map<number, number>()
  /** Number of the cut that a vertex lies on, 0 for none. */
  readonly seam: number[] = []
  constructor(soup: Soup) {
    for (const k of names) this.data[k] = Array.from(soup.data[k])
    this.seam = new Array<number>(this.count).fill(0)
  }
  get count() {
    return this.data.position.length / 3
  }
  /** One vertex for each place on an edge, so that both sides share it. */
  between(a: number, b: number, t: number, seam: number) {
    if (a > b) [a, b, t] = [b, a, 1 - t]
    const key = (a * 4194304 + b) * 32 + seam
    let id = this.mids.get(key)
    if (id !== undefined) return id
    id = this.count
    for (const k of names) {
      const list = this.data[k],
        n = sizes[k]
      for (let i = 0; i < n; i++) list.push(list[a * n + i] + (list[b * n + i] - list[a * n + i]) * t)
    }
    // Corners must not lose their patch to rounding.
    for (let i = 0; i < 3; i++) this.data.plate[id * 3 + i] = this.data.plate[a * 3 + i]
    this.seam.push(seam)
    this.mids.set(key, id)
    return id
  }
  /** Triangles below and above zero of the field, whose edge is torn by `rough` metres. */
  *split(
    index: readonly number[],
    field: Field,
    seam: number,
    rough: number,
    fine = 0.2,
  ): Slices<[number[], number[]]> {
    const below: number[] = [],
      above: number[] = []
    const at = this.data.position
    const known = new Map<number, number>()
    const far = 0.55 * rough + 0.01
    const deep = (v: number) => {
      let d = known.get(v)
      if (d === undefined) {
        const [x, y, z] = [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]]
        d = field(x, y, z)
        if (Math.abs(d) < far) d += rough * ragged(x, y, z)
        if (d === 0) d = 1e-6
        known.set(v, d)
      }
      return d
    }
    const long = (a: number, b: number) =>
      Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2])
    const cut = (a: number, b: number, c: number, left: number): void => {
      const raw = [a, b, c].map((v) => field(at[v * 3], at[v * 3 + 1], at[v * 3 + 2]))
      const low = Math.min(...raw),
        high = Math.max(...raw)
      const near = low < far && high > -far
      if (near && left) {
        // Fine enough for the teeth of the edge. The longest side is halved first.
        const sides = [long(a, b), long(b, c), long(c, a)],
          most = Math.max(...sides)
        if (most > fine) {
          const k = sides.indexOf(most)
          const [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b]
          const m = this.between(p, q, 0.5, 0)
          cut(p, m, r, left - 1)
          cut(m, q, r, left - 1)
          return
        }
      }
      const v = [a, b, c],
        d = v.map(deep)
      const up = d.filter((x) => x > 0).length
      if (up === 0 || up === 3) {
        ;(up ? above : below).push(a, b, c)
        return
      }
      // The corner that is alone on its side comes first.
      const alone = d.findIndex((x) => x > 0 === (up === 1))
      const [p, q, r] = [v[alone], v[(alone + 1) % 3], v[(alone + 2) % 3]]
      const place = (o: number) => this.between(p, o, deep(p) / (deep(p) - deep(o)), seam)
      const m = place(q),
        n = place(r)
      const [one, two] = up === 1 ? [above, below] : [below, above]
      one.push(p, m, n)
      two.push(m, q, r, m, r, n)
    }
    for (let i = 0; i < index.length; i += 3) {
      if (i % 6000 === 5997) yield
      cut(index[i], index[i + 1], index[i + 2], 12)
    }
    return [below, above]
  }
}

type Flat = [number, number]
function outline(points: Flat[]): Flat[] {
  const list = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o: Flat, a: Flat, b: Flat) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (from: Flat[]) => {
    const out: Flat[] = []
    for (const p of from) {
      while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], p) <= 0.002) out.pop()
      out.push(p)
    }
    return out.slice(0, -1)
  }
  const ring = [...half(list), ...half(list.reverse())]
  // A frame needs no more corners than the eye can tell apart.
  const gap =
    ring.reduce((s, p, i) => s + Math.hypot(p[0] - ring.at(i - 1)![0], p[1] - ring.at(i - 1)![1]), 0) /
    26
  const out: Flat[] = []
  for (const p of ring) {
    const last = out.at(-1)
    if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > gap) out.push(p)
  }
  return out
}
function dice(seed: number) {
  let s = seed * 7919 + 13
  return (a = 0, b = 1) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return a + ((b - a) * s) / 4294967296
  }
}

/** Frame, spars, pipes and cables behind a break. `ring` runs around the opening at
 * `level` on the axis `k`, and `way` is 1 or -1 towards the missing side. */
function dress(g: Shell, ring: Flat[], level: number, k: number, way: number, seed: number) {
  const roll = dice(seed)
  const [u, v] = [(k + 1) % 3, (k + 2) % 3]
  const middle = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [
    0, 0,
  ] as Flat)
  const spread = ring.map((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1]))
  const wide = Math.max(...spread)
  if (wide < 0.12) return
  // Half the thickness of a flat section, such as that of a wing.
  let thin = Infinity
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const e = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (e > 0.02)
      thin = Math.min(
        thin,
        Math.abs((q[0] - p[0]) * (middle[1] - p[1]) - (q[1] - p[1]) * (middle[0] - p[0])) / e,
      )
  })
  const depth = Math.min(0.55, 0.4 * wide)
  const at = ([a, b]: Flat, out: number, size = 1): V => {
    const p: V = [0, 0, 0]
    p[k] = level + way * out
    p[u] = middle[0] + (a - middle[0]) * size
    p[v] = middle[1] + (b - middle[1]) * size
    return p
  }
  const ahead: V = [0, 0, 0]
  ahead[k] = way
  const inner = 1 - Math.min(0.25, 0.05 / Math.max(thin, 0.05))
  g.face(
    ring.map((p) => at(p, -depth, inner)),
    wall,
    ahead,
  )
  const side = (i: number, t: number): Flat => {
    const p = ring[i % ring.length],
      q = ring[(i + 1) % ring.length]
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  }
  const lengths = ring.map((p, i) => Math.hypot(side(i, 1)[0] - p[0], side(i, 1)[1] - p[1]))
  const round = lengths.reduce((a, b) => a + b, 0)
  /** Place on the rim at a share of the way around it. */
  const rim = (share: number): Flat => {
    let walk = (((share % 1) + 1) % 1) * round
    for (let i = 0; i < ring.length; i++) {
      if (walk <= lengths[i]) return side(i, walk / Math.max(lengths[i], 1e-6))
      walk -= lengths[i]
    }
    return ring[0]
  }
  const flat = thin < 0.35 * wide
  // Frames: a web with a flange, one at the wall and one that the break bent.
  const bar = Math.min(0.055, 0.3 * thin)
  for (const [out, warp] of flat
    ? [[0.04 - depth, 0]]
    : [
        [0.04 - depth, 0],
        [-0.14, 0.05],
      ]) {
    const give = ring.map(() => roll(-warp, warp))
    ring.forEach((_, i) => {
      const a = at(ring[i], out + give[i], inner),
        b = at(ring[(i + 1) % ring.length], out + give[(i + 1) % ring.length], inner)
      if (lengths[i] < 0.03 || (warp && roll() < 0.18)) return
      g.beam(primer, a, b, bar * 1.8, bar * 0.5)
      if (!flat)
        g.beam(
          primer,
          at(ring[i], out, inner * 0.965),
          at(ring[(i + 1) % ring.length], out, inner * 0.965),
          bar * 0.35,
          bar * 1.5,
        )
    })
  }
  const wire = (
    m: Coating,
    from: Flat,
    reach: number,
    thick: number,
    give: number,
    sag: number,
    sides: number,
  ) => {
    const root = at(from, -depth - 0.02)
    const sway: V = [0, 0, 0],
      late: V = [0, 0, 0]
    sway[u] = roll(-give, give)
    sway[v] = roll(-give, give)
    late[u] = roll(-give, give)
    late[v] = roll(-give, give)
    const steps = sides > 5 ? 7 : 6
    trace(
      g,
      m,
      (t) => {
        const p = add(
          add(root, mul(ahead, t * reach)),
          add(mul(sway, t * t), mul(late, Math.sin(3 * t) * t)),
        )
        if (k !== 1) p[1] -= sag * t * t
        return p
      },
      thick,
      steps,
      sides,
    )
  }
  const inside = (most = 0.75): Flat => {
    const p = rim(roll()),
      r = Math.sqrt(roll(0.02, most))
    return [middle[0] + (p[0] - middle[0]) * r, middle[1] + (p[1] - middle[1]) * r]
  }
  // Stringers run along the skin and are bent where they gave way.
  const posts = Math.min(44, Math.max(8, Math.round(round / 0.26)))
  for (let i = 0; i < posts; i++) {
    if (roll() < 0.15) continue
    const from = rim((i + 0.5) / posts),
      reach = depth + roll(-0.28, 0.2),
      thick = Math.min(0.034, 0.3 * thin)
    const root = at(from, -depth, inner * 0.985),
      knee = at(from, -depth + reach * roll(0.5, 0.8), inner * 0.985),
      tip = at(from, reach - depth, inner * roll(0.86, 1.03))
    tip[u] += roll(-0.05, 0.05)
    g.beam(primer, root, knee, thick, thick * 1.4)
    g.beam(primer, knee, tip, thick, thick * 1.4)
    // Strips of skin stay on some of them and curl.
    if (roll() < 0.6) {
      const next = rim((i + 0.5 + roll(0.3, 0.8)) / posts)
      const curl = roll(0.94, 1.1),
        far = roll(0.05, 0.3)
      const strip = [
        at(from, -0.1, 1),
        at(next, -0.1, 1),
        at(next, far * 0.6, 1 + (curl - 1) * 0.6),
        at(from, far, curl),
      ]
      const face = add(strip[0], mul(at(middle, -0.1), -1))
      g.face(strip, paint.tungsten, face)
      g.face(strip, wall, mul(face, -1))
    }
  }
  const span = [0, 1].map(
    (n) => Math.max(...ring.map((p) => p[n])) - Math.min(...ring.map((p) => p[n])),
  )
  const far = span[0] > span[1] ? 0 : 1
  const beside = (): Flat => {
    const p: Flat = [...middle]
    p[far] += roll(-0.4, 0.4) * span[far]
    return p
  }
  if (flat)
    // A wing has spars along its span.
    for (const t of [-0.6, -0.12, 0.38]) {
      const from: Flat = [...middle]
      from[far] += (t * span[far]) / 2
      const thick = Math.min(0.16, thin * 1.1),
        reach = roll(-0.05, 0.45)
      const knee = at(from, reach * 0.4)
      const tip = at(from, reach)
      tip[1] += roll(-0.12, 0.05)
      g.beam(primer, at(from, -depth), knee, thick, 0.035)
      g.beam(primer, knee, tip, thick * 0.8, 0.035)
    }
  else {
    // The wall is stiffened from a hatch in the middle outwards.
    const hub = 0.34
    for (let i = 0; i < 12; i++) {
      const p = rim((i + 0.3) / 12)
      g.beam(primer, at(p, 0.05 - depth, hub), at(p, 0.05 - depth, inner), 0.07, 0.025)
    }
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      for (const [size, m] of [
        [hub, primer],
        [hub * 0.8, paint.tungsten],
        [0.68, primer],
      ] as const)
        if (lengths[i] > 0.03)
          g.beam(m, at(p, 0.05 - depth, size), at(q, 0.05 - depth, size), 0.06, 0.03)
    })
    // Boxes of equipment sit on it.
    for (let i = 0; i < 3 + 2 * wide; i++) {
      const size: V = [0, 0, 0]
      size[k] = roll(0.08, 0.24)
      size[u] = roll(0.12, 0.42)
      size[v] = roll(0.12, 0.42)
      g.box(
        [paint.carbon, paint.tungsten, paint.graphite, paint.steel][i % 4],
        at(inside(0.6), size[k] / 2 - depth),
        size,
        0.015,
      )
    }
  }
  const lines = flat ? 3 : Math.round(4 + 3 * wide)
  for (let i = 0; i < lines; i++) {
    const thick = Math.min(roll(0.016, 0.05), thin * 0.35)
    wire(
      [paint.steel, paint.copper, paint.carbon, paint.tungsten][i % 4],
      flat ? beside() : inside(),
      depth + roll(-0.3, 0.3),
      thick,
      0.12,
      0,
      7,
    )
  }
  // Cables hang out in loose bundles.
  for (let i = 0; i < (flat ? 3 : 4 + wide); i++) {
    const from = flat ? beside() : inside()
    for (let n = 0; n < 5; n++) {
      const near: Flat = [from[0] + roll(-0.03, 0.03), from[1] + roll(-0.03, 0.03)]
      const m = [paint.carbon, paint.carbon, paint.amber, paint.graphite, paint.vermilion][n]
      wire(m, near, depth + roll(-0.1, 0.45), roll(0.006, 0.011), 0.16, roll(0.05, 0.4), 4)
    }
  }
}

export function* cutHull(soup: Soup, parts: readonly Part[]): Slices<Cuts> {
  const mesh = new Mesh(soup)
  const { position } = mesh.data
  const bins = parts.map(() => Array.from({ length: CHUNKS }, () => [] as number[]))
  /** `sides` are the parts below and above the cut on its axis. */
  type Joint = { axis: number; sides: [number, number]; pod?: number }
  const joints: Joint[] = []
  let seams = 0
  let rest = Array.from(soup.index)
  const boxes = parts.map(boxOf)
  const foils = parts.flatMap((p, i) => (p.lifting && !p.hinge ? [i] : []))
  /** Halves by halves until a part has its chunks. */
  function* chop(index: number[], fields: Field[], bin: number[][], from = 0): Slices<void> {
    if (!fields.length) {
      bin[from] = index
      return
    }
    const [low, high] = yield* mesh.split(index, fields[0], 0, 0.4, 0.5)
    const more = fields.slice(1)
    yield* chop(low, more, bin, from)
    yield* chop(high, more, bin, from + 2 ** more.length)
  }
  for (const i of foils) {
    const [along, up, out] = boxes[i],
      side = Math.sign(out[0] + out[1])
    const flat = up[1] - up[0] < out[1] - out[0]
    const seam = ++seams
    const field: Field = flat
      ? (_x, _y, z) => side * z - wingStump
      : (_x, y, z) => (side * z > 4 ? y - finStump : -9)
    const [stays, goes] = yield* mesh.split(rest, field, seam, flat ? 0.5 : 0.3)
    rest = stays
    joints.push({ axis: flat ? 2 : 1, sides: flat && side < 0 ? [i, parts[i].on!] : [parts[i].on!, i] })
    const x = (along[0] + along[1]) / 2 - 1.5
    const tip = side > 0 ? out[1] : -out[0]
    const half: Field = flat
      ? (_x, _y, z) => side * z - (wingStump + tip) / 2
      : (_x, y) => y - (finStump + up[1]) / 2
    yield* chop(goes, [half, (a) => a - x], bins[i])
  }
  // Keep each bell and its tapered fairing together before slicing the
  // central fuselage. The wing and fin cuts above stay on the outboard
  // face of this same assembly when an entire side leaves the craft.
  const pods = podsOf(parts)
  for (const { i, side } of pods) {
    const [stays, goes] = yield* mesh.split(rest, (x, _, z) => side*z - nacelleCut(x), ++seams, .16, .32)
    rest = stays
    const mount = parts[i].on!
    joints.push({ axis: 2, sides: side < 0 ? [i, mount] : [mount, i], pod: side })
    yield* chop(goes, [(x) => x + 5.73, (_, y) => y], bins[i])
  }
  const bodies = parts.flatMap((p, i) => (p.lifting || isPod(p) ? [] : [i]))
  for (const [n, i] of bodies.entries()) {
    let own = rest
    if (n < bodies.length - 1) {
      const end = boxes[i][0][1],
        seam = ++seams
      ;[own, rest] = yield* mesh.split(rest, (x) => x - end, seam, 0.55)
      joints.push({ axis: 0, sides: [i, bodies[n + 1]] })
    }
    const y = (boxes[i][1][0] + boxes[i][1][1]) / 2
    if (pods.length) {
      yield* chop(own, [(_x, b) => b - y, (_x, _y, c) => c], bins[i])
      continue
    }
    // Older airframes included the side engines in each station.
    const [left, right] = yield* mesh.split(own, (_x, _y, z) => z - 3.35, 0, 0.1, 0.5)
    const [far, middle] = yield* mesh.split(left, (_x, _y, z) => z + 3.35, 0, 0.1, 0.5)
    yield* chop(middle, [(_x, b) => b - y, (_x, _y, c) => c], bins[i])
    bins[i][4] = right
    bins[i][5] = far
  }
  yield

  // Sheets get an inner side and an edge. Everything else is thick already.
  const { data, seam } = mesh
  const inner = new Map<number, number>()
  const [rgb, rough, kind] = paint.graphite
  const line = (v: number) => {
    let id = inner.get(v)
    if (id !== undefined) return id
    id = mesh.count
    for (let i = 0; i < 3; i++) data.position.push(position[v * 3 + i] - SKIN * data.normal[v * 3 + i])
    for (let i = 0; i < 3; i++) data.normal.push(-data.normal[v * 3 + i])
    data.color.push(((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 0.45)
    data.uv.push(-1, -1)
    data.uv2.push(rough, kind)
    data.plate.push(0, 0, 0)
    seam.push(0)
    inner.set(v, id)
    return id
  }
  const lining: number[][][] = []
  for (const bin of bins) {
    yield
    const own = bin.map((index) => {
      const out: number[] = []
      for (let i = 0; i < index.length; i += 3) {
        const v = [index[i], index[i + 1], index[i + 2]]
        if (
          !v.every(
            (a) => data.plate[a * 3] > 0 && data.uv[a * 2] < 0 && Math.abs(data.uv2[a * 2 + 1]) < 2,
          )
        )
          continue
        const w = v.map(line)
        out.push(w[0], w[2], w[1])
        for (let n = 0; n < 3; n++) {
          const m = (n + 1) % 3
          if (seam[v[n]] && seam[v[n]] === seam[v[m]])
            out.push(v[n], w[n], w[m], v[n], w[m], v[m], v[n], w[m], w[n], v[n], v[m], w[m])
        }
      }
      return out
    })
    lining.push(own)
  }
  yield

  // The opening that each cut leaves, one for the body and one for each engine.
  const caps: Cuts['caps'] = []
  const openings = joints.map(() => [[], [], []] as Flat[][])
  for (let v = 0; v < seam.length; v++) {
    const j = seam[v] - 1
    if (j < 0) continue
    const p: V = [position[v * 3], position[v * 3 + 1], position[v * 3 + 2]],
      { axis } = joints[j]
    const lobe = axis || pods.length || Math.abs(p[2]) < 3.3 ? 0 : p[2] > 0 ? 1 : 2
    openings[j][lobe].push([p[(axis + 1) % 3], p[(axis + 2) % 3]])
  }
  for (const [j, { axis, sides, pod }] of joints.entries()) {
    const foil = parts[sides[0]].lifting ? sides[0] : sides[1]
    const level =
      pod ? 0 : axis === 0
        ? boxes[sides[0]][0][1]
        : axis === 1
          ? finStump
          : Math.sign(boxes[foil][2][0] + boxes[foil][2][1]) * wingStump
    for (const [n, part] of sides.entries()) {
      const g = new Shell(true)
      openings[j].forEach((points, lobe) => {
        if (points.length > 8) dress(g, outline(points), level, axis, n ? -1 : 1, 31 * j + 7 * lobe + n)
      })
      // The exposed structure follows the curved mounting joint.
      if (pod) for (let v = 0; v < g.pos.length; v += 3) g.pos[v+2] += pod*nacelleCut(g.pos[v])
      const first = mesh.count
      append(mesh.data, g)
      caps.push({ part, beside: sides[1 - n], index: g.idx.map((v) => v + first) })
    }
    yield
  }
  const packed = {} as Record<Kind, Float32Array>
  for (const k of names) packed[k] = Float32Array.from(data[k])
  return { data: packed, skin: bins, lining, caps }
}

/** Frames lie in the shade of the hull around them. */
function append(data: Record<Kind, number[]>, g: Shell) {
  const { pos, norm, tint, finish } = g.content()
  const n = pos.length / 3
  for (let i = 0; i < n * 3; i++) {
    data.position.push(pos[i])
    data.normal.push(norm[i])
    data.plate.push(0)
  }
  for (let i = 0; i < n * 4; i++) data.color.push(i % 4 === 3 ? 0.6 : tint[i])
  for (let i = 0; i < n * 2; i++) {
    data.uv.push(-1)
    data.uv2.push(finish[i])
  }
}
/** Parts that hold together, or some chunks of a destroyed one. */
export type Wreck = { parts: ReadonlySet<number>; chunks?: readonly number[] }
/** Triangles of a piece: what is left of the skin, and the inside where it broke. */
export function pick(cuts: Cuts, { parts, chunks }: Wreck): number[] {
  const out: number[] = []
  const take = (list: ArrayLike<number>) => {
    for (let i = 0; i < list.length; i++) out.push(list[i])
  }
  const open = new Set<number>()
  for (const { part, beside, index } of cuts.caps)
    if (parts.has(part) && !parts.has(beside) && !chunks) {
      open.add(part)
      take(index)
    }
  for (const i of parts)
    for (let c = 0; c < CHUNKS; c++) {
      if (chunks && !chunks.includes(c)) continue
      take(cuts.skin[i]?.[c] ?? [])
      if (chunks || open.has(i)) take(cuts.lining[i]?.[c] ?? [])
    }
  return out
}
