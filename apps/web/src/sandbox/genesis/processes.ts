import {
  at,
  bell,
  child,
  cos,
  draw,
  exp,
  exp2,
  fractal,
  log2,
  mix,
  noise,
  pow,
  rise,
  root,
  sin,
  smooth,
  TAU,
  type Key,
} from './exact.ts'
import { regime, type Regime, type World } from './world.ts'

// One piece of ground, shaped by whatever processes its world allows. Each
// process states how strongly it acts from the physics alone. Rate zero means
// it never runs. A new kind of world needs new numbers, and at most a new
// entry in the list at the end.

export type Ground = {
  world: World
  regime: Regime
  key: Key
  n: number
  cell: number
  /** Where the first cell lies in the region, and how wide the region is. */
  x0: number
  z0: number
  whole: number
  /** Millions of years that this piece of ground remembers. */
  age: number
  /** Cell of the ground this was refined from, or 0 for a whole region. */
  coarse: number
  /** Solid rock, loose ground on top, ice on top of that, all in metres. */
  rock: Float64Array
  loose: Float64Array
  ice: Float64Array
  /** Surface of standing liquid, or -Infinity. */
  pool: Float64Array
  /** Area that drains through each cell, in square metres. */
  drain: Float64Array
  /** The next cell downhill, or -1 where the ground drains out. */
  to: Int32Array
  /** What enters over the edge from outside, or -1 where the ground drains out. */
  gate: Float64Array | null
  /** What falls here compared with the average of the region. */
  rain: Float64Array
  /** Share of the loose ground that wind sorted into sand. */
  sand: Float64Array
  /** Freshly broken ground: 1 new, falls with age. */
  fresh: Float64Array
  /** The bed each cell stands in, brought up to date once per step. */
  bed: { rock: Uint8Array; hard: Float64Array; joint: Float64Array }
  /** Shape of the faults that slip at present. */
  slips?: Float64Array
}
export type Process = {
  name: string
  /** Acts from below on whole regions, so refined ground already has it. */
  deep?: boolean
  /** 0: does not exist on this world. */
  rate: (w: World, r: Regime) => number
  act: (g: Ground, rate: number, share: number, step: number) => void
}

const top = (g: Ground, i: number) => g.rock[i] + g.loose[i]
const wrap = (g: Ground, i: number, j: number) =>
  Math.min(g.n - 1, Math.max(0, j)) * g.n + Math.min(g.n - 1, Math.max(0, i))

function survey(g: Ground) {
  const { n, cell } = g
  for (let p = 0; p < g.rock.length; p++) {
    const i = p % n,
      j = (p - i) / n
    const sx = g.rock[wrap(g, i + 1, j)] - g.rock[wrap(g, i - 1, j)],
      sz = g.rock[wrap(g, i, j + 1)] - g.rock[wrap(g, i, j - 1)]
    const b = bed(g, g.x0 + i * cell, g.z0 + j * cell, g.rock[p], 0.5 * Math.sqrt(sx * sx + sz * sz))
    g.bed.rock[p] = b.layer
    g.bed.hard[p] = b.hard
    g.bed.joint[p] = b.joint
  }
}
const under = (g: Ground, p: number) => ({
  rock: g.world.crust[g.bed.rock[p]].rock,
  hard: g.bed.hard[p],
  joint: g.bed.joint[p],
})

/** Depth below the uppermost bed. Beds dip and roll. */
function depthOf(g: Ground, x: number, z: number, height: number) {
  const w = g.world
  return (
    w.relief_m * 0.62 -
    height +
    w.dip * (x * 0.8 + z * 0.6 - g.whole * 0.7) +
    w.relief_m * 0.05 * noise(child(g.key, 11), x / 900, 0.5, z / 900)
  )
}
// Beds come in groups: thick ones made of thinner ones.
const beds = [
  [4.3, 0.75],
  [1, 0.6],
  [0.27, 0.45],
  [0.07, 0.35],
] as const
/** How hard the beds are at a depth, about -1 to 1. Beds thinner than `blur`
 * (how much height one cell spans) are averaged away, or a coarse grid would
 * turn them into random spikes. */
function banding(k: Key, rock: { bedded: number }, depth: number, x: number, z: number, blur: number) {
  if (!rock.bedded) return 0
  const thick = 12 + 30 * (1 - rock.bedded)
  let sum = 0
  for (let o = 0; o < beds.length; o++) {
    const t = beds[o][0] * thick
    const seen = rise(t / (blur + 1e-9), 0.8, 2.5)
    if (seen <= 0) break
    sum +=
      beds[o][1] *
      seen *
      noise(k, 3.1 + o * 6.6, depth / t, (o % 2 ? x : z) / ((900 * t) / thick + 400))
  }
  return rock.bedded * sum
}
/** Which bed lies at a height, with its cracks and hard and soft layers. */
export function bed(g: Ground, x: number, z: number, height: number, blur: number) {
  const w = g.world,
    k = child(g.key, 11)
  let depth = depthOf(g, x, z, height)
  let layer = 0
  while (layer < w.crust.length - 1 && depth > w.crust[layer].thick_m) depth -= w.crust[layer++].thick_m
  const rock = w.crust[layer].rock
  return {
    rock,
    layer,
    hard: exp(2.2 * banding(k, rock, depth, x, z, blur)),
    joint: cracking(k, rock.cracks_m, x, z, g.cell),
  }
}
/** Cracks: two families of planes that cross, close ones between wide ones.
 * Rock along them is weaker. Those finer than the grid are left out. */
function cracking(k: Key, spacing: number, x: number, z: number, cell: number) {
  const turnBy = 0.35 + 0.25 * noise(k, x / 5000, 7.7, z / 5000)
  const c = cos(turnBy),
    q = sin(turnBy)
  const u = c * x + q * z,
    v = c * z - q * x
  let joint = 0,
    span = spacing
  let o = 0
  for (; span < cell * 4; o++) span *= 4.6
  for (let e = 0; e < 3; e++, o++, span *= 4.6) {
    const seen = rise(span / cell, 4, 9) * (0.55 + 0.15 * e)
    if (seen <= 0) continue
    const bend = 0.55 * noise(k, u / span / 2.7, o * 3.3, v / span / 2.7)
    for (const [t, id] of [
      [u, 1.5],
      [v, 8.5],
    ] as const) {
      const s = t / span + bend + 0.5 * noise(k, t / span / 3, id + o * 9.1, 0.3)
      const f = Math.abs(s - Math.floor(s) - 0.5)
      joint = Math.max(joint, seen * (1 - rise(f, 0, 0.16)))
    }
  }
  return joint
}

/** Uplift with broad folds. Its form is the first cause of all relief. */
const uplift: Process = {
  name: 'uplift',
  deep: true,
  rate: (w) => w.uplift_m_my,
  act(g, rate, share) {
    const span = g.whole
    const k = child(g.key, 1)
    for (let j = 0; j < g.n; j++)
      for (let i = 0; i < g.n; i++) {
        const x = (i * g.cell) / span,
          z = (j * g.cell) / span
        const rises = 0.12 + 0.88 * smooth(0.4 + 1.9 * fractal(k, x * 1.3, 0.2, z * 1.3, 3))
        g.rock[j * g.n + i] += rate * g.age * share * rises
      }
  },
}

/** Crust slips along faults. Each one slips most in its middle and dies out
 * towards its ends, and the ground bends back over a distance that goes with
 * its length. Long faults slip more than short ones. */
const faults: Process = {
  name: 'faults',
  deep: true,
  rate: (w) => w.faults_m_my,
  act(g, rate, share, step) {
    const { n, cell, whole } = g
    const k = child(g.key, 4)
    const trend = TAU * draw(k, 0)
    const slip = rate * g.age * share
    if (step % 4 === 0 || !g.slips) {
      g.slips = new Float64Array(n * n)
      for (let o = 0; o < 3; o++) {
        const long = whole / (1.2 * exp2(o)),
          tile = long * 1.15
        if (long < cell * 10) break
        const reach = long * 0.75
        for (
          let b = Math.floor((g.z0 - reach) / tile);
          b <= Math.floor((g.z0 + n * cell + reach) / tile);
          b++
        )
          for (
            let a = Math.floor((g.x0 - reach) / tile);
            a <= Math.floor((g.x0 + n * cell + reach) / tile);
            a++
          ) {
            const q = at(child(k, o + 1), a, b)
            const cx = (a + draw(q, 0)) * tile,
              cz = (b + draw(q, 1)) * tile
            const way = trend + 0.22 * bell(q, 2) + (draw(q, 3) < 0.25 ? 1.2 : 0)
            const c = cos(way),
              s = sin(way)
            const side = draw(q, 4) < 0.5 ? -1 : 1,
              most = exp2(-o) * mix(0.3, 1, draw(q, 5))
            // Old faults come to rest and new ones take over.
            if (draw(at(q, 9, Math.floor(step / 4)), 0) < 0.35) continue
            for (
              let j = Math.max(0, Math.floor((cz - reach - g.z0) / cell));
              j <= Math.min(n - 1, Math.ceil((cz + reach - g.z0) / cell));
              j++
            )
              for (
                let i = Math.max(0, Math.floor((cx - reach - g.x0) / cell));
                i <= Math.min(n - 1, Math.ceil((cx + reach - g.x0) / cell));
                i++
              ) {
                const x = g.x0 + i * cell - cx,
                  z = g.z0 + j * cell - cz
                const u = (2 * (c * x + s * z)) / long
                if (u * u >= 1) continue
                const straight = (c * z - s * x) / long
                if (straight * straight > 0.5) continue
                const v = straight + 0.09 * fractal(q, u * 1.6, 0.5, 0.5, 5, 0.55)
                const ends = (1 - u * u) * Math.sqrt(1 - u * u)
                const far = Math.max(0, 1 - Math.abs(v) / 0.62)
                g.slips[j * n + i] +=
                  side *
                  mix(-0.38, 0.62, rise((v * long) / cell, -1.6, 1.6)) *
                  most *
                  ends *
                  far *
                  far *
                  far
              }
          }
      }
    }
    for (let p = 0; p < n * n; p++) g.rock[p] += slip * g.slips[p]
  },
}

/** Mountains grow until their weight is more than the crust below can carry.
 * From there on they spread and sink as fast as they rise. Friction also
 * keeps blocks from standing steeper than loose ground over a whole region. */
const burden: Process = {
  name: 'burden',
  deep: true,
  rate: () => 1,
  act(g) {
    const { regime: r, n } = g
    const most = Math.min(r.carries_m, r.wall_m + r.rest * 0.5 * g.whole)
    // The eighth root leaves all but the greatest loads as they are.
    const holds = (h: number, m: number) => {
      const x = h / m,
        x2 = x * x,
        x4 = x2 * x2
      return h / Math.sqrt(Math.sqrt(Math.sqrt(1 + x4 * x4)))
    }
    // The region sinks as a whole, and its relief spreads without losing its form.
    let mean = 0,
      far = 0
    for (let p = 0; p < n * n; p++) mean += top(g, p) / (n * n)
    for (let p = 0; p < n * n; p++) far = Math.max(far, Math.abs(top(g, p) - mean))
    const keeps = holds(mean, most * 0.5),
      share = far > 0 ? holds(far, most * 0.5) / far : 1
    for (let p = 0; p < n * n; p++) {
      const h = top(g, p)
      g.rock[p] += keeps + (h - mean) * share - h
    }
  },
}

/** Craters wider than D metres per square kilometre in 3500 million years on
 * the Moon: few large ones, very many small ones. Old ground holds no more
 * than the balance where each new one wipes out an old one (Trask 1966). */
const struck = (d: number) => 0.0025 * (d < 1000 ? pow(d / 1000, -3.8) : pow(d / 1000, -2))
const full = (d: number) => 1.3e5 * pow(d, -1.83)
/** Every crater belongs to a size and a tile of the region, so neighbouring
 * and finer pieces of ground agree on where it lies. */
const impacts: Process = {
  name: 'impacts',
  rate: (_, r) => r.impacts,
  act(g, rate, share, step) {
    const span = g.n * g.cell
    // What the ground holds from times before its own memory came from outside.
    const flux = g.coarse ? (g.regime.flux * g.age) / 3500 : rate
    const low = Math.max(g.regime.crater_m, 3 * g.cell),
      high = Math.min(g.coarse ? 3 * g.coarse : g.whole * 0.4, g.world.radius_m * 0.7)
    for (let o = Math.floor(log2(high)); o >= Math.floor(log2(low)); o--) {
      const d0 = Math.max(low, exp2(o)),
        d1 = Math.min(high, exp2(o + 1))
      if (d0 >= d1) continue
      const held = (d: number) => Math.min(struck(d) * flux, full(d))
      const tile = 12 * exp2(o)
      const mean = Math.max(0, held(d0) - held(d1)) * (tile / 1000) * (tile / 1000) * share
      const edge = d1 * 2.2
      for (let b = Math.floor((g.z0 - edge) / tile); b <= Math.floor((g.z0 + span + edge) / tile); b++)
        for (
          let a = Math.floor((g.x0 - edge) / tile);
          a <= Math.floor((g.x0 + span + edge) / tile);
          a++
        ) {
          const k = at(at(child(g.key, 2), step, o + 64), a, b)
          const many = Math.floor(
            mean + 0.9 * Math.sqrt(mean) * bell(k, 1) * (mean > 4 ? 1 : 0) + draw(k, 0),
          )
          for (let c = 0; c < many; c++) {
            const q = child(k, c + 1)
            const d = 1 / Math.sqrt(mix(1 / (d0 * d0), 1 / (d1 * d1), draw(q, 0)))
            strike(g, q, d, (a + draw(q, 1)) * tile - g.x0, (b + draw(q, 2)) * tile - g.z0)
          }
        }
    }
  },
}
export function strike(g: Ground, key: Key, d: number, cx: number, cz: number) {
  const { cell, n } = g
  const r = d / 2,
    flat = rise(d / g.regime.bowl_m, 0.7, 2.5)
  const deep = d * mix(0.2, 0.2 * pow(Math.max(1, d / g.regime.bowl_m), -0.7), flat),
    lip = d * 0.036
  // Only a crater that reaches solid rock throws out fresh rock.
  const c0 = wrap(g, Math.round(cx / cell), Math.round(cz / cell))
  const bright = rise(deep / (g.loose[c0] + 0.02 * g.cell), 0.8, 3)
  const slant = draw(key, 5),
    way = TAU * draw(key, 6)
  const reach = r * mix(2.2, 4.2, g.regime.fines)
  const i0 = Math.max(0, Math.floor((cx - reach) / cell)),
    i1 = Math.min(n - 1, Math.ceil((cx + reach) / cell))
  const j0 = Math.max(0, Math.floor((cz - reach) / cell)),
    j1 = Math.min(n - 1, Math.ceil((cz + reach) / cell))
  if (i0 > i1 || j0 > j1) return
  // The bowl is measured from the ground it hits, averaged over its floor.
  let base = 0
  for (let a = 0; a < 9; a++) {
    const p = wrap(
      g,
      Math.round((cx + ((a % 3) - 1) * r * 0.7) / cell),
      Math.round((cz + (Math.floor(a / 3) - 1) * r * 0.7) / cell),
    )
    base += top(g, p) / 9
  }
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const x = i * cell - cx,
        z = j * cell - cz
      const l = Math.sqrt(x * x + z * z) + 1e-9
      const u = x / l,
        v = z / l
      // Cracks in the ground and slumped walls make every outline its own.
      const ragged =
        1 +
        0.16 * fractal(key, u * 1.7, l / d, v * 1.7, 3) +
        0.05 * flat * noise(key, u * 6, 4.4, v * 6)
      const s = l / (r * ragged)
      const p = j * n + i
      const was = top(g, p)
      if (s < 1) {
        let bowl =
          -deep + (deep + lip) * mix((pow(s * s + 0.03, 0.65) - 0.102) / 0.917, rise(s, 0.45, 1), flat)
        // Terraces and a rebound in the middle of large ones.
        if (flat > 0) {
          bowl += flat * deep * 0.09 * sin(s * 21 + 3 * noise(key, u * 2, 2, v * 2)) * rise(s, 0.5, 0.7)
          bowl +=
            flat * deep * 0.55 * exp(-s * s * 60) * (0.7 + noise(key, (x / d) * 9, 1, (z / d) * 9))
        }
        const to = mix(base, was, s * s * s * 0.8) + bowl
        const cut = was - to
        if (cut > 0) {
          const soft = Math.min(g.loose[p], cut)
          g.loose[p] -= soft
          g.rock[p] -= cut - soft
        } else g.loose[p] -= cut
        // Broken rock falls back into the floor.
        const fill = 0.06 * deep * (1 - s) * (0.6 + 0.4 * noise(key, (x / d) * 14, 3, (z / d) * 14))
        g.loose[p] += Math.max(0, fill)
        g.fresh[p] = Math.max(g.fresh[p], bright)
      } else {
        const rays = 1 + 0.9 * (1 + slant) * noise(key, u * 5 + cos(way), 0.7, v * 5 + sin(way))
        const hummocks = 1 + 1.3 * fractal(key, (x / d) * 7, 5.5, (z / d) * 7, 3)
        const blanket =
          lip *
          pow(s, -3) *
          hummocks *
          Math.max(0.15, s > 1.3 ? rays : 1) *
          (1 - rise(l, reach * 0.7, reach))
        // Little stays on a body so light that debris escapes.
        g.loose[p] += blanket * mix(0.35, 1, g.regime.fines)
        g.fresh[p] = Math.max(g.fresh[p], 0.8 * bright * pow(s, -2))
      }
    }
}

/** Rock turns into loose ground, slower under a thick cover: the depth grows
 * with the logarithm of time. */
const weathering: Process = {
  name: 'weathering',
  rate: (_, r) => r.weathers,
  act(g, rate, share) {
    const make = rate * share * g.age,
      cover = g.regime.cover_m,
      fades = exp((-share * g.age) / g.regime.fades_my)
    for (let i = 0; i < g.rock.length; i++) {
      const b = under(g, i)
      const was = Math.min(40, g.loose[i] / cover)
      const d =
        (cover * log2(1 + ((make * (0.5 + b.joint)) / b.hard / cover) * exp(-was))) / 1.4426950408889634
      g.rock[i] -= d
      g.sand[i] *= (g.loose[i] + 1e-9) / (g.loose[i] + 1.15 * d + 1e-9)
      g.loose[i] += d * 1.15
      g.fresh[i] *= fades
    }
  },
}

/** Loose ground creeps down the slope and rounds everything it covers. It
 * moves faster close to the angle where it would slide (Roering 1999). */
const creep: Process = {
  name: 'creep',
  rate: (_, r) => r.creeps,
  act(g, rate, share) {
    const { n, cell } = g
    const total = rate * g.regime.stirs(cell) * (g.coarse ? 1 : g.regime.early) * 1e6 * share * g.age
    const rounds = Math.min(24, Math.max(1, Math.ceil(total / (0.1 * cell * cell))))
    const k = Math.min(0.1, total / rounds / (cell * cell)),
      steep = 1 / (g.regime.rest * g.regime.rest * cell * cell)
    const move = new Float64Array(n * n)
    for (let r = 0; r < rounds; r++) {
      move.fill(0)
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const p = j * n + i
          for (const q of [i + 1 < n ? p + 1 : -1, j + 1 < n ? p + n : -1]) {
            if (q < 0) continue
            const drop = top(g, p) - top(g, q)
            const from = drop > 0 ? p : q
            const flow = Math.min(
              (Math.abs(drop) * k) / (1 - Math.min(0.42, drop * drop * steep)),
              g.loose[from] * 0.24,
            )
            move[from] -= flow
            move[from === p ? q : p] += flow
          }
        }
      for (let p = 0; p < move.length; p++) g.loose[p] += move[p]
    }
  },
}

/** Walls higher than the rock can carry fall, and loose ground slides until
 * it rests. The same rule makes scree on Earth and 10 km walls on small moons.
 * From every foot a line rises at the angle of rest. Rock may stand above it
 * by as much as its strength allows, loose ground not at all. */
const collapse: Process = {
  name: 'collapse',
  rate: () => 1,
  act(g) {
    const { n, cell } = g,
      N = n * n
    const k = child(g.key, 71)
    const line = new Float64Array(N),
      foot = new Int32Array(N),
      order = new Int32Array(N),
      extra = new Float64Array(N)
    const steps = [
      1,
      -1,
      n,
      -n,
      n + 1,
      n - 1,
      -n + 1,
      -n - 1,
      2 * n + 1,
      2 * n - 1,
      -2 * n + 1,
      -2 * n - 1,
      n + 2,
      n - 2,
      -n + 2,
      -n - 2,
    ]
    const sides = steps.map((q) =>
      Math.abs(q) === 1 || Math.abs(q) === n
        ? 1
        : Math.abs(q) <= n + 1 && Math.abs(q) >= n - 1
          ? 1.4142135623730951
          : 2.23606797749979,
    )
    const uneven = new Float64Array(N)
    for (let p = 0; p < N; p++) {
      const x = g.x0 + (p % n) * cell,
        z = g.z0 + Math.floor(p / n) * cell
      uneven[p] =
        g.regime.rest *
        cell *
        (1 +
          0.32 * noise(k, x / (7 * cell), 0.4, z / (7 * cell)) +
          0.16 * noise(k, x / (2.7 * cell), 7.4, z / (2.7 * cell)) -
          0.12 * g.bed.joint[p])
    }
    for (let round = 0; round < 2; round++) {
      for (let p = 0; p < N; p++) {
        line[p] = top(g, p)
        foot[p] = -1
      }
      // Lowest first, so each cell is final when its turn comes.
      const heap = lowest(line)
      let count = 0,
        moved = 0
      for (let p = heap.next(); p >= 0; p = heap.next()) {
        order[count++] = p
        const i = p % n
        for (let e = 0; e < 16; e++) {
          const q = p + steps[e]
          if (q < 0 || q >= N || Math.abs((q % n) - i) > 2) continue
          const to = line[p] + uneven[q] * sides[e]
          if (to < line[q]) {
            line[q] = to
            foot[q] = p
            heap.rises(q)
          }
        }
      }
      extra.fill(0)
      for (let a = N - 1; a >= 0; a--) {
        const p = order[a]
        const over = top(g, p) - line[p]
        let falls = extra[p]
        if (over > 1e-9) {
          const slide = Math.min(g.loose[p], over)
          g.loose[p] -= slide
          falls += slide
          const b = under(g, p)
          const wall = g.regime.stands(b.rock) * Math.min(3, 0.35 + b.hard * 0.5) * (1 - 0.55 * b.joint)
          const breaks = over - slide - wall
          if (breaks > 0) {
            // It breaks back over some time, not all at once.
            const fall = breaks * (round ? 0.5 : 0.8)
            g.rock[p] -= fall
            falls += fall * 1.2
            g.fresh[p] = Math.max(g.fresh[p], Math.min(1, fall / cell))
          }
        }
        if (falls <= 0) continue
        moved += falls
        let to = foot[p]
        if (to < 0) {
          // The foot of the slope: a fan builds up, and what is too much for
          // it rolls on down the valley.
          const fan = Math.min(falls, 0.16 * cell * 27)
          falls -= fan
          if (falls > 0) {
            let low = line[p]
            for (let e = 0; e < 8; e++) {
              const q = p + steps[e]
              if (q < 0 || q >= N || Math.abs((q % n) - (p % n)) > 1 || line[q] >= low) continue
              low = line[q]
              to = q
            }
          }
          heapUp(g, p, to < 0 ? fan + falls : fan)
          if (to < 0) continue
        }
        extra[to] += falls
      }
      if (moved < N * cell * 1e-5) break
    }
  },
}
/** Load fills the shallows around a mouth, one cell after another, in no
 * regular order. Returns what found no room. */
function delta(g: Ground, mouth: number, much: number, pond: Float64Array) {
  const { n } = g
  const edge = [mouth]
  const k = child(at(g.key, 81, mouth), 1),
    k0 = child(g.key, 82)
  for (let t = 0; edge.length && much > 1e-6 && t < 4000; t++) {
    const a = Math.floor(draw(k, t) * edge.length)
    const p = edge[a]
    edge[a] = edge[edge.length - 1]
    edge.pop()
    const room = pond[p] - top(g, p)
    if (room <= 0.02) continue
    // Bars and hollows, which later streams wind between.
    const x = (g.x0 / g.cell + (p % n)) / 9,
      z = (g.z0 / g.cell + Math.floor(p / n)) / 9
    const fills = Math.min(much, room * (0.87 + 0.2 * fractal(k0, x, 0.5, z, 4, 0.6)))
    g.loose[p] += fills
    g.sand[p] = Math.max(g.sand[p], rise(fills, 0, 2))
    much -= fills
    if (much <= 1e-6) break
    const i = p % n
    for (const [q, near] of [
      [p + 1, i < n - 1],
      [p - 1, i > 0],
      [p + n, p + n < n * n],
      [p - n, p >= n],
    ] as const)
      if (near && pond[q] - top(g, q) > 0.5) edge.push(q)
  }
  return much
}
/** Debris at the bottom of a hollow spreads into a flat cone. */
function heapUp(g: Ground, p: number, much: number) {
  const { n, cell } = g
  const r = Math.min(n / 4, pow(much / (0.16 * cell), 1 / 3))
  if (r < 1) {
    g.loose[p] += much
    return
  }
  const i = p % n,
    j = (p - i) / n,
    w = Math.ceil(r)
  let sum = 0
  const each = (f: (q: number, h: number) => void) => {
    for (let b = -w; b <= w; b++)
      for (let a = -w; a <= w; a++) {
        const h = 1 - Math.sqrt(a * a + b * b) / r
        if (h > 0) f(i + a < 0 || j + b < 0 || i + a >= n || j + b >= n ? -1 : (j + b) * n + i + a, h)
      }
  }
  each((_, h) => (sum += h))
  // What falls outside the region is gone.
  each((q, h) => {
    if (q >= 0) g.loose[q] += (much * h) / sum
  })
}
/** Cells by height, lowest first, while heights still go down. */
function lowest(h: Float64Array) {
  const N = h.length
  const heap = new Int32Array(N),
    where = new Int32Array(N)
  const less = (a: number, b: number) => h[a] < h[b] || (h[a] === h[b] && a < b)
  let size = N
  const up = (i: number, v: number) => {
    while (i > 0) {
      const u = (i - 1) >> 1
      if (!less(v, heap[u])) break
      heap[i] = heap[u]
      where[heap[i]] = i
      i = u
    }
    heap[i] = v
    where[v] = i
  }
  const down = (i: number, v: number) => {
    for (;;) {
      let c = 2 * i + 1
      if (c >= size) break
      if (c + 1 < size && less(heap[c + 1], heap[c])) c++
      if (!less(heap[c], v)) break
      heap[i] = heap[c]
      where[heap[i]] = i
      i = c
    }
    heap[i] = v
    where[v] = i
  }
  for (let p = 0; p < N; p++) heap[p] = where[p] = p
  for (let i = (N >> 1) - 1; i >= 0; i--) down(i, heap[i])
  return {
    next() {
      if (!size) return -1
      const first = heap[0]
      where[first] = -1
      const v = heap[--size]
      if (size) down(0, v)
      return first
    },
    /** This cell became lower, so it rises in the queue. */
    rises(p: number) {
      if (where[p] >= 0) up(where[p], p)
    },
  }
}

// Fill hollows from the edge inwards, and remember where each cell drains.
function routes(g: Ground) {
  const { n } = g,
    N = n * n
  const h = new Float64Array(N),
    to = new Int32Array(N).fill(-1),
    order = new Int32Array(N),
    done = new Uint8Array(N)
  const heap = new Int32Array(N + 1)
  let size = 0
  const less = (a: number, b: number) => h[a] < h[b] || (h[a] === h[b] && a < b)
  const push = (v: number) => {
    let i = size++
    while (i > 0) {
      const up = (i - 1) >> 1
      if (!less(v, heap[up])) break
      heap[i] = heap[up]
      i = up
    }
    heap[i] = v
  }
  const pop = () => {
    const first = heap[0],
      v = heap[--size]
    let i = 0
    for (;;) {
      let c = 2 * i + 1
      if (c >= size) break
      if (c + 1 < size && less(heap[c + 1], heap[c])) c++
      if (!less(heap[c], v)) break
      heap[i] = heap[c]
      i = c
    }
    heap[i] = v
    return first
  }
  for (let p = 0; p < N; p++) h[p] = top(g, p)
  for (let i = 0; i < n; i++)
    for (const p of [i, N - n + i, i * n, i * n + n - 1])
      if (!done[p] && !(g.gate && g.gate[p] >= 0)) {
        done[p] = 1
        push(p)
      }
  const k = child(g.key, 41)
  let count = 0
  while (size) {
    const p = pop()
    order[count++] = p
    const i = p % n,
      j = (p - i) / n
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const a = i + di,
          b = j + dj
        if ((!di && !dj) || a < 0 || b < 0 || a >= n || b >= n) continue
        const q = b * n + a
        if (done[q]) continue
        done[q] = 1
        to[q] = p
        // Level ground is never quite level, so streams wander across it.
        if (h[q] <= h[p]) {
          const bump = child(k, q)[1] / 4294967296
          h[q] = h[p] + (0.1 + 4 * bump * bump) * 1e-7 * g.cell
        }
        push(q)
      }
  }
  // Down the steepest way. A little chance per cell keeps streams from
  // following the eight directions of the grid.
  for (let p = 0; p < N; p++) {
    if (to[p] < 0) continue
    const i = p % n,
      j = (p - i) / n
    const [r0, r1] = child(k, p)
    let best = 1e-5
    for (let e = 0; e < 8; e++) {
      const di = e < 3 ? e - 1 : e < 5 ? (e - 3) * 2 - 1 : e - 6,
        dj = e < 3 ? -1 : e < 5 ? 0 : 1
      const a = i + di,
        b = j + dj
      if (a < 0 || b < 0 || a >= n || b >= n) continue
      const q = b * n + a
      const chance = 0.75 + (((e < 4 ? r0 : r1) >>> ((e & 3) * 8)) & 255) / 510
      const fall = ((h[p] - h[q]) / g.cell) * (di && dj ? 0.7071067811865476 : 1) * chance
      if (fall > best) {
        best = fall
        to[p] = q
      }
    }
  }
  return { filled: h, to, order }
}

/** Liquid runs downhill, cuts where it is steep and drops its load where it
 * is not. The liquid may be water, methane or molten rock. */
const runoff: Process = {
  name: 'runoff',
  rate: (_, r) => r.runoff * Math.max(0, ...r.states.map((s) => s.runs)),
  act(g, rate, share) {
    const { n, cell } = g,
      N = n * n
    const { filled, to, order } = routes(g)
    const unit = cell * cell
    for (let p = 0; p < N; p++) g.drain[p] = unit * g.rain[p] + (g.gate ? Math.max(0, g.gate[p]) : 0)
    for (let a = N - 1; a >= 0; a--) if (to[order[a]] >= 0) g.drain[to[order[a]]] += g.drain[order[a]]
    const sea = level(g)
    const time = share * g.age
    const load = new Float64Array(N)
    const cuts = new Float64Array(N)
    const pond = new Float64Array(N)
    for (let p = 0; p < N; p++)
      pond[p] = Math.max(sea, filled[p] - top(g, p) > 0.01 ? filled[p] : -Infinity)
    // Less than this much ground does not gather enough to cut a channel.
    const least = 50000 / Math.sqrt(Math.max(0.01, rate))
    for (let a = 0; a < N; a++) {
      const p = order[a],
        q = to[p]
      if (filled[p] <= sea || pond[p] > top(g, p)) continue
      // Streams that leave the region go on to the lowest ground around it.
      if (q < 0 && g.coarse) continue
      const step =
        q < 0
          ? g.whole * 0.2
          : (p - q) % n === 0 || Math.abs(p - q) === 1
            ? cell
            : cell * 1.4142135623730951
      const b = under(g, p)
      const ease = 1 + 1.6 * rise(g.loose[p], 0.3, 4)
      const F =
        ((1.2 * rate * b.rock.erodes * (1 + b.rock.dissolves) * ease * (0.6 + 1.1 * b.joint)) /
          b.hard) *
        time *
        rise(g.drain[p], least * 0.2, least * 3) *
        (Math.sqrt(g.drain[p]) / step)
      const h = top(g, p),
        lower = q < 0 ? Math.max(sea, 0) : Math.max(sea, top(g, q))
      const next = h > lower ? (h + F * lower) / (1 + F) : h
      const cut = h - next
      cuts[p] = cut
      const soft = Math.min(cut, g.loose[p])
      g.loose[p] -= soft
      g.rock[p] -= cut - soft
    }
    // The ground goes on beyond the region, so its edge never stands alone.
    if (!g.coarse)
      for (let i = 0; i < n; i++)
        for (const [p, q] of [
          [i, i + n],
          [N - n + i, N - 2 * n + i],
          [i * n, i * n + 1],
          [i * n + n - 1, i * n + n - 2],
        ])
          g.rock[p] -= Math.max(0, top(g, p) - top(g, q))
    for (let a = N - 1; a >= 0; a--) {
      const p = order[a],
        q = to[p]
      let carried = load[p] + cuts[p]
      const depth = pond[p] - top(g, p)
      if (depth > 0) {
        // A stream that meets standing liquid drops its load as a delta.
        carried = delta(g, p, carried, pond)
      } else if (q >= 0) {
        const fall = Math.max(0, top(g, p) - top(g, q)) / cell
        // What a stream can carry goes with its flow and its fall.
        const holds = 2.2e4 * rate * fall * (g.drain[p] / unit) * time
        if (carried > holds) {
          const settles = Math.min((carried - holds) * 0.35, cell * 0.08)
          g.loose[p] += settles
          carried -= settles
        }
      }
      if (q >= 0) load[q] += carried
    }
  },
}

/** Air that climbs cools and drops its load, so the far side of a range is
 * dry. Forest and desert are the two ends of this one field. */
const rainfall: Process = {
  name: 'rainfall',
  deep: true,
  rate: (w, r) =>
    w.air.density_kg_m3 > 0 && r.states.some((s) => s.falls_m_y > 0.001 && s.gone < 1) ? 1 : 0,
  act(g) {
    const { n, cell, world } = g,
      N = n * n
    // Air flows over small valleys as if they were filled.
    const wide = blurred(g, Math.max(1, Math.round(900 / cell)))
    const dx = cos(world.climate.wind_from),
      dz = sin(world.climate.wind_from)
    const sea = level(g)
    const full = g.regime.vapour_m
    const lean = Math.abs(dx) + Math.abs(dz)
    const wet = new Float64Array(N).fill(1)
    let sum = 0
    for (let b = 0; b < n; b++)
      for (let a = 0; a < n; a++) {
        const i = dx > 0 ? a : n - 1 - a,
          j = dz > 0 ? b : n - 1 - b
        const p = j * n + i
        const pi = a ? p - (dx > 0 ? 1 : -1) : -1,
          pj = b ? p - (dz > 0 ? n : -n) : -1
        const s = Math.abs(dx) / lean
        const from = (f: Float64Array, edge: number) =>
          s * (pi < 0 ? edge : f[pi]) + (1 - s) * (pj < 0 ? edge : f[pj])
        const here = Math.max(sea, wide[p])
        const up = Math.max(0, here - from(wide, here))
        const run = cell / lean
        let q = from(wet, 1)
        // Sinking air is warm and keeps what it holds.
        const sinks = rise(from(wide, here) - here, 0, 0.12 * run)
        const falls = q * (1 - exp(-(up * 1.9) / full - (run / 90000) * (1 - 0.8 * sinks)))
        q += (1 - q) * (run / (wide[p] <= sea ? 25000 : 160000)) - falls
        wet[p] = q
        g.rain[p] = falls / run
        sum += g.rain[p]
      }
    const mean = sum / N
    const even = blurredOf(g.rain, n, Math.max(1, Math.round(1200 / cell)))
    for (let p = 0; p < N; p++) g.rain[p] = even[p] / mean
  },
}
/** Mean over a square, twice, so that no edges remain. */
function blurredOf(f: Float64Array, n: number, r: number) {
  let from = f
  for (let pass = 0; pass < 4; pass++) {
    const out = new Float64Array(n * n)
    const along = pass % 2 ? n : 1,
      across = pass % 2 ? 1 : n
    for (let j = 0; j < n; j++) {
      let sum = 0
      const read = (i: number) => from[j * across + Math.min(n - 1, Math.max(0, i)) * along]
      for (let i = -r; i <= r; i++) sum += read(i)
      for (let i = 0; i < n; i++) {
        out[j * across + i * along] = sum / (2 * r + 1)
        sum += read(i + r + 1) - read(i - r)
      }
    }
    from = out
  }
  return from
}
function blurred(g: Ground, r: number) {
  const h = new Float64Array(g.n * g.n)
  for (let p = 0; p < h.length; p++) h[p] = top(g, p)
  return blurredOf(h, g.n, r)
}

/** Grains in the wind wear rock away, soft beds and cracks first, and carve
 * ridges that point along the wind. Sand that covers rock protects it. */
const abrasion: Process = {
  name: 'abrasion',
  rate: (_, r) => r.abrades,
  act(g, rate, share) {
    const { n, cell, world } = g
    const k = child(g.key, 51)
    const c = cos(world.climate.wind_from),
      s = sin(world.climate.wind_from)
    for (let p = 0; p < n * n; p++) {
      if (g.loose[p] > 20) continue
      const x = g.x0 + (p % n) * cell,
        z = g.z0 + Math.floor(p / n) * cell
      const a = c * x + s * z,
        b = c * z - s * x
      let groove = 0,
        most = 0
      for (let o = 0; o < 6; o++) {
        const wide = 2.5 * exp2(2 * o)
        if (wide < cell * 3 || wide > cell * 45) continue
        groove += noise(
          child(k, o),
          a / (wide * 7),
          0.4,
          b / wide + 0.6 * noise(k, a / (wide * 9), o * 2.2, b / (wide * 6)),
        )
        most++
      }
      const blows = most ? smooth(0.42 + (1.5 * groove) / Math.sqrt(most)) : 0.5
      const b_ = under(g, p)
      // Dunes wander, so what lies under thin sand is bare part of the time.
      const bare = exp(-g.loose[p] / 4)
      // One pass cannot cut deeper than a ridge can stand.
      g.rock[p] -= Math.min(
        cell * 0.5,
        ((rate * g.age * share * b_.rock.erodes) / b_.hard) * (0.5 + b_.joint) * bare * 2 * blows,
      )
      g.fresh[p] = Math.max(g.fresh[p], 0.35 * bare)
    }
  },
}
export function level(g: Ground) {
  for (const v of g.regime.states) if (v.level_m !== undefined && v.runs > 0.02) return v.level_m
  return -Infinity
}

/** Waves plane the ground near the surface of a standing liquid. */
const shore: Process = {
  name: 'shore',
  rate: (w, r) =>
    r.states.some((s) => s.level_m !== undefined && s.runs > 0.02) && w.air.density_kg_m3 > 0 ? 1 : 0,
  act(g, _, share) {
    const sea = level(g),
      { n, world } = g
    // Height of wind waves: fetch-limited, lower in heavy gravity.
    const u = world.climate.wind_m_s
    const wave =
      Math.min(8, (0.21 * u * u) / world.gravity_m_s2) *
      Math.sqrt(Math.min(1, world.air.density_kg_m3 / 1.2))
    for (let round = 0; round < 6; round++)
      for (let p = 0; p < n * n; p++) {
        const i = p % n,
          j = (p - i) / n
        const h = top(g, p),
          off = (h - sea) / (wave * 1.6 + 0.2)
        if (off > 1.4 || off < -2.4) continue
        const strength = exp(-off * off) * 0.5
        let mean = 0
        for (const q of [wrap(g, i + 1, j), wrap(g, i - 1, j), wrap(g, i, j + 1), wrap(g, i, j - 1)])
          mean += top(g, q) / 4
        const b = under(g, p)
        const move = (mix(sea + wave * 0.1, mean, 0.75) - h) * strength * Math.min(1, share * 6)
        if (move > 0) {
          g.loose[p] += move
          g.sand[p] = Math.max(g.sand[p], smooth(move))
        } else {
          const soft = Math.min(-move, g.loose[p])
          g.loose[p] -= soft
          g.rock[p] -= ((-move - soft) * 0.3) / b.hard
          g.sand[p] = Math.max(g.sand[p], 0.6 * strength)
        }
      }
  },
}

/** Wind moves grains in hops, and they settle in the lee (Werner 1995). The
 * hop is a fixed share of the wavelength that gravity and air density set. */
const wind: Process = {
  name: 'wind',
  rate: (_, r) => r.wind,
  act(g, rate, share, step) {
    const { n, cell, world } = g
    // Great dunes or young ones: the largest that this grid can hold
    // and that a coarser one could not.
    const wave = [Math.min(g.regime.great_dune_m, g.whole * 0.12), g.regime.dune_m].find(
      (w) => w >= cell * 5.5 && w <= n * cell * 0.2 && !(g.coarse && w >= g.coarse * 5.5),
    )
    if (!wave) return
    const hop = Math.max(2, Math.round(wave / cell / 5)),
      slab = Math.min(wave * 0.012, world.sand_m * 0.12)
    const sweeps = Math.max(1, Math.round(360 * rate * share))
    const dir = world.climate.wind_from
    for (let s = 0; s < sweeps; s++) {
      const k = at(g.key, 6, step * 1000 + s)
      const way = dir + 0.5 * bell(k, 0)
      const dx = cos(way),
        dz = sin(way)
      const sx = dx > 0 ? 1 : -1,
        sz = dz > 0 ? 1 : -1
      for (let a = 0; a < (n * n) / 6; a++) {
        const q = child(k, a + 5)
        const p = Math.floor(draw(q, 0) * n * n)
        if (g.sand[p] * g.loose[p] < slab) continue
        let i = p % n,
          j = (p - i) / n
        if (sheltered(g, i, j, dx, dz)) continue
        g.loose[p] -= slab
        let x = i,
          z = j
        for (let t = 0; t < 12; t++) {
          x += dx * hop
          z += dz * hop
          i = ((Math.round(x) % n) + n) % n
          j = ((Math.round(z) % n) + n) % n
          const soft = g.sand[j * n + i] * g.loose[j * n + i] > slab
          if (sheltered(g, i, j, dx, dz) || draw(q, t + 1) < (soft ? 0.62 : 0.36)) break
        }
        const to = j * n + i
        g.loose[to] += slab
        g.sand[to] = Math.max(
          g.sand[to],
          Math.min(1, slab / (g.loose[to] + 1e-9) + g.sand[to] * 0.98 + 0.02),
        )
        // Steep faces slip at once.
        for (const [e, f] of [
          [sx, 0],
          [0, sz],
          [-sx, 0],
          [0, -sz],
        ] as const) {
          const l = wrap(g, i + e, j + f)
          if (top(g, to) - top(g, l) > g.regime.rest * cell) {
            const m = Math.min(slab, g.loose[to])
            g.loose[to] -= m
            g.loose[l] += m
            g.sand[l] = Math.max(g.sand[l], 0.9)
            break
          }
        }
      }
    }
    // One slab stands for many grains, which spread over their neighbours.
    const even = blurredOf(g.loose, n, 1),
      evenly = blurredOf(g.sand, n, 1)
    const soft = wave > 12 * cell ? 0.9 : 0.3
    for (let p = 0; p < n * n; p++) {
      const s = soft * Math.min(1, 2 * evenly[p])
      g.loose[p] = mix(g.loose[p], even[p], s)
      g.sand[p] = mix(g.sand[p], evenly[p], s)
    }
  },
}
function sheltered(g: Ground, i: number, j: number, dx: number, dz: number) {
  const h = top(g, j * g.n + i)
  for (let t = 1; t <= 10; t++) {
    const a = Math.round(i - dx * t),
      b = Math.round(j - dz * t)
    if (a < 0 || b < 0 || a >= g.n || b >= g.n) return false
    if (top(g, b * g.n + a) - h > 0.268 * t * g.cell) return true
  }
  return false
}

/** Frozen volatile gathers where it is cold and level enough to hold. Thick
 * ice flows, so its depth is limited by its weight and it grinds its bed. */
const ice: Process = {
  name: 'ice',
  deep: true,
  rate: (w, r) =>
    Math.max(
      0,
      ...r.states.map((s) =>
        s.falls_m_y > 0
          ? s.falls_m_y *
            rise(s.freezes_k + 8 - w.climate.mean_k + w.climate.lapse_k_m * w.relief_m, 0, 14)
          : 0,
      ),
    ),
  act(g, rate, share) {
    const { n, cell, world } = g
    const v = [...g.regime.states].sort((a, b) => b.falls_m_y - a.falls_m_y)[0]
    const gravity = world.gravity_m_s2
    const out = new Float64Array(n * n)
    for (let p = 0; p < n * n; p++) {
      const i = p % n,
        j = (p - i) / n
      const h = top(g, p)
      const sx = (top(g, wrap(g, i + 3, j)) - top(g, wrap(g, i - 3, j))) / (6 * cell),
        sz = (top(g, wrap(g, i, j + 3)) - top(g, wrap(g, i, j - 3))) / (6 * cell)
      const slope = Math.sqrt(sx * sx + sz * sz)
      const t = temperature(g, p, h, sx, sz)
      const cold = 1 - rise(t, v.freezes_k - 9, v.freezes_k + 1)
      // A perfectly plastic sheet: depth = strength / (density g slope).
      const holds = 1e5 / (v.solid_kg_m3 * gravity * Math.max(0.03, slope))
      const clings = 1 - rise(slope, 0.7, 1.5)
      out[p] =
        cold *
        clings *
        Math.min(holds, 260 * Math.min(1, rate) * (0.2 + rise(-curve(g, i, j, 5), -0.02, 0.05)))
    }
    const lies = blurredOf(out, n, 1)
    for (let p = 0; p < n * n; p++) {
      g.ice[p] = lies[p]
      const grind = Math.min(6, lies[p] * 0.02) * share * Math.min(4, g.age)
      const soft = Math.min(g.loose[p], grind)
      g.loose[p] -= soft
      g.rock[p] -= grind - soft
    }
  },
}
/** Above 0 on ridges, below 0 in hollows, as a share of the distance. */
export function curve(g: Ground, i: number, j: number, r: number) {
  const mean =
    (top(g, wrap(g, i + r, j)) +
      top(g, wrap(g, i - r, j)) +
      top(g, wrap(g, i, j + r)) +
      top(g, wrap(g, i, j - r))) /
    4
  return (top(g, wrap(g, i, j)) - mean) / (r * g.cell)
}
/** Air cools with height, and slopes that face the sun are warmer. */
export function temperature(g: Ground, p: number, h: number, sx: number, sz: number) {
  const { climate, light, air } = g.world
  const [x, y, z] = light.sun
  const l = Math.sqrt(1 + sx * sx + sz * sz)
  const facing = Math.max(0, (-sx * x + y - sz * z) / l) - y
  // Thick air evens out what the sun does.
  const thin = 1 / (1 + air.pressure_pa / 60000)
  return climate.mean_k - climate.lapse_k_m * h + facing * climate.swing_k * (0.25 + thin)
}

export const processes: Process[] = [
  uplift,
  faults,
  burden,
  rainfall,
  impacts,
  weathering,
  abrasion,
  creep,
  collapse,
  runoff,
  ice,
  shore,
  wind,
]

const blank = (
  world: World,
  n: number,
  cell: number,
  x0: number,
  z0: number,
  whole: number,
  age: number,
  coarse: number,
): Ground => {
  const N = n * n,
    flat = () => new Float64Array(N)
  return {
    world,
    regime: regime(world),
    key: root(world.seed),
    n,
    cell,
    x0,
    z0,
    whole,
    age,
    coarse,
    rock: flat(),
    loose: flat(),
    ice: flat(),
    pool: flat().fill(-Infinity),
    drain: flat().fill(cell * cell),
    to: new Int32Array(N).fill(-1),
    gate: null,
    rain: flat().fill(1),
    sand: flat(),
    fresh: flat(),
    bed: { rock: new Uint8Array(N), hard: flat(), joint: flat() },
  }
}
/** Loose ground holds no pit and no heap that is one cell wide. */
function tidy(g: Ground) {
  const { n } = g
  // Sums in different orders can leave less than nothing, by a hair.
  for (let p = 0; p < n * n; p++) g.loose[p] = Math.max(0, g.loose[p])
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const p = j * n + i,
        h = top(g, p)
      let low = Infinity,
        high = -Infinity
      for (const q of [p + 1, p - 1, p + n, p - n, p + n + 1, p + n - 1, p - n + 1, p - n - 1]) {
        const t = top(g, q)
        low = Math.min(low, t)
        high = Math.max(high, t)
      }
      if (h < low - 0.05 * g.cell) g.loose[p] += low - h
      else if (h > high + 0.05 * g.cell) g.loose[p] -= Math.min(g.loose[p], h - high)
    }
}
function run(g: Ground, steps: number, list: Process[]) {
  const active = list.map((p) => ({ p, rate: p.rate(g.world, g.regime) })).filter((a) => a.rate > 0)
  const times: Record<string, number> = {}
  for (let s = 0; s < steps; s++) {
    survey(g)
    for (const { p, rate } of active) {
      const t = performance.now()
      p.act(g, rate, 1 / steps, s)
      times[p.name] = (times[p.name] ?? 0) + performance.now() - t
    }
  }
  // Streams have cut since the walls last fell, and debris weighs as much as rock.
  survey(g)
  for (const last of [collapse, burden])
    for (const { p, rate } of active) if (p === last) p.act(g, rate, 1 / steps, steps)
  tidy(g)
  return { ground: g, active: active.map((a) => ({ name: a.p.name, rate: a.rate })), times }
}

/** A whole region, from its first relief to today. */
export function settle(world: World, n: number, cell: number, steps = 16, list = processes) {
  const N = n * n,
    span = n * cell
  const g = blank(world, n, cell, 0, 0, span, world.age_my, 0)
  const k = child(g.key, 21)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = j * n + i,
        x = (i * cell) / span,
        z = (j * cell) / span
      g.rock[p] = world.relief_m * (0.5 + 0.5 * fractal(k, x * 2.3, 0.4, z * 2.3, 9, 0.47))
      g.loose[p] =
        world.sand_m *
        rise(
          noise(child(k, 2), x * 4, 0.1, z * 4) + 0.35 * noise(child(k, 3), x * 13, 0.1, z * 13),
          0.1,
          0.55,
        ) *
        3
      g.sand[p] = rise(g.loose[p], 0, 0.5)
      // Without air, impacts have shattered the ground to a depth.
      g.loose[p] += g.regime.shattered_m
      g.rock[p] -= g.regime.shattered_m
    }
  const done = run(g, steps, list)
  const { filled, to } = routes(g),
    sea = level(g)
  g.to = to
  if (g.regime.states.some((s) => s.runs > 0.02)) {
    // Only hollows wide enough to matter hold a lake. Smaller ones silt up.
    const seen = new Uint8Array(N)
    for (let p = 0; p < N; p++) {
      if (seen[p] || filled[p] - top(g, p) <= 0.6) continue
      const lake = [p]
      seen[p] = 1
      for (let a = 0; a < lake.length; a++)
        for (const e of [1, -1, n, -n]) {
          const q = lake[a] + e
          if (q < 0 || q >= N || seen[q] || filled[q] - top(g, q) <= 0.05) continue
          seen[q] = 1
          lake.push(q)
        }
      for (const q of lake)
        if (lake.length >= 24) g.pool[q] = filled[q]
        else {
          g.sand[q] = Math.max(g.sand[q], 0.5)
          g.loose[q] += Math.max(0, filled[q] - top(g, q))
        }
    }
    for (let p = 0; p < N; p++) if (sea > top(g, p)) g.pool[p] = Math.max(sea, g.pool[p])
  }
  return done
}

/** Read a field between its cells, straight or on a smooth curve. */
export function between(g: Ground, f: (p: number) => number, x: number, z: number, curved = false) {
  const u = Math.min(g.n - 1.001, Math.max(0, (x - g.x0) / g.cell)),
    v = Math.min(g.n - 1.001, Math.max(0, (z - g.z0) / g.cell))
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  if (!curved)
    return mix(
      mix(f(wrap(g, i, j)), f(wrap(g, i + 1, j)), a),
      mix(f(wrap(g, i, j + 1)), f(wrap(g, i + 1, j + 1)), a),
      b,
    )
  const w = (t: number) => [
    ((-0.5 * t + 1) * t - 0.5) * t,
    (1.5 * t - 2.5) * t * t + 1,
    ((-1.5 * t + 2) * t + 0.5) * t,
    (0.5 * t - 0.5) * t * t,
  ]
  const wa = w(a),
    wb = w(b)
  let sum = 0
  for (let e = 0; e < 4; e++)
    for (let d = 0; d < 4; d++) sum += wb[e] * wa[d] * f(wrap(g, i + d - 1, j + e - 1))
  return sum
}

/** A closer look at a part of settled ground. The same processes go on at a
 * finer grain, for as long as ground of that size remembers. */
export function refine(
  from: Ground,
  x: number,
  z: number,
  n: number,
  cell: number,
  steps = 6,
  list = processes,
) {
  const { world, regime: r } = from
  // Corners sit on the coarser grid, so two views of a place agree.
  const x0 = from.x0 + Math.round((x - from.x0) / from.cell) * from.cell,
    z0 = from.z0 + Math.round((z - from.z0) / from.cell) * from.cell
  const g = blank(
    world,
    n,
    cell,
    x0,
    z0,
    from.whole,
    Math.min(from.age, r.memory(3 * from.cell)),
    from.cell,
  )
  const k = child(g.key, 61)
  const ground = (p: number) => top(from, p)
  const bend = child(from.key, 91),
    c1 = from.cell * 5.3,
    c2 = from.cell * 2.1
  for (let p = 0; p < n * n; p++) {
    const ox = x0 + (p % n) * cell,
      oz = z0 + Math.floor(p / n) * cell
    // Valleys on the coarse grid run in eight directions. Reading it along
    // bent lines gives them back their curves.
    const px =
        ox +
        from.cell *
          (1.5 * noise(bend, ox / c1, 0.3, oz / c1) + 0.7 * noise(bend, ox / c2, 4.3, oz / c2)),
      pz =
        oz +
        from.cell *
          (1.5 * noise(bend, ox / c1, 9.3, oz / c1) + 0.7 * noise(bend, ox / c2, 14.3, oz / c2))
    const h = between(from, ground, px, pz, true)
    g.loose[p] = Math.max(
      0,
      between(from, (q) => from.loose[q], px, pz),
    )
    g.ice[p] = between(from, (q) => from.ice[q], px, pz)
    g.sand[p] = between(from, (q) => from.sand[q], px, pz)
    g.fresh[p] = between(from, (q) => from.fresh[q], px, pz)
    g.rain[p] = between(from, (q) => from.rain[q], px, pz)
    const sx =
        (between(from, ground, px + from.cell * 0.5, pz) -
          between(from, ground, px - from.cell * 0.5, pz)) /
        from.cell,
      sz =
        (between(from, ground, px, pz + from.cell * 0.5) -
          between(from, ground, px, pz - from.cell * 0.5)) /
        from.cell
    const slope = Math.sqrt(sx * sx + sz * sz)
    // Beds and cracks that the coarse grid had to average away stand out now,
    // as steps no higher than one coarse cell can hide.
    const bare = exp(-g.loose[p] / (0.03 * from.cell))
    const base = depthOf(from, px, pz, h)
    const b = bed(from, px, pz, h, slope * cell)
    const hides = Math.min(from.cell * 0.3, 60) * Math.min(1, slope * 1.5)
    const steps_ =
      banding(child(from.key, 11), b.rock, base, px, pz, slope * cell) -
      banding(child(from.key, 11), b.rock, base, px, pz, slope * from.cell)
    const split =
      cracking(child(from.key, 11), b.rock.cracks_m, px, pz, cell) -
      cracking(child(from.key, 11), b.rock.cracks_m, px, pz, from.cell)
    const rough = fractal(
      k,
      px / (2.4 * from.cell),
      h / (2.4 * from.cell),
      pz / (2.4 * from.cell),
      5,
      0.55,
    )
    g.rock[p] =
      h -
      g.loose[p] +
      bare *
        (hides * (0.7 * steps_ - 0.4 * Math.max(0, split)) +
          from.cell * (0.05 + 0.3 * Math.min(1, slope)) * rough) +
      (1 - bare) * from.cell * 0.035 * rough
    // A lake keeps its surface, and its shore finds its own line.
    let surface = -Infinity
    const u = Math.floor((px - from.x0) / from.cell),
      v = Math.floor((pz - from.z0) / from.cell)
    for (let e = 0; e < 4; e++)
      surface = Math.max(surface, from.pool[wrap(from, u + (e & 1), v + (e >> 1))])
    g.pool[p] = surface
  }
  // Streams come in where they do on the coarser ground.
  g.gate = new Float64Array(n * n).fill(-1)
  const cellOf = (p: number) => {
    const i = Math.round((x0 + (p % n) * cell - from.x0) / from.cell),
      j = Math.round((z0 + Math.floor(p / n) * cell - from.z0) / from.cell)
    return wrap(from, i, j)
  }
  let lowest = 0
  const mouths = new Map<number, number>()
  for (let i = 0; i < n; i++)
    for (const [p, di, dj] of [
      [i, 0, 1],
      [n * n - n + i, 0, -1],
      [i * n, 1, 0],
      [i * n + n - 1, -1, 0],
    ] as const) {
      if (top(g, p) < top(g, lowest) || lowest === 0) lowest = p
      const c = cellOf(p),
        q = from.to[c]
      if (q < 0) continue
      const qi = (q % from.n) - (c % from.n),
        qj = Math.floor(q / from.n) - Math.floor(c / from.n)
      if (qi * di + qj * dj <= 0) continue
      g.gate[p] = 0
      const m = mouths.get(c)
      if (m === undefined || top(g, p) < top(g, m)) mouths.set(c, p)
    }
  for (const [c, p] of mouths) g.gate[p] = from.drain[c]
  g.gate[lowest] = -1
  const done = run(
    g,
    steps,
    list.filter((p) => !p.deep),
  )
  g.to = routes(g).to
  for (let p = 0; p < n * n; p++) if (g.pool[p] <= top(g, p)) g.pool[p] = -Infinity
  return done
}
