import type { Rock, Tone, World } from './world.ts'
import { regime } from './world.ts'

// The surface of rock: colour, shine and the last two centimetres of relief.
//
// Everything comes from the position inside the rock and from causes:
// minerals, beds, liquid, air, light, age. Built for a shader: 32-bit
// integers, + - * / sqrt floor, no search over more than eight cells. Lattices
// finer than 20 cm have whole numbers of cells per metre, so a shader may take
// whole metres off the position and add them back as integers.
//
// crates/environment/examples/rock_skin.rs holds the same formulas, draws them
// for judging against photos, and prints the numbers that skin.test.mjs expects.

type P = readonly [number, number, number]
const { floor, sqrt, min, max, abs, imul } = Math
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const add = (a: P, b: P, t: number): P => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t]
const times = (a: P, t: number): P => [a[0] * t, a[1] * t, a[2] * t]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const whole = (x: number) => floor(x + 0.5)
const clamp = (x: number) => max(min(x, 1), 0)
function rise(x: number, a: number, b: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// ---- Numbers from places ----

function stir(h: number) {
  h = imul(h ^ (h >>> 16), 0x85ebca6b)
  h = imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
export const sub = (k: number, n: number) => stir(k + imul(n, 0x9e3779b1))
/** Two steps, so that no shift of the lattice brings the same numbers back. */
const row = (k: number, i: number, j: number) => stir(k + imul(i, 0x9e3779b1) + imul(j, 0x85ebca77))
const site = (r: number, l: number) => stir(r + imul(l, 0xc2b2ae3d))
/** The nth number of a site, 0 to 1. */
export const draw = (id: number, n: number) => (sub(id, n) >>> 8) / 16777216

function slope(h: number, x: number, y: number, z: number) {
  const g = h & 15
  const u = g < 8 ? x : y,
    v = g < 4 ? y : g === 12 || g === 14 ? x : z
  return (g & 1 ? -u : u) + (g & 2 ? -v : v)
}
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
/** Smooth noise, about -1 to 1. */
function noise(k: number, p: P) {
  const i = floor(p[0]),
    j = floor(p[1]),
    l = floor(p[2])
  const x = p[0] - i,
    y = p[1] - j,
    z = p[2] - l
  const u = ease(x),
    v = ease(y),
    w = ease(z)
  const edge = (a: number, b: number) => {
    const r = row(k, i + a, j + b)
    return mix(slope(site(r, l), x - a, y - b, z), slope(site(r, l + 1), x - a, y - b, z - 1), w)
  }
  return mix(mix(edge(0, 0), edge(1, 0), u), mix(edge(0, 1), edge(1, 1), u), v)
}
/** Three times a turn, in whole numbers. */
const turn = (p: P): P => [2 * p[0] - p[1] + 2 * p[2], 2 * p[0] + 2 * p[1] - p[2], -p[0] + 2 * p[1] + 2 * p[2]]
/** How much of a detail of this size is left at this pixel. */
const seen = (size: number, fine: number) => rise(size / fine, 1.2, 4)

/** Cells per metre, whether turned (three times finer), and height in metres
 * of a break one metre rough: a wave of length w is about w^0.7 high. From 14
 * to 3 cm it is held back, because facets carry the form there. */
const ladder: readonly (readonly [number, boolean, number])[] = [
  [1, false, 1], [1, true, 0.4635], [7, false, 0.17], [5, true, 0.075], [33, false, 0.05],
  [24, true, 0.0501], [160, false, 0.02865], [117, true, 0.01653], [770, false, 0.00954], [560, true, 0.00552],
]

/** The nearest of eight jittered middles: a grain, its middle and its rim. */
function grain(k: number, q: P) {
  const a = floor(q[0] - 0.5),
    b = floor(q[1] - 0.5),
    c = floor(q[2] - 0.5)
  let one = 9,
    two = 9,
    id = 0,
    off: P = [0, 0, 0]
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const r = row(k, a + i, b + j)
      for (let l = 0; l < 2; l++) {
        const h = site(r, c + l)
        // Three tenths of a number each: enough to place a grain.
        const o: P = [
          q[0] - a - i - 0.1 - (h & 1023) * 0.00078125,
          q[1] - b - j - 0.1 - ((h >>> 10) & 1023) * 0.00078125,
          q[2] - c - l - 0.1 - ((h >>> 20) & 1023) * 0.00078125,
        ]
        // Some grow four times as fast as others.
        const d = dot(o, o) * (0.45 + 0.35 * (h >>> 30))
        if (d < one) {
          two = one
          one = d
          id = h
          off = o
        } else if (d < two) two = d
      }
    }
  return { id, off, rim: sqrt(two) - sqrt(one) }
}
type Ball = { id: number; deep: number; r: number }
/** Balls, one to a cell or none: gas bubbles, flakes that broke off, pits.
 * Returns the ball the point lies deepest in, as a share of its radius. */
function ball(k: number, q: P, share: number, low: number): Ball {
  const a = floor(q[0] - 0.5),
    b = floor(q[1] - 0.5),
    c = floor(q[2] - 0.5)
  let best: Ball = { id: 0, deep: 0, r: 1 }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const w = row(k, a + i, b + j)
      for (let l = 0; l < 2; l++) {
        const h = site(w, c + l)
        if (draw(h, 0) >= share) continue
        const u = draw(h, 1)
        const r = mix(low, 0.5, u * u)
        const o: P = [
          q[0] - a - i - (h & 1023) * 0.0009765625,
          q[1] - b - j - ((h >>> 10) & 1023) * 0.0009765625,
          q[2] - c - l - ((h >>> 20) & 1023) * 0.0009765625,
        ]
        const deep = 1 - sqrt(dot(o, o)) / r
        if (deep > best.deep) best = { id: h, deep, r }
      }
    }
  return best
}
/** Layers of uneven thickness along one line: beds and veins. */
function layer(k: number, x: number) {
  const edge = (i: number) => i + 0.8 * (draw(k, i) - 0.5)
  let i = floor(x)
  if (x < edge(i)) i--
  else if (x >= edge(i + 1)) i++
  return { id: sub(k, i ^ 0x5bd1e995), rim: min(x - edge(i), edge(i + 1) - x) }
}

// ---- What the rock is, and what works on it ----

/** Linear colour. `iron`: how much of it turns to rust. `hard`: 0 weathers
 * out, 1 stands proud. `shine`: of a clean face. */
export type Mineral = { share: number; tone: Tone; iron: number; hard: number; shine: number }
export type Make = {
  /** Four, from light to dark. Shares add up to 1. */
  minerals: readonly [Mineral, Mineral, Mineral, Mineral]
  grain_m: number
  /** Length of a grain along the bed over its thickness. */
  flat: number
  /** Thickness of a layer, how much layers differ, how much they are folded. */
  layer_m: number
  layers: number
  folded: number
  /** Gas bubbles: share and size. */
  gas: number
  gas_m: number
  dissolves: number
  veins: number
  /** 0 breaks smooth as glass, 1 rough. */
  breaks: number
}
/** The surroundings, as measured. */
export type Air = {
  pressure_pa: number
  /** 0 none, 1 as much free oxygen or other oxidant as on Earth. */
  oxygen: number
  /** Liquid that reaches bare rock, metres a year. */
  liquid_m_y: number
  /** Fine dust that settles, 0 to 1, and its colour. */
  dust: number
  dust_tone: Tone
  life: number
  /** Time the oldest faces have been bare, thousands of years. */
  bare_ky: number
  /** Pieces that frost and heat break off, 0 to 1. */
  flakes: number
}
/** What those surroundings do to this rock. All shares, 0 to 1. */
export type Weather = ReturnType<typeof weather>
const part = (t: number, half: number) => t / (t + half)
export function weather(a: Air, m: Make) {
  const wet = part(a.liquid_m_y, 0.5),
    gas = a.pressure_pa > 10 ? 1 : 0
  const rind = gas * part(a.bare_ky * (0.02 + wet), 1.5)
  // A dark coat grows from dust that a little liquid glues on, and slowly.
  // Much liquid washes it off.
  const glue = 4 * wet * (1 - wet) * (1 - wet)
  const space = (1 - gas) * part(a.bare_ky, 800)
  return {
    rind,
    worn: max(rind, space),
    rust: a.oxygen * part(a.bare_ky * (0.05 + wet), 2),
    coat: clamp(1.6 * glue) * part(a.dust, 0.15) * part(a.bare_ky, 4),
    coat_tone: blend(times(a.dust_tone, 0.22), [0.05, 0.026, 0.017], a.oxygen),
    seep: gas * part(a.liquid_m_y, 0.12),
    lime: m.dissolves * wet,
    film: a.life * wet,
    space,
    air: a,
  }
}
/** The place on the surface, from whoever drew the shape. */
export type Place = {
  p: P
  /** Height within the pile of beds. */
  bed: number
  /** The large form's normal. */
  n: P
  /** Share of the sky it sees. */
  open: number
  /** Metres below the ledge or rim that liquid runs from. Must be smooth. */
  drop: number
  /** 0 a flat face, 1 a sharp edge. */
  edge: number
  /** How long this piece of rock has been bare: 0 since today, 1 as long as the oldest face. */
  age: number
  wet: number
  dust_m: number
  /** Longest wave that the shape does not hold yet, and size of a pixel. */
  coarse: number
  fine: number
}

// ---- Form: the last two centimetres ----

/** Where a loose stone lies inside its rock: whole metres to add to a point in the stone's own frame,
 * which a shader keeps as integers in `o`. The second one is also its bed. The key stays that of the rock. */
export const piece = (key: number): P => [Math.floor(draw(key, 1) * 1024), Math.floor(draw(key, 2) * 1024), Math.floor(draw(key, 3) * 1024)]

/** How long the side of a loose stone that faces `n`, in the stone's own frame, has been bare: since it fell,
 * or much longer for the walls of old cracks. */
export function bare(key: number, n: P): number {
  const fell = draw(key, 4)
  let age = fell * fell
  for (let i = 0; i < 6; i++) {
    const u = draw(key, 5 + i)
    age = max(age, u * (2 - u) * rise(i < 3 ? n[i]! : -n[i - 3]!, 0.55, 0.8))
  }
  return age
}

const facets = [0.125, 0.04, 0.0125] as const
const bubbles = [1, 0.37, 0.14] as const
const families: readonly P[] = [
  [0.83, 0.42, 0.37],
  [-0.31, 0.55, 0.78],
]
export type Form = ReturnType<typeof form>
export function form(k: number, m: Make, w: Weather, at: Place) {
  const { p, fine } = at
  const up = at.n[1]
  // Beds bend. Everything that is layered follows the bent bed.
  const bend = noise(sub(k, 1), times(p, 2))
    const fold = noise(sub(k, 6), times(p, 0.7))
  const bed = at.bed + m.folded * (0.34 * fold + 0.1 * bend + 0.012 * noise(sub(k, 2), times(p, 7)) * seen(0.14, fine))

  // Flakes that broke off: a hollow with a sharp rim, and a younger face.
  // This one stays at any size: it shapes outlines, which would jump if it faded.
  const ragged = noise(sub(k, 3), times(p, 33))
  const f = add(p, [1, 0.6, -0.8], 0.012 * ragged)
  const share = w.air.flakes * mix(0.35, 1, at.edge)
  const big = ball(sub(k, 4), times(f, 3), share, 0.16),
    small = ball(sub(k, 5), times(f, 13), share, 0.12)
  const scar = (b: Ball, size: number) => {
    const cut = b.deep * b.r * size
    // Flakes are thin: the hollow's floor is flat.
    return min(cut * 0.5, 0.05 * size * b.r + 0.12 * cut)
  }
  const chip = max(scar(big, 0.333), scar(small, 0.077) * seen(0.05, fine))
  const age = (b: Ball) => {
    if (!(b.deep > 0)) return 1
    const u = draw(b.id, 2)
    return mix(1, 0.02 + 0.98 * u * (2 - u), rise(b.deep, 0, 0.05))
  }
  const old = at.age * min(age(big), mix(1, age(small), seen(0.05, fine)))
  let h = -chip

  // The break itself. Wear takes the finest waves first.
  let wave = 0,
    deep = 0
  ladder.forEach(([per_m, turned, high], n) => {
    const size = 1 / (turned ? per_m * 3 : per_m)
    if (size > at.coarse || size < fine * 1.2) return
    const v = noise(sub(k, 10 + n), times(turned ? turn(p) : p, per_m)) * high * seen(size, fine)
    // Hollows are narrower than swells once a face has weathered.
    wave += v * (v < 0 ? 1.35 : 0.8)
    if (size < 0.2) deep += v / high
  })
  // Rock parts along small planes. Each piece keeps its own tilt.
  let facet = 0
  facets.forEach((size, n) => {
    if (size > at.coarse * 2.5 || size < fine * 1.2) return
    const g = grain(sub(k, 25 + n), add(times([p[0], bed * mix(1, 1.6, m.layers), p[2]], 1 / size), [0.9, 0.7, -0.8], 0.35 * ragged))
    const tilt: P = [draw(g.id, 2) - 0.5, draw(g.id, 3) - 0.5, draw(g.id, 4) - 0.5]
    facet += size * seen(size, fine) * (0.42 * dot(tilt, g.off) + 0.1 * (draw(g.id, 5) - 0.5)) * rise(g.rim, 0, 0.06 + 0.3 * w.worn * old)
  })
  facet = facet * m.breaks * mix(1, 0.6, w.worn * old)
  h += facet + 0.055 * m.breaks * wave

  // Layers: soft ones wear back, and minerals sort between them.
  let band = 0,
    step = 0
  if (m.layers > 0) {
    const thin = layer(sub(k, 21), bed / m.layer_m + 0.12 * ragged),
      fat = layer(sub(k, 22), bed / (m.layer_m * 6.3) + 0.05 * bend)
    const s = seen(m.layer_m, fine)
    const a = draw(thin.id, 1) - 0.5,
      b = draw(fat.id, 1) - 0.5
    const bed_m = m.layer_m * 41
    const wide = layer(sub(k, 23), bed / bed_m + 0.02 * bend)
    const c = (draw(wide.id, 1) - 0.5) * seen(bed_m, fine)
    // Now and then a thick layer is nearly all light minerals.
    const pale = draw(fat.id, 2) < 0.13 ? 1.1 : 0
    const broad = mix(1, seen(m.layer_m * 6.3, fine), 0.8)
    band = m.layers * (1.1 * c + 0.8 * a * s * (1 - 0.7 * pale) + (1.2 * b + pale) * broad)
    // Between two layers lies a seam that opens first.
    const gap = min(0.22 * m.layer_m, 0.004) * (0.6 + 1.6 * abs(ragged))
    const seam = (1 - rise(thin.rim * m.layer_m, 0, 1.6 * gap + fine)) * rise(ragged + 1.4 * draw(thin.id, 4), 0.35, 0.75)
    step = m.layers * (0.45 * min(m.layer_m, 0.02) * (a * s * rise(thin.rim, 0, 0.2) + 1.4 * b * rise(fat.rim, 0, 0.05)) - 0.8 * gap * seam * s)
    h += step * mix(0.35, 1, old * w.rind)
  }

  // Grains. They gather in clusters, which stay visible when one grain is not.
  const near = whole(1 / m.grain_m),
    along = max(whole(near / m.flat), 1)
  band += 0.9 * noise(sub(k, 32), times(p, whole(0.23 * near))) * seen(4.3 * m.grain_m, fine) + 0.45 * noise(sub(k, 33), times(p, whole(0.071 * near))) * seen(14 * m.grain_m, fine)
  const sharp = rise(m.grain_m / fine, 1.6, 6)
  const jag = sharp > 0 ? 0.3 * noise(sub(k, 34), times(p, 3 * near)) : 0
  const g = grain(sub(k, 31), add([p[0] * along, bed * near, p[2] * along], [1, -0.8, 0.7], jag))
  let lumps = 0
  if (sharp > 0) {
    const worn = w.worn * old
    const what = m.minerals[pick(m, band, draw(g.id, 1))]
    // Fresh crystals split along flat faces, each at its own angle. Old ones
    // stand out by how hard they are.
    const face: P = [draw(g.id, 2) - 0.5, draw(g.id, 3) - 0.5, draw(g.id, 4) - 0.5]
    lumps = min(m.grain_m, 0.012) * sharp * (mix(0.75, 0.25, worn) * dot(face, g.off) + mix(0.1, 0.42, worn) * (what.hard - 0.6) - 0.1 * worn * (1 - rise(g.rim, 0, 0.14)))
    h += lumps * max(m.breaks, 0.4)
  }

  // Gas bubbles, holes that liquid ate, and pits shot by dust from space.
  let pit = 0
  if (m.gas > 0)
    bubbles.forEach((size, n) => {
      const s = m.gas_m * size
      if (s < fine) return
      const per_m = whole(1 / s)
      const b = ball(sub(k, 41 + n), add([p[0] * per_m, bed * 1.35 * per_m, p[2] * per_m], [1, 0.7, -0.9], 0.11 * noise(sub(k, 48), times(p, 2 * per_m))), clamp(m.gas * (1.1 + 1.6 * bend + 0.5 * n)), 0.27)
      const bottom = clamp(b.deep * 1.7)
      h -= 0.62 * s * b.r * sqrt(bottom * (2 - bottom)) * seen(s * 0.5, fine)
      pit = max(pit, rise(b.deep, 0, 0.35) * seen(s * 0.5, fine))
    })
  if (w.lime > 0) {
    const b = ball(sub(k, 44), times(add(p, [1, 1, 1], 0.006 * ragged), 31), 0.75 * w.lime * clamp(0.6 + 1.6 * bend), 0.15)
    const s = seen(0.03, fine)
    h -= 0.012 * b.r * rise(b.deep, 0, 0.8) * old * s
    pit = max(pit, 0.7 * rise(b.deep, 0.1, 0.6) * old * s)
    // Runnels where rain runs down a bare face.
    const run = noise(sub(k, 45), [p[0] * 24, p[1] * 1.6, p[2] * 24])
    h -= 0.012 * w.lime * old * rise(abs(run), 0.28, 0) * rise(up, -0.1, 0.5) * seen(0.03, fine)
  }
  if (w.space > 0)
    [41, 190].forEach((per_m, n) => {
      if (0.5 / per_m < fine) return
      const b = ball(sub(k, 46 + n), times(p, per_m), 0.5 * w.space, 0.06)
      const s = seen(0.4 / per_m, fine)
      h -= ((0.3 * b.r) / per_m) * rise(b.deep, 0, 0.7) * s
      pit = max(pit, 0.5 * rise(b.deep, 0.1, 0.5) * s)
    })

  // Veins fill old cracks: straight, in families, of any width.
  let vein = 0
  if (m.veins > 0) {
    families.forEach((d, n) => {
      const v = layer(sub(k, 51 + n), (dot(p, d) + 0.012 * bend + 0.0025 * ragged) * 3)
      if (draw(v.id, 2) >= m.veins) return
      const u = draw(v.id, 1),
        wide = 0.0006 + 0.011 * u * u * u
      vein = max(vein, (1 - rise(v.rim * 0.33, 0.6 * wide, wide + fine)) * clamp((2 * wide) / fine))
    })
    vein *= seen(0.06, fine)
    h += 0.0022 * vein * old * w.rind
  }
  // Hairline cracks, few and never closed into cells.
  const line = abs(noise(sub(k, 53), add(times(p, 2), [1, 0.4, 0.8], 0.09 * ragged)))
  const torn = rise(bend, -0.05, 0.3) * seen(0.004, fine)
  h -= 0.005 * torn * (1 - rise(line, 0, 0.012))
  pit = max(pit, torn * (1 - rise(line, 0.002, 0.014)))
  // How far this point lies below its surroundings, 0 to 1.
  pit = max(pit, rise(-deep, 0.1, 1.1) * 0.8)

  const crust = lichen(k, w, at, old, bend, ragged)
  h += crust.thick

  // Dust lies in hollows first. It needs a floor that is not too steep.
  const level = at.dust_m * rise(up, 0.45, 0.9) + 0.0006 * w.air.dust * rise(up, 0, 0.7)
  const low = facet + 0.055 * m.breaks * wave + lumps + step - 0.35 * chip - 0.3 * crust.thick
  const fill = level * 2.4 - 0.012
  const dusty = rise(fill - low, -0.0012, 0.0012) * rise(level, 0, 0.0004)
  if (fill > low) h += min(fill - low, level * 2) * 0.85 * dusty
  // So does liquid, once the rock has drunk enough.
  const brim = -0.01 + 0.0075 * at.wet * rise(up, 0.75, 0.99)
  const pool = rise(at.wet, 0.5, 0.8) * rise(brim - low, 0, 0.0008)
  if (pool > 0) h = mix(h, h + max(brim - low, 0), pool)
  return { h, band, pick: g.id, seen: sharp, old, pit, vein, lichen: crust, dusty, pool }
}
/** Which mineral a number between 0 and 1 falls on. A band above 0 holds more
 * of the light ones, below 0 more of the dark ones. */
function bound(m: Make, band: number, n: number) {
  // Shares bend without any of them passing 0 or 1.
  let c = 0
  for (let i = 0; i <= n; i++) c += m.minerals[i].share
  const b = -max(min(band, 0.95), -0.95),
    a = 1 + b
  return clamp((2 * min(c, 1)) / (a + sqrt(max(a * a - 4 * b * min(c, 1), 0))))
}
function pick(m: Make, band: number, u: number) {
  for (let n = 0; n < 3; n++) if (u < bound(m, band, n)) return n
  return 3
}

const colonies = [
  [4, 0.32], [11, 0.2],
  [33, 0.14],
  [90, 0.12],
] as const
/** Colonies spread from one spore each, as slowly as millimetres in a year.
 * They meet but never mix, and die from the middle. */
function lichen(k: number, w: Weather, at: Place, old: number, bend: number, ragged: number) {
  const best = { id: 0, inside: -1, r: 1, thick: 0, patch: 0, plate: 0, rim: 0, plates: 0 }
  if (w.air.life <= 0) return best
  const { p, fine } = at
  const likes = w.air.life * w.seep * rise(at.open, 0.12, 0.55) * clamp(0.35 + 2.8 * bend + 1.6 * noise(sub(k, 67), times(p, 7)) + 0.4 * at.n[1]) * rise(noise(sub(k, 65), times(p, 1.1)), -0.28, 0.1)
  if (likes <= 0.02) return best
  const lobes = noise(sub(k, 61), times(turn(p), 24)) * seen(0.0139, fine) + 0.55 * noise(sub(k, 62), times(p, 231)) * seen(0.0043, fine) + 0.8 * noise(sub(k, 64), times(p, 27))
  colonies.forEach(([per_m, least], n) => {
    if (0.6 / per_m < fine) return
    const b = ball(sub(k, 68 + n), add(times(p, per_m), [0.7, 0.5, -0.6], 0.16 * ragged), clamp(likes * [0.75, 0.8, 0.9, 1][n]), least)
    if (b.deep <= 0) return
    const r = b.r / per_m
    // A colony is no older than the face it sits on.
    if (draw(b.id, 3) > old) return
    const inside = b.deep * r + min(0.009, 0.3 * r) * lobes
    if (inside > 0 && b.deep * r > best.inside) {
      best.id = b.id
      best.inside = inside
      best.r = r
    }
  })
  if (best.inside <= 0) return best
  // Old ones lose their middle.
  const gone = best.r > 0.03 ? rise(best.inside / best.r + 0.35 * lobes + 0.5 * ragged, 0.62, 0.72) : 0
  // Crusts crack into plates, leafy ones lift their lobes.
  const leafy = draw(best.id, 4) > 0.55 && best.r > 0.012
  const g = grain(sub(k, 66), add(times(p, leafy ? 150 : 520), [0.8, -0.6, 0.9], leafy ? 0.5 * lobes : 0))
  const s = seen(leafy ? 0.0067 : 0.0019, fine)
  const plates = leafy ? mix(0.6, 0.12 + 0.88 * rise(g.rim, 0, 0.45), s) : 1 - 0.4 * s * (1 - rise(g.rim, 0.04, 0.3))
  if (leafy) best.inside += 0.0045 * s * (g.rim - 0.3)
  best.plate = g.id
  best.rim = g.rim
  best.plates = s
  const edge = rise(best.inside, 0, max(0.0011, fine))
  best.thick = (leafy ? 0.0045 : 0.0011) * edge * plates * (1 - gone)
  best.patch = edge * (1 - gone)
  return best
}

// ---- Colour ----

export type Paint = {
  tone: Tone
  /** 0 mirror, 1 chalk. */
  rough: number
}
export function paint(k: number, m: Make, w: Weather, at: Place, f: Form): Paint {
  const { p, fine } = at
  const up = at.n[1]
  // Minerals: one by one if they are seen, their mean if not.
  let mean: P = [0, 0, 0],
    iron = 0,
    last = 0
  for (let n = 0; n < 4; n++) {
    const next = n === 3 ? 1 : bound(m, f.band, n)
    mean = add(mean, m.minerals[n].tone, next - last)
    iron += m.minerals[n].iron * (next - last)
    last = next
  }
  const one = m.minerals[pick(m, f.band, draw(f.pick, 1))]
  const own = 0.78 + 0.44 * draw(f.pick, 5)
  let tone = blend(mean, times(one.tone, own), f.seen)
  const mean_iron = iron
  iron = mix(iron, one.iron, f.seen)
  let rough = mix(0.9, mix(0.85, 0.22, one.shine * draw(f.pick, 6)), f.seen * (1 - f.old * w.rind))
  // Grains never average out fully: clusters of them stay visible.
  const clump = noise(sub(k, 58), times(turn(p), 6)) * seen(0.055, fine) + 0.6 * noise(sub(k, 72), times(p, 47)) * seen(0.021, fine)
  tone = times(tone, 1 + 0.3 * clump)
  tone = blend(tone, [0.62, 0.6, 0.55], 0.85 * f.vein)

  // Old faces: light minerals turn chalky, iron turns to rust and spreads.
  const old = f.old
  const grey = (tone[0] + tone[1] + tone[2]) / 3
  const broad =
    1.1 * noise(sub(k, 79), [p[0] * 0.13, p[1] * 0.07, p[2] * 0.13]) +
    0.6 * noise(sub(k, 80), [p[0] * 0.45, p[1] * 0.22, p[2] * 0.45]) * seen(2.2, fine) +
    0.4 * noise(sub(k, 73), [p[0] * 1.7, p[1] * 0.8, p[2] * 1.7]) * seen(0.6, fine) +
    0.3 * noise(sub(k, 74), [p[0] * 6, p[1] * 2.5, p[2] * 6]) * seen(0.17, fine)
  // The chalky skin is thick in patches and gone between them.
  const crust = w.rind * old * rise(noise(sub(k, 7), times(p, 3)) + 0.5 * noise(sub(k, 8), times(p, 11)) * seen(0.09, fine) + 0.3 * clump, -0.3, 0.3)
  const chalk = grey * 0.86 + 0.09 * crust
  tone = blend(tone, [chalk * 0.99, chalk * 0.985, chalk * 0.96], 0.25 * w.rind * old + 0.5 * crust)
  const stain = w.rust * old * clamp(iron * mix(0.55, 0.25, f.seen) + mean_iron * (0.25 + 2.6 * broad) + 0.5 * f.pit * mean_iron)
  const rust = blend([0.3, 0.115, 0.032], [0.42, 0.23, 0.085], clamp(0.5 + 1.4 * clump))
  const lit = 0.22 + 1.5 * grey
  tone = blend(tone, times(rust, lit), 0.8 * clamp(stain))
  tone = times(tone, 1 - w.space * old * 0.42 * clamp(1 + broad))

  // What liquid leaves on its way down from a ledge.
  const steep = rise(abs(up), 0.88, 0.45)
  const sway = 0.05 * noise(sub(k, 75), times(p, 2))
  const x = p[0] + sway,
    z = p[2] + sway
  const lane =
    0.75 * noise(sub(k, 55), [p[0] * 0.31, p[1] * 0.011, p[2] * 0.31]) +
    0.8 * noise(sub(k, 56), [x * 1.1, p[1] * 0.035, z * 1.1]) * seen(0.9, fine) +
    0.8 * noise(sub(k, 76), [x * 4, p[1] * 0.11, z * 4]) * seen(0.25, fine) +
    0.6 * noise(sub(k, 77), [x * 13, p[1] * 0.35, z * 13]) * seen(0.077, fine) +
    0.35 * noise(sub(k, 78), [p[0] * 47, p[1] * 1.3, p[2] * 47]) * seen(0.021, fine)
  // Each lane reaches its own way down and thins out there.
  // Liquid leaves a ledge at a few places only, and fades over a way that
  // depends on how much comes.
  const spring = rise(noise(sub(k, 59), [p[0] * 0.12, p[1] * 0.012, p[2] * 0.12]) + 0.6 * noise(sub(k, 60), [p[0] * 0.37, p[1] * 0.02, p[2] * 0.37]), 0.02, 0.5)
  const left = 1 / (1 + at.drop / (3 + 22 * spring))
  const run = w.seep * steep * rise(lane + 1.1 * spring * left - 0.17, 0, 0.5) * left * old
  // It is thick or not there: thin films wear off as fast as they grow.
  const gate = noise(sub(k, 57), [p[0] * 0.047, p[1] * 0.06, p[2] * 0.047])
  const film = w.coat * (0.62 + 2.3 * gate + 0.45 * broad + (0.35 + 1.3 * spring) * lane * steep + 0.6 * spring * left * steep + 0.25 * clump - 0.7 * at.edge) * rise(at.open, 0.05, 0.4) + 0.5 * w.coat * run
  const coat = old * rise(film, 0, 1.05)
  tone = blend(tone, times(w.coat_tone, 0.8 + 0.5 * clamp(0.5 + clump)), 0.93 * coat)
  rough = mix(rough, 0.5, coat * 0.8)
  // Where life is wet, the lanes hold a dark film. Rock that dissolves leaves
  // a white crust beside them.
  tone = blend(tone, [0.035, 0.036, 0.031], 0.9 * run * w.film)
  tone = blend(tone, [0.52, 0.5, 0.45], 0.6 * w.seep * w.lime * steep * rise(lane, -0.1, -0.42) * old)

  // Dirt gathers in hollows, and rubbed crests are pale.
  const dirt = blend(times(w.air.dust_tone, 0.3), [0.05, 0.042, 0.03], w.film)
  tone = blend(tone, dirt, 0.55 * f.pit * (0.25 + 0.75 * old) * clamp(w.rind + w.air.dust))

  // Lichen. Its colours are sunscreens: grey, yellow, orange, black.
  const l = f.lichen
  if (l.patch > 0) {
    const u = draw(l.id, 5),
      lime = clamp(w.lime * 1.4),
      sun = at.open
    const a = 0.04 + 0.12 * lime,
      b = 0.05 + 0.12 * lime + 0.2 * (1 - lime) * sun,
      c = 0.42 + 0.06 * sun
    const pigment: P = u < a ? [0.33, 0.155, 0.045] : u < b ? [0.225, 0.235, 0.13] : u < c ? [0.055, 0.053, 0.047] : u < 0.8 ? [0.17, 0.185, 0.15] : [0.33, 0.345, 0.31]
    let skin = times(pigment, (0.75 + 0.5 * draw(l.id, 6)) * (1 + 0.3 * clump))
    // The growing rim is pale, or black where the crust has not closed.
    const rim = 1 - rise(l.inside, 0.0008, 0.0035)
    skin = draw(l.id, 7) < 0.3 ? blend(skin, [0.05, 0.05, 0.045], 0.7 * rim) : blend(skin, times(add(skin, [0.35, 0.36, 0.3], 1), 0.75), 0.55 * rim)
    // Fruit bodies in the older part.
    const s = l.plates
    const fruit = s * rise(l.inside, 0.004, 0.012) * (draw(l.plate, 9) < 0.16 ? rise(l.rim, 0.05, 0.3) : 0)
    skin = blend(skin, times(pigment, 0.35), 0.8 * fruit)
    skin = times(skin, 1 - 0.35 * s * (1 - rise(l.rim, 0.02, 0.25)))
    tone = blend(tone, skin, 0.95 * l.patch)
    rough = mix(rough, 0.95, l.patch)
  }
  const dust = times(w.air.dust_tone, 0.9 + 0.3 * clump)
  tone = blend(tone, dust, 0.94 * f.dusty)
  // A breath of dust on everything that faces up.
  tone = blend(tone, dust, 0.35 * w.air.dust * rise(up, 0.1, 0.9) * (0.6 + 0.4 * f.pit))
  rough = mix(rough, 1, f.dusty)
  // Liquid in the pores lets light in deeper: darker, richer, shinier.
  const soak = at.wet * mix(0.35, 1, clamp(w.rind + f.dusty + l.patch))
  const drink = (t: number) => max(t * mix(1, 0.36 + 0.42 * t, soak), 0.004)
  rough = mix(rough, 0.3, 0.85 * rise(at.wet, 0.2, 0.9))
  rough = mix(rough, 0.03, f.pool)
  return { tone: [drink(tone[0]), drink(tone[1]), drink(tone[2])], rough }
}

// ---- From the rocks and worlds that the rest of the generator uses ----

/** Surroundings of a world. Nothing here asks which world it is. */
export function surroundings(w: World, r = regime(w)): Air {
  // Rock that wears fast shows young faces: the time to lose 2 cm of it.
  const loses = r.weathers + (r.runoff * w.uplift_m_my) / 4 + 0.05
  return {
    pressure_pa: w.air.pressure_pa,
    // Free oxygen comes from life. Without it, starlight splits a little.
    oxygen: w.air.pressure_pa < 10 ? 0 : w.life ? 1 : 0.5 * rise(w.climate.mean_k, 120, 200),
    liquid_m_y: r.states.reduce((sum, v) => sum + v.falls_m_y * v.runs, 0),
    dust: clamp(r.haze),
    dust_tone: w.sand_tone ? blend(w.sand_tone, w.crust[0].rock.skin, 0.3) : blend(w.crust[0].rock.tone, w.crust[0].rock.skin, 0.65),
    life: w.life ? w.life.vigour : 0,
    bare_ky: min(20 / loses, w.age_my * 1000),
    flakes: clamp(0.15 + 0.4 * r.creeps * 100 + w.climate.swing_k / 400),
  }
}
const mineral = (share: number, tone: Tone, iron: number, hard: number, shine: number): Mineral => ({ share, tone, iron, hard, shine })
const grey = mineral(0.25, [0.3, 0.3, 0.3], 0, 0.6, 0)
export const plain: Make = { minerals: [grey, grey, grey, grey], grain_m: 0.001, flat: 1, layer_m: 0.05, layers: 0, folded: 0, gas: 0, gas_m: 0.01, dissolves: 0, veins: 0.1, breaks: 1 }
const quartz = mineral(0.3, [0.22, 0.21, 0.2], 0, 1, 0.7)
/** Rocks whose minerals are known. Data only: a new rock needs no code. */
export const known: Readonly<Record<string, Make>> = {
  granite: { ...plain, minerals: [mineral(0.42, [0.44, 0.42, 0.385], 0.03, 0.62, 0.8), mineral(0.14, [0.42, 0.27, 0.2], 0.08, 0.58, 0.8), quartz, mineral(0.14, [0.035, 0.034, 0.033], 0.8, 0.15, 0.9)], grain_m: 0.005, veins: 0.12 },
  gneiss: { ...plain, minerals: [mineral(0.4, [0.55, 0.52, 0.48], 0.03, 0.65, 0.7), quartz, mineral(0.12, [0.2, 0.2, 0.2], 0.4, 0.45, 0.5), mineral(0.18, [0.04, 0.042, 0.045], 0.8, 0.15, 0.9)], grain_m: 0.0022, flat: 3.5, layer_m: 0.009, layers: 2.2, folded: 0.6, veins: 0.18 },
  limestone: { ...plain, minerals: [mineral(0.7, [0.41, 0.385, 0.33], 0.02, 0.6, 0.1), mineral(0.2, [0.33, 0.305, 0.26], 0.05, 0.75, 0.2), mineral(0.07, [0.22, 0.2, 0.17], 0.2, 0.3, 0), mineral(0.03, [0.6, 0.58, 0.54], 0, 0.9, 0.8)], grain_m: 0.0014, layer_m: 0.06, layers: 0.35, folded: 0.05, dissolves: 0.75, veins: 0.3, breaks: 0.8 },
  sandstone: { ...plain, minerals: [mineral(0.55, [0.58, 0.42, 0.28], 0.08, 0.85, 0.2), mineral(0.25, [0.52, 0.32, 0.2], 0.15, 0.6, 0.2), mineral(0.15, [0.44, 0.23, 0.13], 0.5, 0.35, 0), mineral(0.05, [0.12, 0.08, 0.06], 0.9, 0.5, 0.2)], grain_m: 0.0006, layer_m: 0.014, layers: 0.6, folded: 0.12, veins: 0.03 },
  shale: { ...plain, minerals: [mineral(0.4, [0.2, 0.2, 0.2], 0.1, 0.5, 0.2), mineral(0.3, [0.15, 0.15, 0.16], 0.15, 0.4, 0.3), mineral(0.2, [0.1, 0.1, 0.11], 0.3, 0.3, 0.3), mineral(0.1, [0.05, 0.05, 0.055], 0.7, 0.3, 0.2)], grain_m: 0.0003, flat: 5, layer_m: 0.005, layers: 1, folded: 0.05, breaks: 0.45 },
  basalt: { ...plain, minerals: [mineral(0.12, [0.2, 0.2, 0.19], 0.05, 0.6, 0.6), mineral(0.45, [0.075, 0.075, 0.078], 0.35, 0.55, 0.3), mineral(0.38, [0.05, 0.05, 0.053], 0.45, 0.5, 0.3), mineral(0.05, [0.09, 0.1, 0.035], 0.7, 0.2, 0.7)], grain_m: 0.0009, gas: 0.85, gas_m: 0.032, veins: 0.05 },
  anorthosite: { ...plain, minerals: [mineral(0.7, [0.4, 0.39, 0.37], 0, 0.6, 0.5), mineral(0.15, [0.28, 0.27, 0.25], 0.1, 0.6, 0.3), mineral(0.1, [0.15, 0.145, 0.13], 0.4, 0.5, 0.3), mineral(0.05, [0.06, 0.06, 0.055], 0.6, 0.5, 0.4)], grain_m: 0.003, veins: 0.04 },
  'water ice': { ...plain, minerals: [mineral(0.5, [0.5, 0.45, 0.37], 0, 0.6, 0.9), mineral(0.28, [0.4, 0.33, 0.24], 0, 0.65, 0.8), mineral(0.17, [0.26, 0.18, 0.1], 0, 0.3, 0.2), mineral(0.05, [0.1, 0.06, 0.03], 0, 0.2, 0)], grain_m: 0.006, layer_m: 0.05, layers: 0.4, folded: 0.2, dissolves: 0.3, veins: 0.15, breaks: 0.7 },
  chondrite: { ...plain, minerals: [mineral(0.2, [0.17, 0.16, 0.15], 0.1, 0.8, 0.3), mineral(0.2, [0.1, 0.095, 0.09], 0.2, 0.7, 0.2), mineral(0.57, [0.045, 0.043, 0.042], 0.3, 0.3, 0), mineral(0.03, [0.4, 0.38, 0.35], 1, 0.9, 1)], grain_m: 0.0015, veins: 0.02 },
}
/** Minerals of a rock. If only its mean colour and kind are known, they spread
 * about that mean, with the iron that its weathered skin shows. */
export function make(rock: Rock): Make {
  if (known[rock.name]) return known[rock.name]
  const { tone, skin, grain: kind, bedded } = rock
  const iron = clamp((skin[0] / max(skin[2], 1e-3) / (tone[0] / max(tone[2], 1e-3)) - 1) * 0.6)
  const crystal = kind === 'crystal' || kind === 'ice'
  // Spread keeps the mean: the shares times the factors add up to 1.
  const spread = crystal ? 1 : 0.4
  const shares = [0.4, 0.3, 0.18, 0.12] as const,
    lean = [0.34, 0.04, -0.27, -0.8283] as const,
    hard = [0.62, 0.95, 0.5, 0.2] as const
  const one = (n: 0 | 1 | 2 | 3): Mineral => ({
    share: shares[n],
    tone: times(tone, 1 + lean[n] * spread),
    iron: clamp(iron * (n < 2 ? 0.3 : 2.2)),
    hard: hard[n],
    shine: crystal ? 0.7 : kind === 'metal' ? 1 : 0.2,
  })
  return {
    minerals: [one(0), one(1), one(2), one(3)],
    grain_m: { crystal: 0.004, ice: 0.006, metal: 0.003, sand: 0.0007, mud: 0.0004, glass: 0.0009 }[kind],
    flat: kind === 'mud' ? 1 + 3 * bedded : 1,
    layer_m: mix(0.05, 0.006, bedded * (kind === 'mud' && rock.cracks_m < 1 ? 1 : 0.5)),
    layers: bedded,
    folded: 0.1,
    gas: kind === 'glass' ? 0.6 : 0,
    gas_m: 0.02,
    dissolves: rock.dissolves,
    veins: 0.1,
    breaks: kind === 'glass' ? 0.8 : kind === 'mud' ? 0.6 : 1,
  }
}
