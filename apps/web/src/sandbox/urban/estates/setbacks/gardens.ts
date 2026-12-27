import { metal } from '../../../port/metalwork'
import { type Coating, type V, Y, unit } from '../../../vessel/geometry'
import { type Deck, ends, earth, porcelain, seal, wood, stainless, ferrule, vestibule } from './deck'

// Sculpt foliage round an inclined branch. Faces share normals but not
// colour. Larger deciduous leaves give way to silver scrub on hot roofs.
function bough(
  d: Deck,
  x: number,
  y: number,
  z: number,
  r: number,
  height: number,
  turn: number,
  colours: Coating[],
) {
  const { P, t, n, s } = d
  const count = s.near ? 8 : 5,
    levels = s.near ? 3 : 2
  let prev: V[] = [],
    old: V[] = []
  for (let k = 0; k <= levels; k++) {
    const v = k / levels
    const b = 0.31 + 0.69 * Math.sin(v * Math.PI)
    const layer: V[] = [],
      ns: V[] = []
    for (let j = 0; j < count; j++) {
      const f = turn + (2 * Math.PI * (j + k * 0.17)) / count
      const w = r * b * (0.91 + 0.09 * Math.sin(5.37 * j + 2.3 * k + turn))
      const a = Math.cos(f),
        c = Math.sin(f)
      layer.push(
        P(
          x + w * a + r * v * 0.13,
          y + (v - 0.5) * height + 0.064 * height * Math.sin(f * 2.8),
          z + w * c,
        ),
      )
      ns.push(unit(n(a * b, (v - 0.5) * 1.66, c * b)))
    }
    if (k === 0) t.face(layer, colours[0], [0, -1, 0])
    else
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count
        const colour = k === levels ? colours[2] : colours[(k + i) % 2]
        t.face([prev[i], prev[j], layer[j]], colour, ns[j], [old[i], old[j], ns[j]])
        t.face([prev[i], layer[j], layer[i]], colour, ns[i], [old[i], ns[j], ns[i]])
      }
    prev = layer
    old = ns
  }
  t.face(prev, colours[2], Y, old)
}
const sage = [0x4c553c, 0x716e46, 0x93905e].map((v) => metal.grit(v))
const laurel = [0x254135, 0x395337, 0x698049].map((v) => metal.grit(v))
const branch = metal.grit(0x59412d)
function tree(d: Deck, x: number, z: number, phase: number, scale: number) {
  const { P, t, s, h } = d
  const colours = s.hot ? sage : laurel
  const fall = Math.min(h - 0.16, (s.hot ? 2.91 : 3.97) * scale) - 0.58
  const w = Math.min(1.23, fall * 0.458)
  const mid = 0.58 + fall * 0.603
  const dx = 0.23 * Math.cos(phase)
  t.pipe(branch, P(x, 0.42, z), P(x + dx, mid, z), 0.1, 6, 0.057)
  const limbs = s.near ? 4 : 2
  for (let k = 0; k < limbs; k++) {
    const theta = phase + k * 2.39996
    const q = x + 0.46 * w * Math.cos(theta),
      v = z + 0.41 * w * Math.sin(theta)
    const crown = mid + fall * (k === 0 ? 0.131 : k === 1 ? -0.028 : -0.082)
    if (s.near) t.pipe(branch, P(x + dx * 0.55, mid - 0.251 * fall, z), P(q, crown, v), 0.051, 5, 0.022)
    bough(d, q, crown, v, w * (k === 0 ? 0.78 : 0.594), fall * (k === 0 ? 0.42 : 0.368), theta, colours)
  }
}

// Two low stone garden walls, the wood bench on the inside and a run
// of irrigation tubing directly below the cap. Cold terraces have closed
// seed beds under pitched glass, with no trees left outside on the ice.
function bed(d: Deck, x: number, z: number, length: number, r: number, grow: boolean) {
  const { s, t, P, panel, block } = d,
    { lod } = s
  const left = x - length / 2,
    right = x + length / 2
  const wall = s.hot ? s.p.flank : s.concrete,
    finish = s.hot ? sage : laurel
  const y = grow ? 0.605 : 0.475
  block(wall, x, y / 2 - 0.01, z, length, y + 0.02, r * 2)
  if (!lod) {
    panel(s.cold ? s.p.glass : finish[1], x, y + 0.024, z, length - 0.13, 2 * r - 0.112)
    return
  }
  panel(earth, x, y + 0.017, z, length - 0.08, 2 * r - 0.093)
  for (const k of ends) {
    block(s.p.rib, x, y + 0.024, z + (r - 0.046) * k, length + 0.061, 0.087, 0.121)
    if (s.near)
      t.pipe(
        stainless,
        P(left, y - 0.108, z + k * (r + 0.017)),
        P(right, y - 0.108, z + k * (r + 0.017)),
        0.036,
        5,
      )
  }
  if (s.cold || grow) {
    const high = Math.min(d.h - 0.04, y + Math.min(1.384, r * 0.878)),
      lo = y + 0.184
    const m = s.cold ? metal.glass(0x396065) : metal.glass(0x457370)
    const bays = Math.max(2, Math.round(length / (s.near ? 1.2 : 3.51)))
    const arc = (x: number, v: number) => P(x, high - Math.abs(v) * (high - lo), z + r * 0.93 * v)
    for (const side of ends) {
      const q = (x: number, l: number) => arc(x, l * side)
      t.face([q(left, 0), q(right, 0), q(right, 1), q(left, 1)], m, Y)
      t.face(
        [q(left, 1), q(right, 1), P(right, y, z + side * r), P(left, y, z + side * r)],
        s.core,
        d.n(0, 0, side),
      )
      for (let j = 0; j <= bays; j++) {
        const a = left + ((right - left) * j) / bays
        t.beam(stainless, q(a, 0), q(a, 1), 0.088, 0.083)
      }
      const end = x + (side * length) / 2
      t.face(
        [arc(end, -1), arc(end, 0), arc(end, 1), P(end, y, z + r), P(end, y, z - r)],
        s.p.frame,
        d.n(side, 0, 0),
      )
    }
    d.edge(s.p.shell, x, length + 0.042, z, high, 0.101)
  } else {
    const count = Math.min(9, Math.max(1, Math.floor(length / 2.865)))
    if (s.near)
      for (let j = 0; j < count; j++) {
        const u = left + (length * (j + 0.5)) / count
        bough(d, u, y + 0.183, z - 0.214 * r, Math.min(0.603, r * 0.62), 0.538, j + z, finish)
      }
    else block(finish[1], x, y + 0.133, z, length - 0.691, 0.266, r * 1.59)
  }
}

export function orchard(d: Deck, grow = false) {
  const { s, a, b, h, floor, seat } = d
  const r = Math.min(1.27, b * 0.322)
  const road = b > 3.2
  const z = road ? r - b + 0.293 : 0
  const left = -a + 0.297,
    right = a - 0.19
  const half = Math.max(1, Math.floor(a / 9))
  const unit = (right - left) / half
  for (let k = 0; k < half; k++) {
    const x = left + unit * (k + 0.5)
    bed(d, x, z, unit - 0.61, r, grow)
    if (s.lod && !s.cold && !grow && h > 2.65) {
      const trees = Math.max(1, Math.floor(unit / 5.64))
      for (let j = 0; j < trees; j++) {
        const u = x + (unit - 1.982) * ((j + 0.5) / trees - 0.5)
        tree(d, u, z, u * 2.17, 0.93 - 0.058 * (j % 3))
      }
    }
    if (road && k % 2 === 0) seat(x, z + r + 0.521, Math.min(3.68, unit * 0.644), 1)
  }
  if (!road) return
  const u = Math.min(r, b * 0.249)
  // Reserve foot space in front of the bench, then fit a second row.
  // Only deep terraces get a third bed. Keep its two working aisles clear.
  const inner = z + r + 0.96
  const outer = b - 2 * u - 0.398
  if (outer - inner >= 1.2) {
    const triple = grow && -r - inner >= 1.3 && outer - r >= 1.3
    const end = triple ? -r - 0.1 : outer
    const centre = (inner + end) / 2
    const strip = Math.min(end - inner, 1.61)
    floor(s.soffit, 0.094, 0.034, centre, 2 * a - 0.53, strip)
    bed(d, 0.26 * a, b - u - 0.263, 1.296 * a, u, grow)
    seat(-0.671 * a, b - u - 0.307, Math.min(3.041, a * 0.46), -1)
    if (s.near) d.edge(s.p.light, 0.094, 2 * a - 0.58, centre - strip * 0.5, 0.049, 0.045)
    if (triple) bed(d, -0.12 * a, 0, 1.26 * a, r, true)
  }
}

// The community greenhouse has its opaque back to the service side.
// The public face opens under a rain porch, with one uncovered end
// for mature trees or a cold frame in the ice settlement.
export function winterGarden(d: Deck) {
  const { s, a, b, h, t, press, P, block, edge, floor, seat } = d
  const { p } = s
  const e = Math.min(18, a - 0.711)
  const rear = -b + 0.657,
    ridge = -0.46 * b
  const front = 0.27 * b,
    shoulder = front - 0.674
  const apex = h - 0.147,
    back = h * 0.657,
    neck = h * 0.706
  const roof = s.hot ? metal.glass(0x355253) : metal.glass(0x456770)
  const cover = s.hot ? metal.enamel(0x985636) : p.shell
  press(
    -e,
    e,
    [
      [rear, 0],
      [rear, back],
      [ridge, apex],
      [shoulder, neck],
      [front, h * 0.604],
      [front, 0],
    ],
    [s.core, p.rib, roof, cover, p.glass],
    p.frame,
  )
  block(p.rib, 0, h - 0.088, ridge, 2 * e + 0.066, 0.176, 0.321)

  const left = -e + 0.386,
    right = 0.462 * e
  const mid = (left + right) / 2,
    span = right - left
  const lip = b - 0.434,
    spring = 0.575 * h
  const drop = s.hot ? 0.211 : s.cold ? 0.418 : 0.318
  press(
    left,
    right,
    [
      [front - 0.073, spring - 0.135],
      [front - 0.073, spring],
      [lip, spring - drop],
      [lip, spring - drop - 0.135],
    ],
    [p.rib, cover, p.rib],
    s.soffit,
  )
  const foot = lip - 0.427
  const bays = Math.ceil(span / 5.69)
  const station = (i: number) => left + 0.238 + (i * (span - 0.476)) / bays
  const high = spring - drop + 0.014
  for (let i = 0; i <= bays; i++) {
    const x = station(i)
    block(p.frame, x, (high - 0.021) / 2, foot, 0.194, high + 0.021, 0.194)
    if (!s.lod) continue
    block(p.flank, x, 0.242, foot, 0.373, 0.496, 0.354)
    t.beam(p.rib, P(x, high - 0.731, foot), P(x, high - 0.041, foot - 0.934), 0.163, 0.105)
    if (i < bays && (i === 0 || i === bays - 1))
      seat(station(i + 0.5), foot - 0.563, Math.min(2.74, span / bays - 0.93), -1)
  }
  const x = e * 0.752,
    z = b - 1.794
  bed(d, x, z, e * 0.397, 1.213, s.cold)
  if (!s.lod) return
  if (!s.cold) tree(d, x, z, 1.21, 1.052)
  floor(wood, mid, 0.032, (lip + front) / 2, span, lip - front + 0.044)
  edge(stainless, mid, span + 0.064, lip, spring - drop - 0.067, 0.162)
  // Monitor ribs land on the same ridge as the weather cap and run
  // down to a folded collection channel above the entrance.
  const runs = Math.ceil((2 * e) / (s.near ? 3.11 : 6.23))
  for (let i = 0; i <= runs; i++) {
    const u = (e - 0.068) * ((2 * i) / runs - 1)
    t.beam(stainless, P(u, apex, ridge), P(u, neck, shoulder), 0.112, 0.124)
    if (s.near && i % 2 === 0) t.beam(p.frame, P(u, back, rear), P(u, apex, ridge), 0.146, 0.138)
  }
  edge(p.frame, 0, 2 * e + 0.081, shoulder, neck, 0.167)
  const door = -0.291 * e
  block(seal, door, 1.202, front + 0.04, 3.012, 2.419, 0.166)
  block(cover, door, 2.421, front + 0.241, 3.488, 0.274, 0.526)
  block(p.light, door, 2.279, front + 0.42, 2.514, 0.046, 0.1)
  for (const side of ends) {
    block(p.flank, door + side * 1.491, 1.149, front + 0.183, 0.341, 2.321, 0.403)
    block(roof, door + side * 0.666, 1.157, front + 0.12, 1.29, 2.242, 0.096)
    if (!s.near) continue
    block(stainless, door + side * 0.044, 1.148, front + 0.162, 0.063, 2.258, 0.082)
    block(p.rib, door + side * 0.658, 0.209, front + 0.163, 1.258, 0.239, 0.067)
    const u = side * (e - 0.384)
    t.pipe(ferrule, P(u, -0.029, rear - 0.059), P(u, back, rear - 0.059), 0.084, 8)
    for (const y of [0.347, back - 0.208]) block(p.frame, u, y, rear - 0.072, 0.251, 0.09, 0.168)
  }
  if (s.near) edge(stainless, 0, 2 * e + 0.068, rear - 0.052, back, 0.187)
}

export function bath(d: Deck) {
  if (d.s.cold) {
    orchard(d, true)
    return
  }
  const { P, a, b, t, s, block, panel, floor, pipe, edge } = d
  const w = Math.min(b * 0.496, 3.705),
    l = Math.min(14, a * 0.85),
    z = -b * 0.265
  const water = metal.glass(s.hot ? 0x32706a : 0x2d666f)
  const rim = 0.68
  block(s.soffit, 0, 0.253, z, l * 2 + 0.85, 0.548, w * 2 + 0.92)
  panel(water, 0, 0.543, z, l * 2, w * 2)
  for (const k of ends) {
    block(porcelain, 0, 0.578, z + (w + 0.215) * k, 2 * l + 0.86, 0.204, 0.433)
    block(porcelain, k * (l + 0.218), 0.578, z, 0.433, 0.204, 2 * w)
    if (!s.lod) continue
    edge(seal, 0, 2 * l - 0.08, z + (w + 0.44) * k, 0.574, 0.048)
    const u = -l + 0.912 + k * 0.301
    const hand = 1.405
    pipe(ferrule, u, 0, z + w + 0.274, rim - 0.056, hand, 0.042)
    pipe(ferrule, u, 0, z + w - 0.382, 0.515, hand, 0.043)
    t.pipe(ferrule, P(u, hand, z + w + 0.28), P(u, hand, z + w - 0.384), 0.042, 7)
    if (s.near) edge(s.p.light, 0, 2 * l - 0.973, z + (w - 0.016) * k, 0.572, 0.041)
  }
  if (a > 11 && b > 7) vestibule(d, 0.489 * a, Math.min(0.75 * b, b - 1.79))
  if (!s.lod) return
  if (s.near)
    for (let j = 0; j < 4; j++) {
      const x = l * 0.853 - j * 0.35
      block(s.p.glass, x, 0.539, z, 0.164, 0.04, 1.999 * w)
    }
  // Access steps ascend to the rim; a slot drain runs along their foot.
  for (let i = 0; i < 3; i++) {
    const depth = 0.34,
      h = (3 - i) * 0.17
    block(s.concrete, 0.626 * l, h * 0.5, z + w + 0.441 + (i + 0.5) * depth, 2.85, h, depth - 0.013)
  }
  if (s.near) {
    const foot = z + w + 1.528
    block(seal, 0.626 * l, 0.008, foot, 3.121, 0.037, 0.101)
    for (const k of ends) edge(stainless, 0.626 * l, 3.162, foot + 0.059 * k, 0.023, 0.038)
  }
  if (b > 4.5) {
    floor(wood, 0, 0.037, 0.75 * b, a * 1.91, b * 0.46)
    const n = Math.min(6, Math.max(2, Math.floor(a / 2.48)))
    for (let j = 0; j < n; j++) {
      const x = -0.75 * a + 2.051 * j
      const v = 0.762 * b
      for (const k of ends) block(stainless, x + k * 0.311, 0.171, v, 0.064, 0.319, 1.191)
      block(porcelain, x, 0.365, v - 0.261, 0.827, 0.129, 1.322)
      t.beam(porcelain, P(x, 0.37, v + 0.387), P(x, 0.712, v + 0.919), 0.118, 0.814)
    }
  }
}
