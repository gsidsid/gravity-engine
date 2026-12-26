import { add, cross, mul, Shell, sub, tau, unit, Y, type Coating, type V } from '../../vessel/geometry'
import { cubic, tube } from './atelier'
type Rand = () => number
type Axis = (v: number) => V
const golden = Math.PI * (3 - Math.sqrt(5))
const bark: Coating = [0x81664a, 0.807, 10]
const sheath: Coating = [0x806041, 0.79, 10]
const stem: Coating = [0x989358, 0.711, 10]
const petal: Coating = [0xe3daae, 0.67, 16]
const fresh = [0x698564, 0x566f56, 0x4d6a52, 0x5f7a61, 0x607c6b]
const dry = [0xc58f59, 0x9b7046, 0x855c3a, 0xad8655]
const pale = [0x94a773, 0xa6ab6d, 0x899965]
const radial = (angle: number): V => [Math.cos(angle), 0, Math.sin(angle)]

// The blade twists about the midrib as it unfurls. Old distal leaves
// hang down the frond skirt. Only the youngest leaves are erect.
function blade(
  g: Shell,
  start: V,
  side: V,
  length: number,
  width: number,
  theta: number,
  age: number,
  rgb: number,
) {
  const tint: Coating = [rgb, 0.556, 15]
  const old = age > 0.685
  let previous = 0
  const axis = add(mul(side, Math.sin(theta)), mul(Y, Math.cos(theta)))
  const lateral = cross(side, Y)
  const crown = unit(cross(lateral, axis))
  const steps = old ? 6 : 4
  for (let i = 0; i <= steps; i++) {
    const v = i / steps
    const drift = mul(Y, -length * v * v * (0.113 + 0.227 * age))
    const taper = old ? 1 - 0.42 * v : 0.941 + 0.059 * v
    const center = add(
      add(start, mul(axis, length * v)),
      add(drift, mul(side, length * v * Math.sin(theta) * (taper - 1))),
    )
    if (i === steps) {
      const tip = g.vertex(center, crown, tint, 0.5, 1)
      g.idx.push(previous, tip, previous + 1, previous + 1, tip, previous + 2)
    } else {
      const s = width * (1 - v ** 1.37) * (0.917 + 0.152 * Math.sin(v * Math.PI))
      const edge = mul(add(lateral, mul(crown, 0.303 * v)), s)
      const a = g.vertex(sub(center, edge), unit(sub(crown, mul(lateral, 0.457))), tint, 0, v)
      g.vertex(add(center, mul(crown, 0.427 * s)), crown, tint, 0.5, v)
      g.vertex(add(center, edge), unit(add(crown, mul(lateral, 0.457))), tint, 1, v)
      if (i)
        g.idx.push(
          previous,
          a,
          a + 1,
          previous,
          a + 1,
          previous + 1,
          previous + 1,
          a + 1,
          a + 2,
          previous + 1,
          a + 2,
          previous + 2,
        )
      previous = a
    }
  }
}

function panicle(g: Shell, start: V, k: number, rng: Rand) {
  const bloom = cubic(
    start,
    add(start, [0, k * 0.55, k * 0.19]),
    add(start, [0, k * 0.86, k * 0.071]),
    add(start, [0, k * 1.1, 0]),
  )
  tube(g, stem, 8, 7, bloom, (v) => k * (0.023 - 0.017 * v))
  for (let j = 0; j < 11; j++) {
    const a = j / 11,
      p = bloom(0.56 + a * 0.398),
      d = radial(j * golden)
    const bud = add(p, mul(add(mul(d, 0.29 - 0.213 * a), mul(Y, 0.123)), k))
    g.pipe(stem, p, bud, k * 0.007, 5, k * 0.005)
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.27) / 5,
        origin = add(p, mul(sub(bud, p), t))
      const droop = add(
        origin,
        mul(add(mul(radial(golden * i), 0.031), mul(Y, -0.031 - rng() * 0.02)), k),
      )
      g.pipe(stem, origin, droop, k * 0.003, 4)
      g.pipe(petal, droop, add(droop, [0, -0.042 * k, 0]), 0.013 * k, 6, 0.026 * k)
      g.pipe(
        petal,
        add(droop, [0, -0.041 * k, 0]),
        add(droop, [0, -0.064 * k, 0]),
        0.026 * k,
        6,
        0.017 * k,
      )
    }
  }
}

function crown(g: Shell, top: V, k: number, rng: Rand, flower = false) {
  const phase = tau * rng()
  const count = 89
  for (let i = 0; i < count; i++) {
    const age = (i + rng() * 0.628) / count
    const dir = radial(phase + i * golden)
    const colors = age > 0.697 ? dry : age > 0.193 ? fresh : pale
    const rgb = colors[Math.floor(rng() * colors.length)]
    const start = add(top, mul(add(mul(Y, -age * 0.178), mul(dir, 0.048 * age)), k))
    const angle = 0.047 + 2.463 * age + 0.049 * rng()
    const size = k * (0.59 + 0.172 * rng()) * (0.876 + 0.099 * Math.sin(age * Math.PI))
    blade(g, start, dir, size, k * (0.024 + 0.017 * rng()), angle, age, rgb)
  }
  if (flower) panicle(g, top, k, rng)
}

// The leaf bases remain attached along the path of each limb. A fork
// begins on the parent centreline and bends up towards the light.
function scales(g: Shell, path: Axis, r: number, k: number, rng: Rand) {
  for (let j = 0; j < 68; j++) {
    const f = 0.029 + (0.974 * j) / 68
    const root = path(f)
    const t = j * golden
    const dir = radial(t)
    const shoulder = add(root, mul(dir, k * r * (0.976 - 0.407 * f)))
    const cut = add(shoulder, mul(Y, (0.061 + 0.037 * rng()) * k))
    g.pipe(
      j % 3 ? sheath : bark,
      add(root, mul(dir, k * r * 0.33)),
      cut,
      k * r * 0.224,
      5,
      k * r * 0.291,
    )
  }
}

export function yucca(g: Shell, root: V, small: boolean, rng: Rand) {
  const k = small ? 0.617 : 1
  const point = (x: number, y: number, z: number) => add(root, mul([x, y, z], k))
  const trunk = cubic(
    root,
    point(-0.118, 1.42, 0.08),
    point(0.212, 1.81, -0.124),
    point(0.139, 2.97, -0.37),
  )
  tube(g, bark, 18, 15, trunk, (u) => k * (0.147 - 0.069 * u + 0.086 * Math.exp(-24 * u)))
  scales(g, trunk, 0.147, k, rng)
  crown(g, trunk(1), k, rng, !small)
  const graft = (f: number, d: V, h: number, z: number, w: number) => {
    const start = trunk(f)
    const tip = point(d[0], h, z)
    const path = cubic(start, add(start, mul(d, 0.716 * k)), add(tip, [0, -0.639 * k, 0.04 * k]), tip)
    tube(g, bark, 11, 11, path, (v) => w * k * (1.047 - 0.539 * v))
    scales(g, path, w, k, rng)
    crown(g, tip, k * 0.839, rng)
  }
  graft(0.354, [0.184, 0.45, 1.291], 2.061, 1.021, 0.103)
  graft(0.543, [-0.68, 0.271, -0.734], 2.077, -0.849, 0.081)
  if (!small) graft(0.212, [0.506, 0.243, -0.149], 1.182, -0.196, 0.093)
}

// A succulent stores water in the blade itself. Give every rosette a
// curled, waxy lip, two shoulders, a shallow channel and a convex back.
// Younger leaves draw in around the heart, outer leaves return to the
// ground. Each of the four edges meets along the same closed surface.
export function aloe(g: Shell, root: V, size: number, rng: Rand, compact = false) {
  const count = compact ? 12 : 16
  const shade = compact ? [0x739081, 0x778d74, 0x657964] : fresh
  const angle = rng() * tau
  for (let j = 0; j < count; j++) {
    const f = (j + 0.19) / count
    const theta = angle + golden * j
    const reach = size * (0.041 + 0.656 * f) * (0.879 + 0.188 * rng())
    const lift = size * (1.067 - 0.631 * f) * (0.823 + 0.211 * rng())
    const width = size * (compact ? 0.108 : 0.075) * (0.893 + 0.158 * rng())
    const d = radial(theta),
      lat = unit(cross(d, Y))
    const body: Coating = [shade[Math.floor(rng() * shade.length)], 0.468, 15]
    const p = (u: number) => {
      const h = lift * u * (1.135 - 0.476 * f * u * u)
      const r = reach * (0.094 + 0.64 * u + 0.36 * u * u)
      return add(add(root, mul(d, r)), mul(Y, h))
    }
    let previous = 0
    for (let i = 0; i <= 6; i++) {
      const u = i / 6
      const mid = p(u),
        tangent = unit(sub(p(u + 0.001), p(u - 0.001)))
      const normal = unit(cross(lat, tangent))
      if (i === 6) {
        const tip = g.vertex(mid, tangent, body, 0.5, 1)
        for (let a = 0; a < 4; a++) g.idx.push(previous + a, tip, previous + ((a + 1) % 4))
        continue
      }
      const w = width * (0.53 + 0.47 * Math.sin(Math.PI * (0.136 + 0.864 * u))) * (1 - 0.72 * u * u)
      const curl = 0.354 + 0.258 * u
      const c = add(mid, mul(normal, w * curl))
      const right = add(c, mul(lat, w)),
        left = sub(c, mul(lat, w))
      const base = g.vertex(left, unit(add(normal, lat)), body, 0, u)
      g.vertex(mid, normal, body, 0.5, u)
      g.vertex(right, unit(sub(normal, lat)), body, 1, u)
      g.vertex(sub(mid, mul(normal, 0.468 * w)), mul(normal, -1), body, 0.5, u)
      if (i)
        for (let a = 0; a < 4; a++) {
          const b = (a + 1) % 4
          g.idx.push(previous + a, base + a, base + b, previous + a, base + b, previous + b)
        }
      previous = base
    }
  }
}

// Mineral mulch reduces water loss and keeps gravel below the planter
// rim. A weathered facet catches the light towards the upper edge.
export function mulch(g: Shell, o: V, w: number, l: number, count: number, rng: Rand) {
  const glints = [0xb48159, 0x976849, 0xc89362, 0x8f846f, 0x93816a]
  for (let i = 0; i < count; i++) {
    const a = rng() * tau
    const r = 0.017 + 0.064 * rng() ** 2
    const p = add(o, [(rng() * 2 - 1) * (w - r), 0.004, (rng() * 2 - 1) * (l - r)])
    const finish: Coating = [glints[i % glints.length], 0.854, 11]
    let previous = 0
    for (let n = 0; n < 3; n++) {
      const radial = n === 0 ? 0.91 : n === 1 ? 1 : 0.417
      const y = r * (n === 0 ? -0.143 : n === 1 ? 0.341 : 0.638)
      const base = g.pos.length / 3
      for (let m = 0; m < 7; m++) {
        const edge = a + (tau * m) / 7
        const x = Math.cos(edge),
          z = Math.sin(edge)
        const point: V = [
          r * x * radial * (0.946 + 0.091 * rng()),
          y + r * (rng() - 0.5) * 0.143,
          r * z * radial * 0.793,
        ]
        g.vertex(add(p, point), unit([x, n * 1.1, z]), finish)
        if (n) {
          const j = (m + 1) % 7
          g.idx.push(previous + m, base + m, base + j, previous + m, base + j, previous + j)
        }
      }
      previous = base
    }
    for (let j = 1; j < 6; j++) g.idx.push(previous, previous + j, previous + j + 1)
  }
}
