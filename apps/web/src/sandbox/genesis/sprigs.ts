import type { Key } from './exact.ts'
import { outline } from './leaf.ts'
import { needleOf } from './leafage.ts'
import { natives, organs } from './natives.ts'
import { draw } from './swift.ts'

// Leaves in groups and needles on a shoot, drawn once and then looked up.
//
// Crowns lie many layers deep on the screen, and each layer pays for its
// outline. Here a kind has a field of leaves that repeats without a seam. A
// group takes its part of the field at a place and a turn of its own, and every
// leaf in it still has a colour and a tilt of its own, because each texel knows
// how far off the middle of its leaf is. Right in front of the eye the shaders
// of `leaves.wgsl.ts` work out the same shapes for each pixel.

/** Texels along one side of a layer. */
export const side = 256
/** Cells of a field along one side, and their size in lengths of a leaf. */
export const cells = 6,
  cell = 0.72
/** Close to the eye a needle of the field would be three texels long. Shoots are
 * kept a second time with this many times the detail, cut into as many tiles
 * each way. A tile is a layer, and those come after all others. */
export const finer = 4
/** Views of a brush of needles, from along its stem to back along it. */
export const views = 6
/** Lengths of a needle that a brush repeats after, and its height. */
export const brush = { long: 4, high: 2.3 } as const
/** Furthest way to the middle of a leaf, and to the foot of a needle. */
export const far = { leaf: 1.3, needle: 1.5 } as const

const world: Key = [0x5b1d, 0x77a3]
type Outline = ReturnType<typeof outline>
type Needles = { lean: number; dense: number; thick: number }
export type Layer =
  | { what: 'leaves'; hand: number; cut: Outline }
  | { what: 'shoots'; thick: number }
  | { what: 'brush'; needles: Needles; view: number }

export const needlesOf = (g: { lean: number; tuft: number }): Needles =>
  g.tuft > 8
    ? { lean: g.lean + 0.2, dense: 9, thick: 0.02 }
    : { lean: g.lean + 0.2, dense: 7.5, thick: 0.042 }

/** What is drawn, and for each kind where its field and its brush are. */
export const { layers, field } = (() => {
  const layers: Layer[] = [],
    names = new Map<string, number>()
  const once = (name: string, make: () => Layer[]) => {
    if (!names.has(name)) {
      names.set(name, layers.length)
      layers.push(...make())
    }
    return names.get(name)!
  }
  const field = natives.map(({ leaf, genome: g }): [number, number] => {
    if (leaf === organs.needles) {
      const needles = needlesOf(g),
        long = needleOf(g) > 0.1
      return [
        once('shoots' + long, () => [{ what: 'shoots', thick: long ? 0.32 : 0.13 }]),
        once('brush' + Object.values(needles), () =>
          Array.from({ length: views }, (_, view) => ({ what: 'brush', needles, view })),
        ),
      ]
    }
    if (leaf !== organs.leaves) return [0, 0]
    // Kinds whose leaves are nearly as wide share a field.
    const hand = g.palm > 0.5 ? Math.max(0.05, g.cut) : 0,
      cut = outline(g)
    const name = hand
      ? 'hand'
      : cut[1] > 1
        ? 'lobes' + cut
        : 'plain' + Math.round(Math.log2(cut[0]) * 2.5)
    return [once(name, () => [{ what: 'leaves', hand, cut }]), 0]
  })
  return { layers, field }
})()
/** Layers that also exist in tiles, in the order of these. */
export const close = layers.flatMap(({ what }, n) => (what === 'shoots' ? [n] : []))
export const depth = layers.length + close.length * finer * finer
export const baseBytes = layers.length * side * side * 4

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const step = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const fract = (x: number) => x - Math.floor(x)

/** Half the width of a blade at a share of its length, as `bladeHalf` in
 * kinds.ts has it. */
function half(u: number, [wide, lobes, deep, widest]: Outline, r: number[]) {
  if (u <= 0 || u >= 1) return 0
  const x = u < widest ? u / widest : (1 - u) / (1 - widest)
  let h = (1 - (1 - x) * (1 - x)) ** (u < widest ? 0.5 + 0.25 * r[0] : 0.6 + 0.35 * r[1])
  if (lobes > 1)
    h *=
      1 -
      deep *
        (0.5 + 0.5 * Math.cos(2 * Math.PI * (u * lobes + 0.25 * (r[2] - 0.5)))) ** 1.4 *
        step(0, 0.12, u) *
        (1 - step(0.86, 1, u))
  return wide * (0.9 + 0.2 * r[1]) * h
}
/** How far a point lies inside a leaf, and how far from its nearest rib. x
 * across, y along from the end of the stalk. */
function inside(x: number, y: number, hand: number, cut: Outline, r: number[]): [number, number] {
  if (!hand) {
    const u = (y - 0.08) / 0.92
    if (u < 0) return [y > -0.05 ? 0.012 - Math.abs(x) : -0.1, 0]
    return [half(u, cut, r) - Math.abs(x), Math.abs(x)]
  }
  y -= 0.2
  let best = 0.13 - Math.hypot(x, y),
    rib = 1
  x = Math.abs(x)
  for (let i = 0; i < 3; i++) {
    const a = i === 0 ? 0 : i === 1 ? 0.82 + 0.12 * (r[0] - 0.5) : 1.72 + 0.2 * (r[1] - 0.5),
      long = i === 0 ? 0.78 : i === 1 ? 0.68 : 0.4
    const t = (x * Math.sin(a) + y * Math.cos(a)) / long,
      off = Math.abs(x * Math.cos(a) - y * Math.sin(a))
    if (t <= 0 || t >= 1) continue
    const w =
      (0.38 - 0.11 * hand) *
      long *
      (1 - t) ** 0.62 *
      Math.min(1, 0.55 + 1.6 * t) *
      (0.8 + 0.42 * (1 - fract(t * 3.4 + 0.2 * r[2])) * step(0.2, 0.45, t) + 0.12 * step(0.35, 0, t))
    best = Math.max(best, (w - off) * 0.8)
    rib = Math.min(rib, off)
  }
  if (y < 0) best = Math.max(best, 0.014 - x)
  return [best, rib]
}

/** Four bytes for a texel: cover, tone, and two ways to where it belongs. */
type Sheet = { data: Uint8Array<ArrayBuffer>; near: Float32Array; size: number }
function put(
  { data, near, size }: Sheet,
  i: number,
  j: number,
  cover: number,
  dist: number,
  tone: number,
  a: number,
  b: number,
) {
  // Both sheet sizes are powers of two. Wrap negative coordinates too.
  const mask = size - 1,
    n = (j & mask) * size + (i & mask),
    k = n * 4
  // Beside a leaf the texels already name it, so its soft edge does as well.
  if (cover <= 0 && (data[k] || dist <= near[n])) return
  near[n] = dist
  const was = data[k] / 255
  // Typed byte writes already truncate. All four channels are unsigned.
  data[k] = 0.5 + 255 * (1 - (1 - was) * (1 - cover))
  if (cover > 0.3 || !was) {
    data[k + 1] = 0.5 + 255 * clamp(tone)
    data[k + 2] = 0.5 + 255 * clamp(a)
    data[k + 3] = 0.5 + 255 * clamp(b)
  }
}

function leaves(sheet: Sheet, key: Key, hand: number, cut: Outline) {
  const texel = (cells * cell) / side
  const all = Array.from({ length: cells * cells }, (_, n) => ({
    h: Array.from({ length: 10 }, (_, k) => draw(key, n * 16 + k)),
    n,
  })).sort((a, b) => a.h[0] - b.h[0])
  for (const { h, n } of all) {
    const x = ((n % cells) + 0.5 + 0.7 * (h[1] - 0.5)) * cell,
      y = (Math.floor(n / cells) + 0.5 + 0.7 * (h[2] - 0.5)) * cell
    // Each leaf has its size and leans its own way, so most are seen aslant.
    const size = 0.74 + 0.42 * h[3],
      flat = 0.4 + 0.6 * Math.sqrt(h[4]),
      [s, c] = [Math.sin(2 * Math.PI * h[5]), Math.cos(2 * Math.PI * h[5])],
      [ws, wc] = [Math.sin(2 * Math.PI * h[6]), Math.cos(2 * Math.PI * h[6])]
    const reach = Math.ceil((0.62 * size) / texel),
      ribs = [h[7], h[8], h[9], h[3]],
      foot = texel / (size * (0.5 + 0.5 * flat))
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const I = Math.floor(x / texel) + i,
          J = Math.floor(y / texel) + j
        let u = (I + 0.5) * texel - x,
          v = (J + 0.5) * texel - y
        const dx = -u,
          dy = -v,
          more = (u * wc + v * ws) * (1 / flat - 1)
        u = (u + wc * more) / size
        v = (v + ws * more) / size
        const across = u * c - v * s,
          along = u * s + v * c + 0.5
        const [d, rib] = inside(across, along, hand, cut, ribs)
        const vein =
          1 - step(0.1, 0.3, Math.abs(fract((along - Math.abs(across) * 0.8) * (6 + 3 * h[7])) - 0.5))
        put(
          sheet,
          I,
          J,
          clamp(d / foot + 0.5),
          d,
          0.42 + 0.3 * (1 - step(0, 0.03, rib)) + 0.1 * vein + 0.12 * Math.sign(across) * (1 - flat),
          0.5 + (0.5 * dx) / far.leaf,
          0.5 + (0.5 * dy) / far.leaf,
        )
      }
  }
}

/** Shoots that point up the sheet, each with side shoots in two rows. */
function shoots(sheet: Sheet, key: Key, thick: number) {
  const texel = (cells * cell) / sheet.size,
    long = thick > 0.2,
    chance = Float32Array.from({ length: 4096 }, (_, k) => draw(key, 9000 + k))
  const all = Array.from({ length: cells * cells }, (_, n) => ({
    h: Array.from({ length: 6 }, (_, k) => draw(key, n * 16 + k)),
    n,
  })).sort((a, b) => a.h[0] - b.h[0])
  for (const { h, n } of all) {
    const x = ((n % cells) + 0.5 + 0.8 * (h[1] - 0.5)) * cell,
      y = (Math.floor(n / cells) + 0.5 + 0.8 * (h[2] - 0.5)) * cell
    const L = (long ? 1.05 : 1.2) * (0.8 + 0.4 * h[3]),
      a = 1.3 * (h[4] - 0.5)
    // Foot, way, length and half width of every shoot.
    const parts = [[-0.5 * L * Math.sin(a), -0.5 * L * Math.cos(a), a, L, thick]]
    for (let i = 0; i < (long ? 2 : 6); i++) {
      const t = long ? 0.35 + 0.25 * i : 0.12 + 0.13 * i,
        turn = a + (i % 2 ? -1 : 1) * (0.75 + 0.3 * draw(key, n * 16 + 7 + i))
      parts.push([
        (t - 0.5) * L * Math.sin(a),
        (t - 0.5) * L * Math.cos(a),
        turn,
        L * (1 - t) * (long ? 0.75 : 0.62) * (0.8 + 0.4 * draw(key, n * 16 + 13 - i)),
        thick * 0.9,
      ])
    }
    parts.forEach(([fx, fy, turn, l, wide], p) => {
      const [s, c] = [Math.sin(turn), Math.cos(turn)],
        reach = Math.ceil((0.5 * l + wide) / texel) + 1
      const mx = Math.floor((x + fx + 0.5 * l * s) / texel),
        my = Math.floor((y + fy + 0.5 * l * c) / texel)
      // Intersect each row with a strip around the shoot. The detailed
      // tiles have millions of empty texels outside these narrow strips.
      const margin = 1.1 * wide / Math.abs(c), x0 = x + fx
      for (let J = my - reach; J <= my + reach; J++) {
        const Y = (J + 0.5) * texel, v = Y - y - fy
        let left = mx - reach, right = mx + reach
        if (Math.abs(c) > 1e-6) {
          const center = x0 + (v * s) / c
          left = Math.max(left, Math.floor((center - margin) / texel - 0.5))
          right = Math.min(right, Math.ceil((center + margin) / texel - 0.5))
        }
        for (let I = left; I <= right; I++) {
          const X = (I + 0.5) * texel,
            u = X - x - fx,
            along = u * s + v * c,
            off = u * c - v * s,
            w = wide * Math.min(1, 0.5 + (l + 0.7 * wide - along) / (1.6 * wide)),
            e = Math.abs(off) / Math.max(w, 1e-3)
          if (along < -0.4 * wide || along > l + 0.7 * wide || e > 1.1) continue
          // Needles lean forward, and each ends where it likes.
          const q = (along - Math.abs(off) * 1.3) * (long ? 17 : 21) + 9 * h[5],
            own = chance[(Math.floor(q) * 2 + (off > 0 ? 1 : 0) + p * 97 + n * 131) & 4095]
          const line = clamp(1.5 * (0.52 - 0.2 * e - Math.abs(fract(q) - 0.5 + 0.3 * (own - 0.5))) * 3)
          const cover = Math.max(e < 0.16 ? 1 : 0, line * step(1, 0.86, e / (0.6 + 0.45 * own)))
          put(
            sheet,
            I,
            J,
            cover,
            -e,
            0.3 + 0.3 * e * own + 0.14 * own + (0.1 * along) / l,
            0.5 + (0.5 * (x - X)) / far.leaf,
            0.5 + (0.5 * (y - Y)) / far.leaf,
          )
        }
      }
    })
  }
}

/** Needles all around a stem that runs along the sheet, from one side. */
function needles(sheet: Sheet, key: Key, { lean, dense, thick }: Needles, view: number) {
  const ca = ((view + 0.5) / views) * 2 - 1,
    sa = Math.sqrt(1 - ca * ca)
  const per = brush.long * dense,
    du = (brush.long * sa) / side,
    dv = brush.high / side,
    foot = Math.sqrt(du * dv)
  const all = []
  for (let j = 0; j < per; j++)
    for (let m = 0; m < 9; m++) {
      const h = [0, 1, 2, 3, 4].map((k) => draw(key, (j * 9 + m) * 8 + k)),
        a = (m + 0.8 * (h[0] - 0.5) + 0.4 * j) * ((2 * Math.PI) / 9)
      if (Math.sin(a) > -0.8)
        all.push({ h, s: Math.sin(a), c: Math.cos(a), at: (j + 0.5 + 0.7 * (h[1] - 0.5)) / dense })
    }
  all.sort((a, b) => a.s - b.s)
  let stem = false
  const woody = () => {
    stem = true
    for (
      let j = Math.floor((-0.05 / brush.high + 0.5) * side);
      j <= (0.05 / brush.high + 0.5) * side;
      j++
    )
      for (let i = 0; i < side; i++)
        put(sheet, i, j, 1, 1, 1, 0.5, 0.5 + 7 * ((j + 0.5) / side - 0.5) * brush.high)
  }
  for (const { h, s, c, at } of all) {
    if (s > 0.45 && !stem) woody()
    const tilt = lean * (0.8 + 0.4 * h[2]),
      x = Math.cos(tilt) * sa - Math.sin(tilt) * s * ca,
      y = Math.sin(tilt) * c,
      l = Math.max(1e-3, Math.hypot(x, y)),
      long = (0.75 + 0.35 * h[3]) * l
    const [tx, ty] = [(x / l) * long, (y / l) * long]
    const u0 = at * sa,
      center = Math.floor(u0 / du),
      left = center + Math.floor((Math.min(0, tx) - 0.04) / du),
      right = center + (Math.max(0, tx) + 0.04) / du,
      light = 0.34 + 0.26 * h[4] + 0.14 * s
    for (let j = Math.floor((Math.min(0, ty) - 0.04) / dv); j <= (Math.max(0, ty) + 0.04) / dv; j++) {
      const J = side / 2 + j, v = (j + 0.5) * dv
      for (let I = left; I <= right; I++) {
        const u = (I + 0.5) * du - u0,
          along = (u * x + v * y) / l
        if (along < 0 || along > long) continue
        const w = Math.max(thick * (1 - (0.7 * along) / long), 0.5 * foot),
          off = Math.abs(u * y - v * x) / l
        put(
          sheet,
          I,
          J,
          clamp((w - off) / foot + 0.5),
          w - off,
          light * (0.5 + (0.6 * along) / long),
          0.5 + (0.5 * u) / sa / far.needle,
          0.5 + 0.5 * c,
        )
      }
    }
  }
}

const empty = new Uint32Array(Uint8Array.of(0, 110, 128, 128).buffer)[0]
function blank(size: number, data = new Uint8Array(size * size * 4)): Sheet {
  // Where nothing is near the middle of a leaf is far, and a needle is none.
  new Uint32Array(data.buffer, data.byteOffset, size * size).fill(empty)
  return { data, near: new Float32Array(size * size).fill(-1e9), size }
}
/** The repeated species fields, four bytes per texel, in layer order. */
export function baseSprigs(data = new Uint8Array(baseBytes)) {
  for (const [n, layer] of layers.entries()) {
    const sheet = blank(side, data.subarray(n * side * side * 4, (n + 1) * side * side * 4))
    const key: Key = [world[0] + n, world[1]]
    if (layer.what === 'leaves') leaves(sheet, key, layer.hand, layer.cut)
    else if (layer.what === 'shoots') shoots(sheet, key, layer.thick)
    else needles(sheet, key, layer.needles, layer.view)
  }
  return data
}

/** Allocate the complete sheet and paint the high-detail shoot tiles
 * at its end. The first layers can arrive while this runs. */
export function closeSprigs() {
  const data = new Uint8Array(depth * side * side * 4)
  for (const [k, n] of close.entries()) {
    const large = blank(side * finer)
    shoots(large, [world[0] + n, world[1]], (layers[n] as { thick: number }).thick)
    for (let tile = 0; tile < finer * finer; tile++)
      for (let j = 0; j < side; j++) {
        const from = ((Math.floor(tile / finer) * side + j) * finer * side + (tile % finer) * side) * 4
        data.set(
          large.data.subarray(from, from + side * 4),
          ((layers.length + k * finer * finer + tile) * side + j) * side * 4,
        )
      }
  }
  return data
}

/** All layers, including the same local fallback used during authoring. */
export function sprigs() {
  return baseSprigs(closeSprigs())
}
