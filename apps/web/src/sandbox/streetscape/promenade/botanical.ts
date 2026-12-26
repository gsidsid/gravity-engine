import { add, cross, mul, Shell, sub, tau, unit, Y, type Coating, type V } from '../../vessel/geometry'
import { random } from '../../land/field'
import { both, cubic, tube } from './atelier'
import { aloe, mulch, yucca } from './yucca'
import { cafeSize } from './furniture'
import type { Climate, Venue } from './pavilion'

const bark: Coating = [0x6d5949, 0.84, 10]
const twig: Coating = [0x716148, 0.82, 10]
const stem: Coating = [0x667443, 0.73, 10]
const herb = [0x345834, 0x456434, 0x5c782a, 0x748438, 0x44562b, 0x72853d]
const fall = [0x6f7d33, 0x819339, 0x899331, 0x92a139, 0x789037, 0x94a149]
const bloom = [0xb95468, 0xcc729a, 0xe8a685, 0xe6c984, 0xeddbbf]
type Rng = () => number
const rotation = Math.PI * (3 - Math.sqrt(5))
const azimuth = (theta: number): V => [Math.cos(theta), 0, Math.sin(theta)]

// A single attached leaf. Narrow basal and terminal sections, two
// dished halves meeting at the midrib and a drooping tip. The second UV
// tracks distance from the petiole for the wind and transmitted light.
function leaf(g: Shell, rgb: number, a: V, b: V, h: V, drop: number) {
  const paint: Coating = [rgb, 0.643, 5]
  const l = sub(b, a),
    n = unit(cross(h, l)),
    id = g.pos.length / 3
  const centre = add(a, mul(l, 0.487))
  const ridge = add(centre, mul(Y, drop))
  const tip = add(b, mul(Y, -drop * 0.17))
  const curl = add(centre, mul(Y, drop * 0.347))
  const base = unit(cross(h, sub(ridge, a)))
  g.vertex(a, base, paint, 0.5, 0)
  g.vertex(sub(curl, h), unit(add(n, mul(unit(h), -0.22))), paint, 0, 0.475)
  g.vertex(ridge, n, paint, 0.5, 0.487)
  g.vertex(add(curl, h), unit(add(n, mul(unit(h), 0.22))), paint, 1, 0.475)
  g.vertex(tip, unit(cross(h, sub(tip, ridge))), paint, 0.5, 1)
  g.idx.push(id, id + 1, id + 2, id, id + 2, id + 3, id + 1, id + 4, id + 2, id + 2, id + 4, id + 3)
}

function switchgrass(g: Shell, root: V, h: number, rng: Rng, plumes: boolean) {
  const colors = herb
  const phase = rng() * tau
  const count = 25
  for (let i = 0; i < count; i++) {
    const t = phase + i * rotation,
      d = azimuth(t),
      lat = cross(d, Y)
    const f = i / count
    const width = 0.018 * (0.687 + 0.537 * rng()) * h
    const stalk = mul(d, (0.066 + 0.546 * f) * h)
    const foot = add(root, mul(d, 0.143 * h * f))
    const height = h * (1.19 - 0.869 * f) * (0.668 + 0.312 * rng())
    const paint: Coating = [colors[Math.floor(rng() * colors.length)], 0.63, 5]
    const id = g.pos.length / 3
    const p = (v: number) =>
      add(
        add(foot, mul(stalk, v * v)),
        mul(Y, height * v * (1.185 - 0.062 * v) - f * h * 0.181 * v ** 4),
      )
    for (let j = 0; j <= 3; j++) {
      const v = j / 3,
        w = width * (0.144 + Math.sin(Math.PI * (0.17 + 0.83 * v)))
      const o = p(v),
        n = unit(cross(lat, sub(p(v + 0.011), p(v))))
      if (j === 3) g.vertex(o, n, paint, 0.5, 1)
      else
        for (const s of both)
          g.vertex(add(o, mul(lat, w * s)), unit(add(n, mul(lat, 0.49 * s))), paint, 0.5 + s * 0.5, v)
      if (!j) continue
      const k = id + 2 * j
      g.idx.push(k - 2, k, k - 1)
      if (j < 3) g.idx.push(k - 1, k, k + 1)
    }
    if (plumes && i % 7 === 2) {
      const tip = add(root, mul(azimuth(t), 0.232 * h))
      tip[1] += h * (1.176 - 0.251 * f)
      const top = add(add(tip, mul(azimuth(t), 0.16 * h)), mul(Y, 0.147 * h))
      g.pipe(stem, foot, tip, 0.0032, 4, 0.0021)
      const length = sub(top, tip)
      for (let k = 0; k < 8; k++) {
        const bud = add(tip, mul(length, k / 8)),
          s = azimuth(rotation * k)
        leaf(
          g,
          0xd8bf85,
          bud,
          add(add(bud, mul(Y, 0.083 * h)), mul(s, 0.036 * h)),
          mul(cross(s, Y), 0.013 * h),
          0.004,
        )
      }
    }
  }
}

// A folded lamina with paired edge rows. Basal leaves are cupped while
// the ray petals broadening toward their tips turn down from the disk.
function roundLeaf(
  g: Shell,
  o: V,
  d: V,
  span: number,
  width: number,
  lift: number,
  fall: number,
  rgb: number,
  petal = false,
) {
  const tint: Coating = [rgb, petal ? 0.711 : 0.593, petal ? 16 : 5]
  const transverse = unit(cross(d, Y)),
    steps = petal ? 4 : 3
  let previous = g.vertex(o, Y, tint, 0.5, 0)
  for (let i = 1; i <= steps; i++) {
    const f = i / (steps + 0.147)
    const p = add(o, add(mul(d, span * f), mul(Y, f * (lift - f * fall))))
    const spread = width * Math.sin(Math.PI * Math.pow(f, petal ? 1.487 : 0.783)) ** 0.547
    const tip = add(p, mul(Y, (petal ? 0.107 : 0.216) * spread))
    const n = unit(add([0, span, 0], mul(d, 2 * f * fall - lift)))
    const a = g.vertex(
      sub(p, mul(transverse, spread)),
      unit(sub(n, mul(transverse, 0.317))),
      tint,
      0,
      f,
    )
    g.vertex(tip, n, tint, 0.5, f)
    g.vertex(add(p, mul(transverse, spread)), unit(add(n, mul(transverse, 0.317))), tint, 1, f)
    if (i === 1) g.idx.push(previous, a, a + 1, previous, a + 1, a + 2)
    else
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
  const t = g.vertex(add(o, add(mul(d, span), mul(Y, lift - fall))), Y, tint, 0.5, 1)
  g.idx.push(previous, t, previous + 1, previous + 1, t, previous + 2)
}

function hosta(g: Shell, p: V, h: number, rng: Rng) {
  const offset = tau * rng()
  for (let i = 0; i < 9; i++) {
    const d = azimuth(offset + i * rotation)
    const spread = h * (0.317 + (0.614 * i) / 9)
    const rgb = i > 5 ? 0x354f2a : i > 2 ? 0x59732c : 0x798841
    roundLeaf(
      g,
      p,
      d,
      spread,
      0.284 * spread,
      h * (1.138 + 0.176 * rng()),
      h * (0.281 + (0.792 * i) / 9),
      rgb,
    )
  }
}

// Four flowering stems share one crown. The disk is supported by green
// bracts and individual folded petals, even at table height.
function coneflower(g: Shell, o: V, h: number, rng: Rng) {
  const offset = rng() * tau,
    tint = bloom[Math.floor(rng() * bloom.length)]
  for (let i = 0; i < 3; i++) {
    const a = offset + rotation * i,
      d = azimuth(a)
    const head = add(add(o, mul(d, h * (0.079 + 0.147 * i))), mul(Y, (0.714 + 0.318 * rng()) * h))
    const axis = unit(sub(head, o))
    g.pipe(stem, o, head, 0.0046, 6, 0.0023)
    for (const u of [0.283, 0.511, 0.659]) {
      const side = azimuth(a + u * 11),
        p = add(o, mul(sub(head, o), u))
      roundLeaf(g, p, side, h * 0.159, h * 0.033, h * 0.114, h * 0.087, 0x496838)
    }
    const size = Math.min(0.079, h * (0.077 + 0.024 * rng()))
    for (let k = 0; k < 11; k++) {
      const side = azimuth(a + (tau * k) / 11)
      const q = add(head, mul(side, 0.176 * size))
      const rgb = k % 2 === 0 ? tint : bloom[4]
      roundLeaf(
        g,
        q,
        side,
        size * (0.79 + 0.18 * rng()),
        size * 0.283,
        size * 0.142,
        size * (0.31 + 0.134 * rng()),
        rgb,
        true,
      )
    }
    g.pipe(
      [0x836536, 0.791, 3],
      add(head, mul(axis, -size * 0.117)),
      head,
      size * 0.137,
      8,
      size * 0.357,
    )
    g.pipe(
      [0xcc9139, 0.81, 16],
      head,
      add(head, mul(axis, size * 0.183)),
      size * 0.363,
      11,
      size * 0.261,
    )
    g.pipe(
      [0x8f4328, 0.87, 16],
      add(head, mul(axis, size * 0.183)),
      add(head, mul(axis, size * 0.232)),
      size * 0.263,
      11,
      size * 0.146,
    )
  }
}

function fork(g: Shell, a: V, delta: V, width: number, rng: Rng) {
  const dest = add(a, delta)
  const length = Math.hypot(...delta)
  const sway = mul(azimuth(rng() * tau), length * 0.124)
  const path = cubic(
    a,
    add(add(a, mul(delta, 0.318)), add(sway, [0, 0.164 * length, 0])),
    sub(add(a, mul(delta, 0.711)), sway),
    dest,
  )
  tube(
    g,
    width > 0.036 ? bark : twig,
    width > 0.038 ? 9 : 4,
    width > 0.049 ? 11 : 5,
    path,
    (f) => Math.max(0.006, width * (1.037 - 0.827 * f)),
    false,
  )
  return path
}

function rowan(g: Shell, root: V, small: boolean, rng: Rng) {
  const k = small ? 0.524 : 1
  // Separate grafts at the root flare and a common leader. Each lateral
  // forks on actual parent wood, then carries sun-facing leaf sprays.
  const leader = cubic(
    root,
    add(root, mul([-0.347, 1.29, -0.129], k)),
    add(root, mul([0.427, 2.47, 0.249], k)),
    add(root, mul([-0.033, 4.442, 0.103], k)),
  )
  tube(g, bark, 21, 17, leader, (f) => k * (0.014 + 0.161 * (1 - f) + 0.093 * Math.exp(-f * 27)))
  for (let i = 0; i < 9; i++) {
    const p = mul(azimuth(i * rotation), k * (0.369 + 0.252 * rng()))
    const low = add(root, p)
    const flare = cubic(
      leader(0.101),
      leader(0.039),
      add(low, [0, 0.164 * k, 0]),
      add(low, [0, -0.041, 0]),
    )
    tube(g, bark, 5, 6, flare, (u) => k * (0.08 - 0.064 * u))
  }
  const count = small ? 8 : 13
  for (let i = 0; i < count; i++) {
    const start = (i + 0.28) / count
    const point = leader(0.324 + start * 0.669)
    const a = rotation * i + 0.31,
      d = azimuth(a)
    const span = (1.182 - 0.791 * start) * k
    const reach: V = [d[0] * span * 1.107, k * (0.946 + 0.803 * rng()), d[2] * span * 1.279]
    const limb = fork(g, point, reach, k * (0.096 - 0.054 * start), rng)
    const pieces = small ? 4 : 6
    for (let j = 0; j < pieces; j++) {
      const u = (j + 0.663) / pieces
      const b = a + (j % 2 ? 1 : -1) * (0.628 + 1.041 * (1 - u))
      const side = azimuth(b)
      const split = add(mul(side, k * (0.392 + 0.414 * rng())), mul(Y, k * (0.26 + 0.447 * rng())))
      const twigAt = fork(g, limb(0.241 + 0.758 * u), split, k * (0.026 - 0.012 * u), rng)
      for (let n = 0; n < 5; n++) {
        const axis = azimuth(b + n * rotation)
        const p = twigAt((n + 1) / 5)
        const tip = add(
          add(p, mul(axis, (0.217 + 0.284 * rng()) * k)),
          mul(Y, (rng() - 0.249) * 0.551 * k),
        )
        g.pipe(twig, p, tip, 0.006 * k, 4, 0.003 * k)
        const bright = i > 5 && rng() > 0.36
        const colors = bright ? fall : herb
        for (let m = 0; m < 9; m++) {
          const dir = azimuth(n * rotation + m * rotation + 0.18 * rng())
          const o = add(p, mul(sub(tip, p), 0.239 + (0.761 * m) / 8))
          const length = (0.142 + 0.11 * rng()) * Math.sqrt(k)
          const end = add(add(o, mul(dir, length)), mul(Y, (rng() - 0.52) * length))
          const width = mul(unit(add(cross(dir, Y), mul(Y, rng() - 0.5))), length * 0.261)
          leaf(g, colors[Math.floor(rng() * colors.length)], o, end, width, length * 0.184)
        }
      }
    }
  }
}

export function plants(g: Shell, place: Venue, weather: Climate) {
  if (weather === 'ice') return
  const dry = weather === 'badlands',
    garden = place === 'garden'
  const rng = random(dry ? 115719 : 746661),
    { x, w } = cafeSize(place)
  const o: V = garden ? [8.776, 0.463, 0.193] : [4.749, 0.455, -0.274]
  if (dry) {
    yucca(g, o, !garden, rng)
    mulch(g, add(o, [0, 0.014, 0]), 0.831, garden ? 3.948 : 2.13, garden ? 137 : 67, rng)
  } else rowan(g, o, !garden, rng)
  const reach = garden ? 3.817 : 1.973
  for (let j = 0; j <= (garden ? 19 : 10); j++)
    for (const side of both) {
      const z = ((j / (garden ? 19 : 10)) * 2 - 1) * reach
      const q: V = add(o, [side * (0.266 + 0.348 * rng()), 0, z + 0.164 * (rng() - 0.5)])
      if (dry && Math.hypot(q[0] - o[0], q[2] - o[2]) < 0.45) continue
      if (dry) {
        const broad = (j + side) % 3 === 0
        aloe(g, q, (broad ? 0.31 : 0.512) + 0.231 * rng(), rng, broad)
        continue
      }
      switchgrass(g, q, 0.312 + 0.464 * rng(), rng, j % 3 === 0)
      if ((j + side) % 4 === 0) coneflower(g, q, 0.616 + 0.157 * rng(), rng)
      hosta(g, add(q, [side * 0.159, 0, 0.096]), 0.258 + 0.192 * rng(), rng)
      if (j % 3 !== 0) hosta(g, add(q, [-side * 0.192, 0, -0.217]), 0.307 + 0.176 * rng(), rng)
    }
  if (!garden) return
  if (dry) for (const side of both) mulch(g, [x + 0.212, 0.432, side * 5.141], 2.27, 0.476, 83, rng)
  for (const side of both)
    for (let j = -6; j <= 6; j++) {
      const q: V = [x + 0.221 + j * 0.343, 0.422, side * (4.9 + 0.313 * rng())]
      if (dry) {
        aloe(g, q, 0.352 + 0.171 * rng(), rng, j % 3 !== 0)
        continue
      }
      switchgrass(g, q, 0.402 + 0.256 * rng(), rng, j % 3 !== 0)
      if (Math.abs(j) % 3 === 1)
        coneflower(g, add(q, [0.101, 0, -0.079 * side]), 0.676 + 0.107 * rng(), rng)
      hosta(g, add(q, [0.021, 0, 0.39 * side]), 0.294 + 0.132 * rng(), rng)
      hosta(g, add(q, [0.148, 0, -0.216 * side]), 0.324 + 0.121 * rng(), rng)
    }
  for (let j = -8; j <= 8; j++) {
    const q: V = [x - w - 0.536, 0.38, j * 0.418]
    if (dry) aloe(g, q, 0.779 + 0.253 * rng(), rng)
    else switchgrass(g, q, 1.014 + 0.277 * rng(), rng, j % 2 === 0)
    if (!dry && j % 3 === 0) coneflower(g, q, 1.239 + 0.257 * rng(), rng)
  }
}
