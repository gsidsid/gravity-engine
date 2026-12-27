import { add, mul, cross, along, sub, unit, type Coating, type V } from '../../../../vessel/geometry'
import { metal } from '../../../../port/metalwork'
import { type District, bronze, Y, X, Z, warm } from '../../../commons/district'
import { branchlet, limb } from './limbs'

export const climate = (d: District) => (d.dry ? 'badlands' : d.ice ? 'ice' : 'alpine')

export const pine = metal.grit(0x4c7345)
export const olive = metal.grit(0xa3ad5b)
export const sage = metal.grit(0x88a278)
export const russet = metal.grit(0xb77b47)
export const leaves = [
  pine,
  metal.grit(0x64873d),
  sage,
  metal.grit(0x72944a),
  olive,
  metal.grit(0x507746),
]

function dye(rgb: number, k: number, pale: number) {
  const r = Math.min(255, (rgb >> 16) * k + pale)
  const g = Math.min(255, ((rgb >> 8) & 255) * k + pale)
  const b = Math.min(255, (rgb & 255) * k + 0.38 * pale)
  return (r << 16) | (g << 8) | b
}

// Double-sided lamina. Grades 0, 1 and 2 have one, two or three pairs
// of shoulders respectively. The root and tip meet. A fraction of a mm
// of cuticle separates the skins between them. UVs run across the blade
// (midrib .5) and from stalk to tip for the port's leaf transmission.
export function leaf(
  d: District,
  base: V,
  theta: number,
  reach: number,
  rise: number,
  spread: number,
  bend: number,
  finish: Coating,
  grade = 1,
) {
  const { t } = d
  const c = Math.cos(theta),
    s = Math.sin(theta)
  const hand = reach < 0 ? -1 : 1
  const length = Math.max(0.0001, Math.abs(reach))
  const strain = Math.sin(theta * 3.18 + rise * 8.4)
  const stations =
    grade <= 0
      ? [0, 0.424 + 0.094 * strain, 1]
      : grade === 1
        ? [0, 0.264 + 0.046 * strain, 0.647 + 0.049 * strain, 1]
        : [0, 0.188 + 0.021 * strain, 0.446 + 0.038 * strain, 0.758 + 0.031 * strain, 1]
  const start = t.pos.length / 3
  const pitch = (a: number, b: number, h: number) => Math.atan2(rise + 4 * h * (1 - a - b), length)
  const last = stations.length - 1
  for (let j = 0; j <= last; j++) {
    const a = stations[j]
    const edge = j !== last && j !== 0
    const extent = grade <= 0 ? 1 : Math.pow(Math.sin(Math.PI * a), 0.51) * (1.086 - 0.199 * a)
    for (let sign = edge ? -1 : 0; sign <= 1; sign += 2) {
      const v = edge ? sign * Math.min(1, extent * (0.952 + 0.048 * sign * strain)) : 0
      const cross = v * 0.34 + 0.123 * strain * (a - 0.43)
      const arch = a * (1 - a) * 4
      const surface = 0.785 + a * 0.276 + v * 0.052 * strain
      for (let side = 0; side < 2; side++) {
        const cut = side ? Math.min(0.00042, spread * 0.018) : 0
        const q = v * (spread - cut)
        const lift = 0.97 * bend - Math.min(Math.abs(bend) * 0.024, cut)
        const turn =
          j === 0
            ? pitch(a, stations[1], lift)
            : j === last
              ? pitch(stations[j - 1], a, lift)
              : 0.5 * (pitch(stations[j - 1], a, lift) + pitch(a, stations[j + 1], lift))
        const tilt = -hand * Math.sin(turn),
          up = Math.cos(turn)
        const n = unit([c * tilt - s * cross, up, s * tilt + c * cross])
        const height = rise * a + arch * lift
        const p: V = [
          base[0] + reach * a * c - q * s,
          base[1] + height,
          base[2] + reach * a * s + q * c,
        ]
        const color = dye(finish[0], surface * (side ? 0.977 : 1), a * 11 + side * 9)
        t.vertex(p, side ? [-n[0], -n[1], -n[2]] : n, [color, 0.532, 74], -6.5 - v * 0.5, -58 - a)
      }
    }
  }
  for (let j = 0; j < 2 * (last - 1); j++) {
    const flip = (j % 2 === 0) === hand < 0
    const a = start + 2 * (flip ? j + 1 : j),
      b = start + 2 * (flip ? j : j + 1),
      c = start + 2 * (j + 2)
    t.idx.push(a, b, c, b + 1, a + 1, c + 1)
  }
}

// The young standards fit the reading bays. The hearth has enough room
// to open two scaffold branches into a wide, low canopy. Each lateral
// starts at a real station of the leader and ends in a cluster of shoots.
type Scaffold = [fork: number, elbow: V, end: V]
const standard: Scaffold[] = [
  [2, [-0.38, 0.99, 0.12], [-0.51, 1.51, 0.28]],
  [2, [0.19, 0.95, -0.33], [0.45, 1.69, -0.39]],
  [3, [0.27, 1.58, 0.37], [0.35, 1.92, 0.45]],
]
const spreading: Scaffold[] = [
  [2, [-0.31, 0.83, -0.16], [-0.61, 1.32, -0.05]],
  [2, [0.39, 0.85, 0.12], [0.57, 1.24, 0.29]],
  [3, [0.11, 1.35, -0.26], [0.28, 1.67, -0.51]],
  [3, [-0.21, 1.39, 0.42], [-0.18, 1.61, 0.57]],
  [3, [-0.32, 1.56, -0.09], [-0.41, 1.86, -0.31]],
]

export function grove(d: District, x: number, z: number, second = false) {
  const { t, fine, dry, ice } = d
  const base: V = [x, 0, z]
  const n = fine ? 13 : 6
  const r = second ? 0.78 : 1
  if (fine) {
    t.turn(
      d.clay,
      base,
      [
        [-0.002, 0.392 * r],
        [0.123, 0.413 * r],
        [0.607, 0.621 * r],
        [0.679, 0.591 * r],
        [0.679, 0.524 * r],
        [0.662, 0.514 * r],
      ],
      n,
      [Y, Z, X],
    )
    t.turn(
      soil,
      base,
      [
        [0.674, 0.53 * r],
        [0.674, 0],
      ],
      n,
      [Y, Z, X],
    )
  } else
    t.turn(
      d.clay,
      base,
      [
        [-0.002, 0.397 * r],
        [0.675, 0.611 * r],
        [0.675, 0],
      ],
      n,
      [Y, Z, X],
    )
  if (fine) {
    t.turn(
      bronze,
      base,
      [
        [0.564, 0.588 * r],
        [0.59, 0.639 * r],
        [0.645, 0.636 * r],
        [0.664, 0.595 * r],
      ],
      n,
      [Y, Z, X],
    )
    t.turn(
      warm,
      base,
      [
        [0.576, 0.606 * r],
        [0.576, 0.631 * r],
      ],
      n,
      [Y, Z, X],
    )
  }

  const phase = 0.713 + d.role * 0.535 + d.edition * 1.203 + (second ? 2.713 : 0)
  const theme = climate(d)
  const wood = ice ? briar : dry ? cork : heartwood
  // Prune the acacia across the wind. The ascending tip of the cedar
  // sheds snow above a succession of wider lower branches.
  const site = ([u, h, v]: V): V => {
    const breadth = r * (ice ? 1.03 - 0.161 * h : dry ? 1.054 : 1)
    const y = dry && h > 0.661 ? 0.661 + (h - 0.661) * 0.796 : h
    return [
      x + breadth * (Math.cos(phase) * u - Math.sin(phase) * v),
      0.61 + y * r,
      z + breadth * (Math.cos(phase) * v + Math.sin(phase) * u),
    ]
  }
  const leader = [
    site([0, 0, 0]),
    site([-0.038, 0.269, 0.022]),
    site([0.067, 0.661, -0.043]),
    site([-0.029, 1.178, 0.056]),
    site(second ? [-0.136, 2.034, -0.091] : [0.192, 1.974, -0.035]),
  ]
  const girth = second ? 0.107 : 0.149
  if (fine) {
    limb(d.g, theme, leader, [girth, 0.091 * r, 0.078 * r, 0.044 * r, 0.012 * r], second ? 6 : 7, phase)
    // Buttress roots arch from the first collar into the growing medium.
    // Leave the flutes visible between clumps of the undertree planting.
    for (let i = 0; i < (second ? 3 : 4); i++) {
      const a = phase + 1.619 * i + 0.227 * Math.sin(4.13 * i)
      const knee = out(leader[0], a, 0.164 * r, 0.118)
      const foot = out(leader[0], a + 0.24, (0.302 + 0.062 * Math.cos(a)) * r, 0.028)
      stem(d, wood, [leader[1], knee, foot], [0.046 * r, 0.039 * r, 0], 4)
    }
    for (let j = 0; j < 9; j++) {
      const th = phase + j * 2.39996
      const p = out([x, 0.669, z], th, (0.307 + 0.071 * Math.sin(j * 1.24)) * r, 0)
      const end = out(p, th, 0.16 * r, 0.125 + 0.091 * Math.cos(j * 1.72))
      branchlet(d.g, theme, p, end, 0.083 * r, 0.762 * Math.cos(th), 1 + (j % 3), 0.044)
      if (j % 3 === 1) leaf(d, p, th + 0.82, 0.193 * r, 0.032, 0.026, 0.112, shade(d, j), 0)
    }
  } else {
    stem(d, wood, [leader[0], leader[2], leader[3], leader[4]], [girth, 0.079 * r, 0.052 * r, 0], 3)
  }
  for (const [i, [fork, bend, end]] of (second ? standard : spreading).entries()) {
    const from = leader[fork]
    const tip = site(end)
    const radius = (fork === 2 ? 0.052 : 0.032) * r
    if (fine) {
      const elbow = site(bend)
      limb(d.g, theme, [from, elbow, tip], [radius, radius * 0.66, 0.01 * r], 4, phase + 9.71 * i)
      // Shade shoots on the underside are rooted on the curved elbow,
      // not on the straight chord between the fork and its tip.
      const a = phase + Math.atan2(bend[2], bend[0])
      for (const hand of [-1, 1])
        branchlet(
          d.g,
          theme,
          elbow,
          out(elbow, a + hand, 0.32 * r, hand * 0.128 * r),
          0.096 * r,
          hand * 0.741,
          i % 2,
          0.034 * r,
        )
    } else twig(d, wood, from, tip, radius)
    spray(d, tip, phase + 2.392 * i, r, fork === 2 ? 1 : 2, second ? 2 : 4)
  }
  spray(d, leader[4], phase + 1.684, r, 3, 4)
}

const heartwood = metal.grit(0x675041)
const soil = metal.grit(0x382e27)
const cork = metal.grit(0x897565)
const briar = metal.grit(0x645249)
const growth = metal.grit(0x69723d)
const dryLeaves = [0x737845, 0x949457, 0x7f895c, 0xaeaa66, 0x959a66, 0x879965].map(metal.grit)
const coldLeaves = [0x557f65, 0x628c70, 0x67836b, 0x708966, 0x7c9267, 0x608164].map(metal.grit)
export function shade(d: District, key: number) {
  return (d.dry ? dryLeaves : d.ice ? coldLeaves : leaves)[key % 6]
}

const out = ([x, y, z]: V, a: number, r: number, h: number): V => [
  x + Math.cos(a) * r,
  y + h,
  z + Math.sin(a) * r,
]
export const mix = ([x, y, z]: V, b: V, t: number): V => [
  x + (b[0] - x) * t,
  y + (b[1] - y) * t,
  z + (b[2] - z) * t,
]

// Joined cambium rings. Adjacent sections share one bevel at the bend
// so neither wood nor bark ends in a sawn-off cylinder at a fork.
export function stem(d: District, wood: Coating, path: V[], radii: number[], sides: number) {
  const last = path.length - 1
  const ref = along(path[0], path[last])[2]
  const ring = (j: number) => {
    const axis = unit(sub(path[Math.min(j + 1, last)], path[Math.max(0, j - 1)]))
    const tangent = unit(cross(ref, axis))
    const bitangent = cross(axis, tangent)
    return Array.from({ length: sides }, (_, k) => {
      const angle = (k * Math.PI * 2) / sides
      const n = add(mul(tangent, Math.cos(angle)), mul(bitangent, Math.sin(angle)))
      return { p: add(path[j], mul(n, radii[j])), n }
    })
  }
  let start = ring(0)
  if (d.fine)
    d.t.face(
      start.map((p) => p.p),
      wood,
      sub(path[0], path[1]),
    )
  for (let j = 1; j <= last; j++) {
    const end = ring(j)
    for (let k = 0; k < sides; k++) {
      const l = (k + 1) % sides
      const a = start[k],
        b = start[l],
        c = end[l],
        e = end[k]
      const outward = add(a.n, b.n)
      if (!radii[j]) d.t.face([a.p, b.p, c.p], wood, outward, [a.n, b.n, unit(outward)])
      else d.t.face([a.p, b.p, c.p, e.p], wood, outward, [a.n, b.n, c.n, e.n])
    }
    start = end
  }
}

// The collar of a shoot can overhang a very slender parent spur.
// Close it with a single triangular face on the reverse.
export function twig(d: District, m: Coating, a: V, b: V, r: number) {
  const axes = along(a, b)
  d.t.turn(
    m,
    a,
    [
      [0, r],
      [Math.hypot(...sub(b, a)), 0],
    ],
    3,
    axes,
  )
  if (d.fine) {
    const ring = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((theta) =>
      add(a, add(mul(axes[1], Math.cos(theta) * r), mul(axes[2], Math.sin(theta) * r))),
    )
    d.t.face(ring, m, mul(axes[0], -1))
  }
}

// Form a terminal rosette around each cut. Retain its longest reaches at
// mid distance. At arm's length those same reaches divide into several
// shorter, folded sprays with a darker shade side.
function spray(d: District, root: V, phase: number, scale: number, light: number, keep: number) {
  const { fine, dry, ice } = d
  const theme = climate(d)
  const apex = light === 3
  const shoots = fine ? (apex ? 7 : 6) : keep
  for (let j = 0; j < shoots; j++) {
    const a = phase + 2.4 * j
    const tilt = Math.cos(a * 1.421 + j)
    const young = j === 0
    const lift = young ? 0.401 : 0.287 * tilt + (dry ? 0.107 : ice ? -0.059 : 0.067)
    const rise = scale * lift * (dry ? 0.711 : 1)
    const reach =
      scale * (young ? 0.267 : 0.533 + 0.081 * Math.sin(2.317 * a)) * (ice ? (apex ? 0.57 : 0.84) : 1)
    const roll = tilt * 0.978 + 0.216 * Math.cos(a * 3.12)
    const level = light + (young ? 2 : tilt > 0.39 ? 1 : tilt < -0.56 ? -1 : 0)
    const tip = out(root, a, reach, rise)
    if (!fine) {
      branchlet(d.g, theme, root, tip, (young ? 0.219 : 0.315) * scale, roll, level, 0)
      continue
    }
    const node = out(root, a + 0.227, reach * 0.371, rise * 0.479 + 0.043 * scale)
    twig(d, growth, root, node, 0.011 * scale)
    branchlet(d.g, theme, node, tip, 0.144 * scale, roll, level, 0.052 * scale)
    for (const hand of [-1, 1]) {
      const turn = a + hand * (0.691 + 0.261 * Math.sin(a + hand))
      const h = 0.206 * Math.sin(2.341 * a + hand) + (ice ? -0.113 : dry ? 0.056 : 0.018)
      const lateral = out(node, turn, scale * (0.284 + 0.031 * tilt), scale * h)
      branchlet(
        d.g,
        theme,
        node,
        lateral,
        0.121 * scale,
        roll + 1.314 * hand,
        Math.max(0, level - (hand < 0 ? 1 : 0)),
        hand < 0 ? 0.034 * scale : 0,
      )
    }
  }
}

// A short woody central runner bears opposite pairs. Keep the clippings
// under the next shelf and their root points behind the irrigation pipe.
export function cuttings(d: District, root: V, phase: number, h: number, n: number) {
  const theme = climate(d)
  for (let i = 0; i < n; i++) {
    const a = phase + 2.39996 * i
    const reach = 0.108 + 0.031 * Math.sin(a)
    const height = h * (0.891 + 0.199 * Math.sin(a * 2.4))
    const tip = out(root, a, reach, height * 0.734)
    const end = out(tip, a + 0.216, d.dry ? 0.099 : 0.081, 0.073 + height * 0.308)
    const bud = 3 + ((i + Math.floor(Math.abs(phase))) % 3)
    if (!d.fine) {
      branchlet(d.g, theme, root, end, 0.169, 0.823 * Math.sin(a), bud - 1, 0)
      continue
    }
    twig(d, growth, root, tip, 0.009)
    branchlet(d.g, theme, tip, end, 0.076, Math.sin(phase + i), bud, 0.021)
    for (const hand of [-1, 1]) {
      const theta = a + hand * (1.357 + 0.257 * Math.cos(phase + i * 2.1))
      const node = mix(root, tip, hand < 0 ? 0.282 : 0.641)
      const spread = (d.dry ? 0.181 : 0.157) + 0.021 * Math.cos(theta * 1.81)
      const rise = height * (d.ice ? 0.473 : d.dry ? 0.286 : 0.361)
      branchlet(
        d.g,
        theme,
        node,
        out(node, theta, spread, rise),
        d.ice ? 0.061 : 0.083,
        hand * 0.732,
        hand < 0 ? bud - 3 : bud - 2,
        hand < 0 ? 0 : 0.032,
      )
    }
  }
}

// Three stems share a water line inside the narrow throat of a vase.
export function bouquet(d: District, x: number, z: number) {
  const petal = metal.grit(d.ice ? 0xe4e6cf : d.dry ? 0xe8bd68 : 0xe5b7a1)
  const throat: V = [x, 1.098, z]
  stem(d, growth, [[x, 0.859, z], throat, [x, 1.17, z]], [0.014, 0.011, 0], 4)
  for (let k = 0; k < 3; k++) {
    const a = k * 2.397 + d.role * 0.933
    const bud = out(throat, a, 0.108 + 0.048 * Math.sin(a), 0.335 + 0.089 * Math.cos(a))
    twig(d, growth, throat, bud, 0.009)
    for (let j = 0; j < 4; j++) {
      const tip = mix(throat, bud, 0.211 + 0.171 * j)
      leaf(
        d,
        tip,
        a + (j % 2 ? -1 : 1) * 1.224,
        0.113,
        0.046 + 0.061 * Math.sin(j + a),
        0.033,
        0.041,
        shade(d, j + k),
      )
    }
    for (let j = 0; j < 5; j++)
      leaf(d, bud, a + j * 1.257, 0.032, 0.022 + 0.011 * Math.sin(a + j), 0.014, 0.001, petal, 0)
  }
}
