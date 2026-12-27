import { type Coating, type V, add, along, mul, sub, tau, unit } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { stem } from '../../../citykit/civic/botany'
import { radial } from '../../../citykit/civic/fabrication'
import { tint } from '../../../citykit/civic/joinery'
import { noise } from '../../../citykit/civic/wear'
import { leaf } from '../../roofline/setback/living/foliage'
import type { Yard } from './yard'

// Fork index on the leader, shoulder, crooked elbow, terminal and spread.
// These are pruning decisions. The low branches leave headroom on the walk,
// the longer southern limbs shelter seats. The lodge tree reaches close
// to the dining room with enough clearance for the projecting eave.
type Bough = [number, V, V, V, number]
type Tree = { leader: V[]; boughs: Bough[]; top: number }
const arbor: Tree = {
  leader: [
    [0, 0.23, 0],
    [-0.13, 1.31, 0.09],
    [0.18, 2.22, -0.05],
    [0.07, 3.29, -0.19],
    [0.57, 4.37, 0.18],
    [0.38, 5.62, 0.37],
    [0.61, 6.84, 0.71],
  ],
  boughs: [
    [2, [-0.8, 2.93, 0.42], [-1.98, 3.26, 0.67], [-2.43, 4.47, 1.06], 1.75],
    [2, [0.99, 2.7, -0.42], [1.95, 3.14, -1.24], [2.69, 4.13, -1.49], 1.63],
    [3, [0.17, 3.71, 1.05], [-0.25, 4.62, 1.65], [0.19, 4.9, 2.75], 1.72],
    [3, [-0.81, 4.31, -0.83], [-1.17, 4.54, -1.83], [-1.72, 5.47, -2.22], 1.76],
    [4, [1.69, 4.61, 0.37], [2.12, 5.44, 1.31], [2.53, 5.68, 1.63], 1.81],
    [4, [1.09, 5.09, -1.04], [0.88, 5.71, -1.59], [1.11, 6.28, -2.04], 1.54],
    [5, [-0.58, 5.84, 0.24], [-1.34, 6.29, 0.77], [-1.72, 6.48, 0.39], 1.61],
  ],
  top: 1.68,
}
const lodge: Tree = {
  leader: [
    [0, 0.265, 0],
    [0.174, 1.48, 0.091],
    [0.11, 2.46, -0.24],
    [-0.55, 3.76, -0.26],
    [-0.48, 5.58, -0.46],
    [-1.11, 7.01, 0.1],
    [-1.65, 8.28, -0.18],
  ],
  boughs: [
    [2, [1.13, 2.96, 0.34], [2.25, 3.32, 0.48], [3.45, 4.33, 0.9], 1.93],
    [2, [-1.22, 3.05, 0.37], [-1.91, 4.06, 1.79], [-3.26, 4.84, 2.1], 2.19],
    [3, [-1.52, 4.81, -0.97], [-2.74, 5.12, -1.99], [-3.11, 5.89, -2.51], 1.96],
    [3, [-0.47, 4.67, 1.31], [0.23, 5.18, 2.22], [0.17, 6.16, 3.31], 2.37],
    [3, [0.78, 4.93, -0.87], [1.63, 5.6, -2.19], [1.37, 6.45, -2.99], 1.94],
    [4, [1.01, 5.96, 0.12], [1.75, 6.9, 0.47], [2.63, 7.54, 0.12], 2.11],
    [5, [-1.03, 7.61, -1.17], [-0.36, 7.9, -1.94], [-0.11, 8.02, -2.38], 1.71],
  ],
  top: 2.16,
}
export const treeCentre = (s: Yard): V => (s.lodge ? [4.96, 0, -1.28] : [-2.19, 0, -0.38])
const bark = { alpine: metal.grit(0x594538), badlands: metal.grit(0x76553c), ice: metal.grit(0x554743) }
const greens = {
  alpine: [0x293e2a, 0x3d5a37, 0x516c3b, 0x60823f, 0x7f9849, 0x98a758],
  badlands: [0x46442d, 0x556038, 0x6a743e, 0x848749, 0x999659, 0xafa369],
  ice: [0x203533, 0x2b4843, 0x37615a, 0x4d7467, 0x608174, 0x8ba492],
}
const foliage = (s: Yard, n: number): Coating => [greens[s.theme][n], 0.532, 74]

// The shadowed core of each spray sits inside its individual leaves. Break
// up the margin with deep notches, shade the inward-facing leaf undersides,
// and keep late sun transmitting through the exposed leaves at the rim.
function spray(s: Yard, at: V, scale: number, key: number, light: number) {
  const { g, d, fine, mid, ice, dry } = s
  const n = fine ? 14 : 6
  const rise = scale * (ice ? 0.87 : dry ? 0.36 : 0.64)
  const fall = scale * (ice ? 0.36 : dry ? 0.28 : 0.49)
  const head = add(at, radial(key, 0.18 * scale, rise))
  const foot = add(at, radial(key + 2, 0.21 * scale, -fall))
  const vertex = (p: V, normal: V, k: number) => g.vertex(p, normal, foliage(s, k), -6.8, -58.5)
  const upper = vertex(head, [0, 1, 0], light + 2)
  const lower = vertex(foot, [0, -1, 0], 0)
  const rim: number[] = []
  const shade = light + 1
  for (let i = 0; i < n; i++) {
    const a = key + (tau * i) / n
    const r =
      scale *
      ((fine ? 0.664 : mid ? 0.842 : 0.853) + 0.224 * noise(a * 93) + (fine && i % 2 ? 0.158 : 0))
    const y = (noise(a * 71) - 0.53) * rise * 0.59 - (ice ? 0.135 * r : 0)
    const p = add(at, radial(a, r, y))
    rim.push(vertex(p, unit(radial(a, 1, y / scale)), shade - (noise(8 * a) < 0.61 ? 1 : 0)))
    if (!fine) continue
    // Separate shoots project beyond the silhouette, including some below
    // the crown. The tips droop on cedar and spread on the desert umbrella.
    const theta = Math.PI * 0.5 - a
    const reach = 0.25 + noise(6.47 * a) * 0.083
    for (let j = 0; j < 3; j++) {
      const b = theta + (j - 1) * 1.07
      const l = reach * scale * (0.62 + 0.504 * noise(b * 11))
      const q = add(p, mul(sub(at, p), 0.126))
      const h = l * (noise(38 * b) * 1.49 - (ice ? 0.98 : dry ? 0.62 : 0.77))
      leaf(
        d,
        q,
        b,
        l,
        h,
        l * (ice ? 0.186 : dry ? 0.243 : 0.344),
        l * (0.19 + 0.29 * noise(19 * b)),
        foliage(s, shade + (h > 0.02 ? 1 : 0)),
        0,
      )
    }
    if (i % 3 === 0) {
      const up = i % 2 === 0
      const anchor = up ? head : foot
      const q = add(anchor, mul(sub(p, anchor), 0.25))
      const h = (anchor[1] - q[1]) * (0.52 + 0.41 * noise(19 * a))
      leaf(
        d,
        q,
        theta + 0.47,
        scale * 0.347,
        h,
        scale * (ice ? 0.052 : dry ? 0.076 : 0.102),
        scale * 0.052,
        foliage(s, up ? light + 2 : light),
        0,
      )
    }
  }
  for (let i = 0; i < n; i++) {
    const l = rim[i],
      r = rim[(i + 1) % n]
    g.idx.push(upper, r, l, lower, l, r)
  }
}

function crown(s: Yard, at: V, r: number, seed: number) {
  if (!s.mid) {
    spray(s, at, r, seed, 2)
    return
  }
  for (let i = 0; i < 6; i++) {
    const a = seed + (tau * i) / 5
    const tip = i === 5
    const p = add(
      at,
      radial(
        a,
        tip ? 0.08 * r : r * (0.44 + 0.116 * noise(73 * a)),
        r * (tip ? (s.dry ? 0.17 : 0.31) : 0.29 * noise(12 * a) - 0.205),
      ),
    )
    if (s.fine) {
      const elbow = add(at, radial(a + 0.28, tip ? 0.05 * r : r * 0.29, (p[1] - at[1]) * 0.46 - 0.07))
      stem(s, [at, elbow, p], [0.038, 0.024, 0.011], bark[s.theme], a * 27, 4)
    }
    spray(
      s,
      p,
      r * (tip ? 0.603 : 0.49 + 0.118 * noise(61 * a)),
      37.4 * a,
      tip ? 3 : 1 + Math.round(noise(11 * a)),
    )
  }
}

export function canopy(s: Yard) {
  const { g, fine, mid, theme } = s
  const tree = s.lodge ? lodge : arbor
  const wood = bark[theme]
  const root = treeCentre(s)
  // Badlands pollards keep a low table crown. On ice a narrower spire
  // carries the snow, with lower boughs spreading farther than the top.
  const site = ([x, y, z]: V): V => {
    const k = s.ice ? 1.16 - 0.087 * y : 1
    return add(root, [k * x, s.dry && y > 3 ? 3 + (y - 3) * 0.65 : y, k * z])
  }
  const leader = tree.leader.map(site)
  const radii = s.lodge
    ? [0.93, 0.58, 0.482, 0.364, 0.289, 0.195, 0.068]
    : [0.8, 0.47, 0.39, 0.337, 0.242, 0.158, 0.057]
  if (mid) stem(s, leader, radii, wood, 42, fine ? 19 : 7, 0.124)
  else
    stem(
      s,
      [leader[0], leader[2], leader[4], leader[6]],
      [radii[0], radii[2], radii[4], radii[6]],
      wood,
      42,
      4,
    )
  if (fine) {
    for (let i = 0; i < 9; i++) {
      const a = (tau * (i + 0.382 * noise(97 * i))) / 9
      const r = radii[0]
      const foot = add(root, radial(a, r * 1.56, 0.309))
      const knee = add(root, radial(a - 0.152, r * 0.916, 0.56))
      const start = add(leader[1], radial(a + 0.24, r * 0.32, 0.217))
      stem(
        s,
        [start, knee, foot],
        [0.167, 0.199, 0.044],
        tint(wood, 0.736 + noise(a) * 0.413),
        i * 74,
        7,
        0.148,
      )
    }
  }
  for (const [i, [index, a, b, p, reach]] of tree.boughs.entries()) {
    const tip = site(p)
    const start =
      mid || index % 2 === 0 ? leader[index] : mul(add(leader[index - 1], leader[index + 1]), 0.5)
    const r = (i < 3 ? 0.216 : 0.155) * (s.lodge ? 1.17 : 1)
    if (mid)
      stem(
        s,
        [start, site(a), site(b), tip],
        [r, r * 0.741, r * 0.418, 0.049],
        wood,
        19 * i,
        fine ? 9 : 4,
      )
    else
      g.turn(
        wood,
        start,
        [
          [0, r],
          [Math.hypot(...sub(tip, start)), 0.07],
        ],
        3,
        along(start, tip),
      )
    crown(s, tip, reach * (s.ice ? 1.16 - 0.083 * p[1] : 1), 1.32 + 2.4 * i)
  }
  crown(s, leader[6], tree.top * (s.ice ? 0.574 : 1), 0.371)
}
