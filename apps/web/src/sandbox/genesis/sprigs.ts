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
// of `leafview.ts` work out the same shapes for each pixel.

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
  const n = (((j % size) + size) % size) * size + (((i % size) + size) % size),
    k = n * 4
  // Beside a leaf the texels already name it, so its soft edge does as well.
  if (cover <= 0 && (data[k] || dist <= near[n])) return
  near[n] = dist
  const was = data[k] / 255
  data[k] = Math.round(255 * (1 - (1 - was) * (1 - cover)))
  if (cover > 0.3 || !was) {
    data[k + 1] = Math.round(255 * clamp(tone))
    data[k + 2] = Math.round(255 * clamp(a))
    data[k + 3] = Math.round(255 * clamp(b))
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
    const reach = Math.ceil((0.62 * size) / texel)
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
        const [d, rib] = inside(across, along, hand, cut, [h[7], h[8], h[9], h[3]])
        const foot = texel / (size * (0.5 + 0.5 * flat))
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
    const L = (long ? 1.05 : 1.45) * (0.8 + 0.4 * h[3]),
      a = (long ? 1.3 : 0.9) * (h[4] - 0.5)
    // Foot, way, length and half width of every shoot.
    const parts = [[-0.5 * L * Math.sin(a), -0.5 * L * Math.cos(a), a, L, thick]]
    for (let i = 0; i < (long ? 2 : 6); i++) {
      const t = long ? 0.35 + 0.25 * i : 0.12 + 0.13 * i,
        turn = a + (i % 2 ? -1 : 1) * (0.75 + 0.3 * draw(key, n * 16 + 7 + i))
      parts.push([
        (t - 0.5) * L * Math.sin(a),
        (t - 0.5) * L * Math.cos(a),
        turn,
        L * (1 - t) * (long ? 0.75 : 0.7) * (0.8 + 0.4 * draw(key, n * 16 + 13 - i)),
        thick * 0.9,
      ])
    }
    // Long needles stand apart and spread from the stem, so a shoot ends in
    // points at any size. As one soft shape it would look like a broad leaf.
    if (long) {
      parts.forEach(([fx, fy, turn, l], p) => {
        const row = Math.round(l * 30)
        for (let k = -4; k < row; k++) {
          const e = [0, 1, 2, 3].map((m) => chance[(k * 4 + m + p * 211 + n * 457 + 64) & 4095])
          // The first is the stem, and the last few make its tip.
          const stem = k === -4,
            t = stem ? 0 : k < 0 ? 0.97 : (k + e[0]) / row,
            lean = stem ? 0 : (k % 2 ? -1 : 1) * (0.95 - 0.6 * t * t) * (0.45 + 0.75 * e[1]),
            size = stem ? l : (0.34 + 0.2 * e[2]) * Math.min(1, 0.6 + t * 2),
            [s, c] = [Math.sin(turn + lean), Math.cos(turn + lean)],
            X = x + fx + t * l * Math.sin(turn),
            Y = y + fy + t * l * Math.cos(turn)
          const foot = 0.5 * texel,
            wide = stem ? 0.02 : 0.019,
            [a0, a1] = [X, X + size * s].sort((a, b) => a - b),
            [b0, b1] = [Y, Y + size * c].sort((a, b) => a - b)
          for (let J = Math.floor(b0 / texel) - 1; J <= Math.ceil(b1 / texel) + 1; J++)
            for (let I = Math.floor(a0 / texel) - 1; I <= Math.ceil(a1 / texel) + 1; I++) {
              const u = (I + 0.5) * texel - X,
                v = (J + 0.5) * texel - Y,
                along = u * s + v * c,
                off = Math.abs(u * c - v * s)
              if (off > wide + 2 * foot || along < -foot || along > size + foot) continue
              const w = wide * (1 - 0.6 * (along / size))
              put(
                sheet,
                I,
                J,
                Math.min(1, w / foot) * clamp((Math.max(w, foot) - off) / (2 * foot) + 0.5),
                off - w,
                stem ? 0.34 : 0.3 + 0.24 * e[3] + 0.22 * (along / size) + (0.08 * t) / l,
                0.5 + (0.5 * (x - X - u)) / far.leaf,
                0.5 + (0.5 * (y - Y - v)) / far.leaf,
              )
            }
        }
      })
      continue
    }
    parts.forEach(([fx, fy, turn, l, wide], p) => {
      const [s, c] = [Math.sin(turn), Math.cos(turn)],
        reach = Math.ceil((0.5 * l + wide) / texel) + 1
      const mx = x + fx + 0.5 * l * s,
        my = y + fy + 0.5 * l * c
      for (let j = -reach; j <= reach; j++)
        for (let i = -reach; i <= reach; i++) {
          const I = Math.floor(mx / texel) + i,
            J = Math.floor(my / texel) + j
          const X = (I + 0.5) * texel,
            Y = (J + 0.5) * texel,
            u = X - x - fx,
            v = Y - y - fy
          const along = u * s + v * c,
            off = u * c - v * s,
            w = wide * Math.min(1, 0.4 + (l + 0.7 * wide - along) / (4 * wide)),
            e = Math.abs(off) / Math.max(w, 1e-3)
          if (along < -0.4 * wide || along > l + 0.7 * wide || e > 1.1) continue
          // Needles lean forward, and each ends where it likes.
          const q = (along - Math.abs(off) * 1.3) * 21 + 9 * h[5],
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
    const u0 = at * sa
    for (let j = Math.floor((Math.min(0, ty) - 0.04) / dv); j <= (Math.max(0, ty) + 0.04) / dv; j++)
      for (let i = Math.floor((Math.min(0, tx) - 0.04) / du); i <= (Math.max(0, tx) + 0.04) / du; i++) {
        const I = Math.floor(u0 / du) + i,
          J = side / 2 + j,
          u = (I + 0.5) * du - u0,
          v = (j + 0.5) * dv
        const along = (u * x + v * y) / l,
          off = Math.abs(u * y - v * x) / l
        if (along < 0 || along > long) continue
        const w = Math.max(thick * (1 - (0.7 * along) / long), 0.5 * foot)
        put(
          sheet,
          I,
          J,
          clamp((w - off) / foot + 0.5),
          w - off,
          (0.34 + 0.26 * h[4] + 0.14 * s) * (0.5 + (0.6 * along) / long),
          0.5 + (0.5 * u) / sa / far.needle,
          0.5 + 0.5 * c,
        )
      }
  }
}

function blank(size: number, data = new Uint8Array(size * size * 4)): Sheet {
  // Where nothing is near the middle of a leaf is far, and a needle is none.
  for (let k = 0; k < size * size; k++) data.set([0, 110, 128, 128], k * 4)
  return { data, near: new Float32Array(size * size).fill(-1e9), size }
}
/** All layers, one after another, four bytes a texel. */
export function sprigs() {
  const data = new Uint8Array(depth * side * side * 4)
  for (const [n, layer] of layers.entries()) {
    const sheet = blank(side, data.subarray(n * side * side * 4, (n + 1) * side * side * 4))
    const key: Key = [world[0] + n, world[1]]
    if (layer.what === 'leaves') leaves(sheet, key, layer.hand, layer.cut)
    else if (layer.what === 'shoots') shoots(sheet, key, layer.thick)
    else needles(sheet, key, layer.needles, layer.view)
  }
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
