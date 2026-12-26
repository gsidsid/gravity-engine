import { at, bell, child, cos, draw, exp, fractal, mix, noise, pow, rise, root, sin, smooth, TAU, type Key } from './exact.ts'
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
  /** Solid rock, loose ground on top, ice on top of that, all in metres. */
  rock: Float64Array
  loose: Float64Array
  ice: Float64Array
  /** Surface of standing liquid, or -Infinity. */
  pool: Float64Array
  /** Area that drains through each cell, in square metres. */
  drain: Float64Array
  /** Share of the loose ground that wind sorted into sand. */
  sand: Float64Array
  /** Freshly broken ground: 1 new, falls with age. */
  fresh: Float64Array
  /** The bed each cell stands in, brought up to date once per step. */
  bed: { rock: Uint8Array; hard: Float64Array; joint: Float64Array }
}
export type Process = {
  name: string
  /** 0: does not exist on this world. */
  rate: (w: World, r: Regime) => number
  act: (g: Ground, rate: number, share: number, step: number) => void
}

const top = (g: Ground, i: number) => g.rock[i] + g.loose[i]
const wrap = (g: Ground, i: number, j: number) => Math.min(g.n - 1, Math.max(0, j)) * g.n + Math.min(g.n - 1, Math.max(0, i))

function survey(g: Ground) {
  for (let p = 0; p < g.rock.length; p++) {
    const b = bed(g, p, g.rock[p])
    g.bed.rock[p] = b.layer
    g.bed.hard[p] = b.hard
    g.bed.joint[p] = b.joint
  }
}
const under = (g: Ground, p: number) => ({ rock: g.world.crust[g.bed.rock[p]].rock, hard: g.bed.hard[p], joint: g.bed.joint[p] })

/** Which bed lies at a height, with its cracks and hard and soft layers. */
export function bed(g: Ground, i: number, height: number) {
  const x = (i % g.n) * g.cell,
    z = Math.floor(i / g.n) * g.cell
  const w = g.world
  const k = child(g.key, 11)
  let depth = w.relief_m * 0.62 - height + w.dip * (x * 0.8 + z * 0.6 - g.n * g.cell * 0.7)
  depth += w.relief_m * 0.05 * noise(k, x / 900, 0.5, z / 900)
  let layer = 0
  while (layer < w.crust.length - 1 && depth > w.crust[layer].thick_m) depth -= w.crust[layer++].thick_m
  const rock = w.crust[layer].rock
  const s = depth / (12 + 30 * (1 - rock.bedded))
  const layers = rock.bedded * (0.75 * noise(k, 3.1, s, x / 4000) + 0.55 * noise(k, 9.7, s * 3.7, z / 4000))
  // Cracks: two families of planes that cross. Rock along them is weaker.
  const turnBy = 0.35 + 0.25 * noise(k, x / 5000, 7.7, z / 5000)
  const c = cos(turnBy),
    q = sin(turnBy),
    span = rock.cracks_m * 22
  const crack = (u: number, id: number) => {
    const t = u / span + 0.6 * noise(k, u / span / 3, id, 0.3)
    const f = t - Math.floor(t)
    return 1 - rise(Math.abs(f - 0.5), 0, 0.2)
  }
  const joint = Math.max(crack(c * x + q * z, 1.5), crack(c * z - q * x, 8.5))
  return { rock, layer, hard: exp(2.2 * layers), joint }
}

/** Uplift with broad folds. Its form is the first cause of all relief. */
const uplift: Process = {
  name: 'uplift',
  rate: (w) => w.uplift_m_my,
  act(g, rate, share) {
    const span = g.n * g.cell
    const k = child(g.key, 1)
    for (let j = 0; j < g.n; j++)
      for (let i = 0; i < g.n; i++) {
        const x = (i * g.cell) / span,
          z = (j * g.cell) / span
        const rises = smooth(0.36 + 1.9 * fractal(k, x * 1.7, 0.2, z * 1.7, 3))
        g.rock[j * g.n + i] += rate * g.world.age_my * share * rises
      }
  },
}

/** Blocks of crust slip along faults that follow the cracks in depth. */
const faults: Process = {
  name: 'faults',
  rate: (w) => w.faults_m_my,
  act(g, rate, share) {
    const { n, cell } = g,
      span = n * cell
    const k = child(g.key, 4)
    const turnBy = TAU * draw(k, 0)
    const c = cos(turnBy),
      s = sin(turnBy)
    for (let p = 0; p < n * n; p++) {
      const x = ((p % n) * cell) / span,
        z = (Math.floor(p / n) * cell) / span
      const bend = 0.16 * fractal(k, x * 2.2, 0.3, z * 2.2, 5)
      const a = Math.floor((c * x + s * z + bend) * 4.6),
        b = Math.floor((c * z - s * x + 0.7 * bend) * 2.3 + 0.5 * draw(at(k, 9, a), 1))
      const q = at(k, a, b)
      const down = draw(q, 0) - 0.5
      g.rock[p] += rate * g.world.age_my * share * down * (1 + 0.25 * (draw(q, 1) - 0.5) * (x - z))
    }
  },
}

/** Craters, from the largest to those a few cells wide, in order of time. */
const impacts: Process = {
  name: 'impacts',
  rate: (_, r) => r.impacts,
  act(g, rate, share, step) {
    const span = g.n * g.cell,
      area = (span / 1000) * (span / 1000)
    const low = Math.max(g.regime.crater_m, 3 * g.cell),
      high = Math.min(span * 0.5, g.world.radius_m * 0.7)
    if (low >= high) return
    // Craters wider than D per square kilometre on old lunar ground.
    const density = (d: number) => 0.0025 * pow(d / 1000, -2)
    const count = Math.min(9000, (density(low) - density(high)) * area * rate * share * 1.7)
    const k = at(g.key, 2, step)
    const many = Math.floor(count + draw(k, 0))
    for (let c = 0; c < many; c++) {
      const q = child(k, c + 1)
      const t = draw(q, 0)
      const d = 1 / Math.sqrt(mix(1 / (low * low), 1 / (high * high), t))
      strike(g, q, d, (draw(q, 1) * 1.2 - 0.1) * span, (draw(q, 2) * 1.2 - 0.1) * span)
    }
  },
}
export function strike(g: Ground, key: Key, d: number, cx: number, cz: number) {
  const { cell, n } = g
  const r = d / 2,
    flat = rise(d / g.regime.bowl_m, 0.7, 2.5)
  const deep = d * mix(0.2, 0.2 * pow(Math.max(1, d / g.regime.bowl_m), -0.7), flat),
    lip = d * 0.036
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
    const p = wrap(g, Math.round((cx + ((a % 3) - 1) * r * 0.7) / cell), Math.round((cz + (Math.floor(a / 3) - 1) * r * 0.7) / cell))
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
      const ragged = 1 + 0.16 * fractal(key, u * 1.7, l / d, v * 1.7, 3) + 0.05 * flat * noise(key, u * 6, 4.4, v * 6)
      const s = l / (r * ragged)
      const p = j * n + i
      const was = top(g, p)
      if (s < 1) {
        let bowl = -deep + (deep + lip) * (flat > 0 ? mix(s * s, rise(s, 0.45, 1), flat) : s * s)
        // Terraces and a rebound in the middle of large ones.
        if (flat > 0) {
          bowl += flat * deep * 0.09 * sin(s * 21 + 3 * noise(key, u * 2, 2, v * 2)) * rise(s, 0.5, 0.7)
          bowl += flat * deep * 0.55 * exp(-s * s * 60) * (0.7 + noise(key, x / d * 9, 1, z / d * 9))
        }
        const to = mix(base, was, s * s * s * 0.8) + bowl
        const cut = was - to
        if (cut > 0) {
          const soft = Math.min(g.loose[p], cut)
          g.loose[p] -= soft
          g.rock[p] -= cut - soft
        } else g.loose[p] -= cut
        // Broken rock falls back into the floor.
        const fill = 0.06 * deep * (1 - s) * (0.6 + 0.4 * noise(key, x / d * 14, 3, z / d * 14))
        g.loose[p] += Math.max(0, fill)
        g.fresh[p] = 1
      } else {
        const rays = 1 + 0.9 * (1 + slant) * noise(key, u * 5 + cos(way), 0.7, v * 5 + sin(way))
        const blanket = lip * pow(s, -3) * Math.max(0.15, s > 1.3 ? rays : 1) * (1 - rise(l, reach * 0.7, reach))
        // Little stays on a body so light that debris escapes.
        g.loose[p] += blanket * mix(0.35, 1, g.regime.fines)
        g.fresh[p] = Math.max(g.fresh[p], 0.8 * pow(s, -2))
      }
    }
}

/** Rock turns into loose ground, slower under a thick cover. */
const weathering: Process = {
  name: 'weathering',
  rate: (_, r) => r.weathers,
  act(g, rate, share) {
    const make = rate * share * g.world.age_my
    for (let i = 0; i < g.rock.length; i++) {
      const b = under(g, i)
      const cover = 0.5 + g.loose[i]
      const d = Math.min((make * exp(-g.loose[i] / 0.7) * (0.4 + b.joint)) / b.hard, 6 / cover)
      g.rock[i] -= d
      g.loose[i] += d * 1.15
      g.fresh[i] *= exp(-share * 3)
    }
  },
}

/** Loose ground creeps down the slope and rounds everything it covers. */
const creep: Process = {
  name: 'creep',
  rate: (_, r) => r.creeps,
  act(g, rate, share) {
    const { n, cell } = g
    const total = rate * 1e6 * share * g.world.age_my
    const rounds = Math.min(24, Math.max(1, Math.ceil(total / (0.2 * cell * cell))))
    const k = Math.min(0.2, total / rounds / (cell * cell))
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
            const flow = Math.min(Math.abs(drop) * k, g.loose[from] * 0.24)
            move[from] -= flow
            move[from === p ? q : p] += flow
          }
        }
      for (let p = 0; p < move.length; p++) g.loose[p] += move[p]
    }
  },
}

/** Walls higher than the rock can carry fall, and loose ground slides until
 * it rests. The same rule makes scree on Earth and 10 km walls on small moons. */
const collapse: Process = {
  name: 'collapse',
  rate: () => 1,
  act(g) {
    const { n, cell } = g
    const rest = g.regime.rest
    for (const stride of [8, 4, 2, 1]) {
      const run = stride * cell
      for (let round = 0; round < (stride === 1 ? 8 : 3); round++) {
        const back = round % 2 === 1
        let moved = 0
        for (let a = 0; a < n * n; a++) {
          const p = back ? n * n - 1 - a : a
          const i = p % n,
            j = (p - i) / n
          for (let e = 0; e < 4; e++) {
            const ii = i + (e === 1 || e === 2 ? stride : e === 3 ? -stride : 0),
              jj = j + (e === 0 ? 0 : stride)
            const q = e === 0 ? (i + stride < n ? p + stride : -1) : ii >= 0 && ii < n && jj < n ? jj * n + ii : -1
            if (q < 0) continue
            const far = e >= 2 ? run * 1.4142135623730951 : run
            const drop = top(g, p) - top(g, q)
            const high = drop > 0 ? p : q,
              low = high === p ? q : p
            const over = Math.abs(drop) - rest * far
            if (over <= 0) continue
            if (g.loose[high] > 0) {
              const slide = Math.min(g.loose[high], over * 0.42)
              g.loose[high] -= slide
              g.loose[low] += slide
              moved += slide
              if (slide > over * 0.3) continue
            }
            const b = under(g, high)
            const wall = g.regime.wall(b.rock) * Math.min(3, 0.35 + b.hard * 0.5) * (1 - 0.55 * b.joint)
            const extra = Math.abs(drop) - rest * far - wall
            if (extra > 0) {
              const fall = Math.min(extra * 0.42, far)
              g.rock[high] -= fall
              g.loose[low] += fall * 1.2
              g.fresh[high] = 1
              moved += fall
            }
          }
        }
        if (moved < n * n * cell * 1e-5) break
      }
    }
  },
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
      if (!done[p]) {
        done[p] = 1
        push(p)
      }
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
        if (h[q] <= h[p]) h[q] = h[p] + 1e-7 * g.cell
        push(q)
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
    g.drain.fill(unit)
    for (let a = N - 1; a >= 0; a--) if (to[order[a]] >= 0) g.drain[to[order[a]]] += g.drain[order[a]]
    const sea = level(g)
    const load = new Float64Array(N)
    const cuts = new Float64Array(N)
    const pond = new Float64Array(N)
    for (let p = 0; p < N; p++) pond[p] = Math.max(sea, filled[p] - top(g, p) > 0.01 ? filled[p] : -Infinity)
    for (let a = 0; a < N; a++) {
      const p = order[a],
        q = to[p]
      if (q < 0 || filled[p] <= sea) continue
      if (pond[p] > top(g, p)) continue
      const step = (p - q) % n === 0 || Math.abs(p - q) === 1 ? cell : cell * 1.4142135623730951
      const b = under(g, p)
      const ease = 1 + 1.6 * rise(g.loose[p], 0.3, 4)
      const F =
        ((1.2 * rate * b.rock.erodes * (1 + b.rock.dissolves) * ease * (0.5 + 1.2 * b.joint)) / b.hard) *
        share *
        g.world.age_my *
        (Math.sqrt(g.drain[p]) / step)
      const h = top(g, p),
        lower = Math.max(sea, top(g, q))
      const next = h > lower ? (h + F * lower) / (1 + F) : h
      const cut = h - next
      cuts[p] = cut
      const soft = Math.min(cut, g.loose[p])
      g.loose[p] -= soft
      g.rock[p] -= cut - soft
    }
    for (let a = N - 1; a >= 0; a--) {
      const p = order[a],
        q = to[p]
      let carried = load[p] + cuts[p]
      const depth = pond[p] - top(g, p)
      if (depth > 0) {
        const settles = Math.min(carried, depth * 0.8)
        g.loose[p] += settles
        g.sand[p] = Math.max(g.sand[p], rise(settles, 0, 2))
        carried -= settles
      } else if (q >= 0) {
        const fall = Math.max(0, top(g, p) - top(g, q)) / cell
        // What a stream can carry goes with its flow and its fall.
        const holds = 1.3e5 * rate * fall * (g.drain[p] / unit) * share
        if (carried > holds) {
          const settles = Math.min((carried - holds) * 0.35, cell * 0.12)
          g.loose[p] += settles
          carried -= settles
        }
      }
      if (q >= 0) load[q] += carried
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
  rate: (w, r) => (r.states.some((s) => s.level_m !== undefined && s.runs > 0.02) && w.air.density_kg_m3 > 0 ? 1 : 0),
  act(g, _, share) {
    const sea = level(g),
      { n, world } = g
    // Height of wind waves: fetch-limited, lower in heavy gravity.
    const u = world.climate.wind_m_s
    const wave = Math.min(8, (0.21 * u * u) / world.gravity_m_s2) * Math.sqrt(Math.min(1, world.air.density_kg_m3 / 1.2))
    for (let round = 0; round < 6; round++)
      for (let p = 0; p < n * n; p++) {
        const i = p % n,
          j = (p - i) / n
        const h = top(g, p),
          off = (h - sea) / (wave * 1.6 + 0.2)
        if (off > 1.4 || off < -2.4) continue
        const strength = exp(-off * off) * 0.5
        let mean = 0
        for (const q of [wrap(g, i + 1, j), wrap(g, i - 1, j), wrap(g, i, j + 1), wrap(g, i, j - 1)]) mean += top(g, q) / 4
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
    const wave = Math.min(g.regime.great_dune_m, n * cell * 0.12)
    if (wave < cell * 5) return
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
        g.sand[to] = Math.max(g.sand[to], Math.min(1, slab / (g.loose[to] + 1e-9) + g.sand[to] * 0.98 + 0.02))
        // Steep faces slip at once.
        for (const [e, f] of [[sx, 0], [0, sz], [-sx, 0], [0, -sz]] as const) {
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
  rate: (w, r) => Math.max(0, ...r.states.map((s) => (s.falls_m_y > 0 ? s.falls_m_y * rise(s.freezes_k + 8 - w.climate.mean_k + w.climate.lapse_k_m * w.relief_m, 0, 14) : 0))),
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
      out[p] = cold * clings * Math.min(holds, 260 * Math.min(1, rate) * (0.2 + rise(-curve(g, i, j, 5), -0.02, 0.05)))
    }
    for (let p = 0; p < n * n; p++) {
      g.ice[p] = out[p]
      const grind = Math.min(6, out[p] * 0.02) * share * Math.min(4, world.age_my)
      const soft = Math.min(g.loose[p], grind)
      g.loose[p] -= soft
      g.rock[p] -= grind - soft
    }
  },
}
/** Above 0 on ridges, below 0 in hollows, as a share of the distance. */
export function curve(g: Ground, i: number, j: number, r: number) {
  const mean =
    (top(g, wrap(g, i + r, j)) + top(g, wrap(g, i - r, j)) + top(g, wrap(g, i, j + r)) + top(g, wrap(g, i, j - r))) / 4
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

export const processes: Process[] = [uplift, faults, impacts, weathering, runoff, ice, shore, creep, collapse, wind]

export function settle(world: World, n: number, cell: number, steps = 12, list = processes) {
  const N = n * n
  const base = regime(world)
  const g: Ground = {
    world,
    regime: { ...base },
    key: root(world.seed),
    n,
    cell,
    rock: new Float64Array(N),
    loose: new Float64Array(N),
    ice: new Float64Array(N),
    pool: new Float64Array(N).fill(-Infinity),
    drain: new Float64Array(N).fill(cell * cell),
    sand: new Float64Array(N),
    fresh: new Float64Array(N),
    bed: { rock: new Uint8Array(N), hard: new Float64Array(N), joint: new Float64Array(N) },
  }
  const k = child(g.key, 21)
  const span = n * cell
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = j * n + i,
        x = (i * cell) / span,
        z = (j * cell) / span
      g.rock[p] = world.relief_m * (0.5 + 0.5 * fractal(k, x * 2.3, 0.4, z * 2.3, 9, 0.47))
      g.loose[p] = world.sand_m * smooth(0.5 + 1.4 * noise(child(k, 2), x * 5, 0.1, z * 5))
      g.sand[p] = world.sand_m > 0 ? 1 : 0
    }
  const active = list.map((p) => ({ p, rate: p.rate(world, g.regime) })).filter((a) => a.rate > 0)
  const times: Record<string, number> = {}
  for (let s = 0; s < steps; s++) {
    survey(g)
    for (const { p, rate } of active) {
      const t = performance.now()
      p.act(g, rate, 1 / steps, s)
      times[p.name] = (times[p.name] ?? 0) + performance.now() - t
    }
  }
  if (active.some((a) => a.p === runoff) || g.regime.states.some((s) => s.runs > 0.02)) {
    const { filled } = routes(g),
      sea = level(g)
    for (let p = 0; p < N; p++) {
      const s = Math.max(sea, filled[p] - top(g, p) > 0.6 ? filled[p] : -Infinity)
      if (s > top(g, p)) g.pool[p] = s
    }
  }
  return { ground: g, active: active.map((a) => ({ name: a.p.name, rate: a.rate })), times }
}
