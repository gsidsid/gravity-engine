import { type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { noise } from '../../../citykit/civic/wear'
import { stem, twig } from '../../roofline/setback/living/foliage'
import { branchlet, limb } from '../../roofline/setback/living/limbs'
import type { Root } from './plans'
import { type Site, soil } from './bank'

type Scaffold = [fork: number, shoulder: V, knuckle: V, radius: number]
type Pollard = { girth: number; leader: V[]; crown: number; scaffold: Scaffold[] }

// Heights are surveyed from the promenade. A single shorter cut at the
// walk avoids the backs and the lamps. The other leaders climb above
// the kerb before reaching out over the seats.
const trees: Record<Root[2], Pollard> = {
  pleach: {
    girth: 0.194,
    crown: 0.784,
    leader: [
      [0.04, 1.104, 0.069],
      [-0.129, 1.585, -0.064],
      [0.141, 2.094, -0.108],
      [0.102, 2.745, 0.184],
    ],
    scaffold: [
      [2, [-0.742, 1.801, 0.117], [-0.969, 2.096, 0.077], 0.821],
      [2, [0.302, 1.767, -0.548], [0.53, 2.223, -0.684], 0.733],
      [3, [0.456, 2.245, 0.238], [0.96, 2.357, 0.562], 0.791],
      [3, [-0.216, 2.413, -0.354], [-0.537, 2.606, -0.48], 0.756],
    ],
  },
  parasol: {
    girth: 0.339,
    crown: 1.18,
    leader: [
      [-0.098, 1.614, 0.082],
      [0.181, 2.346, -0.091],
      [-0.252, 3.147, 0.045],
      [-0.203, 4.131, 0.436],
    ],
    scaffold: [
      [2, [-1.022, 2.598, 0.642], [-1.826, 3.316, 1.122], 1.296],
      [2, [1.395, 2.684, 0.491], [1.849, 3.397, 1.186], 1.346],
      [3, [-0.307, 3.367, -1.233], [-1.379, 3.732, -1.484], 1.267],
      [3, [0.939, 3.529, -0.629], [1.211, 3.956, -1.248], 1.173],
    ],
  },
  fork: {
    girth: 0.267,
    crown: 1.13,
    leader: [
      [0.12, 1.471, -0.087],
      [-0.213, 2.031, 0.078],
      [0.027, 2.941, -0.286],
      [0.514, 4.023, -0.125],
    ],
    scaffold: [
      [2, [-0.582, 2.331, -0.921], [-1.494, 2.892, -1.019], 1.223],
      [2, [0.492, 2.482, 0.864], [1.782, 3.115, 1.383], 1.171],
      [3, [0.367, 3.016, -1.025], [1.293, 3.349, -1.27], 1.287],
      [3, [-0.872, 3.474, 0.322], [-1.076, 3.774, 1.293], 1.161],
    ],
  },
  sail: {
    girth: 0.479,
    crown: 1.597,
    leader: [
      [-0.251, 1.662, -0.196],
      [0.228, 2.703, -0.37],
      [0.539, 4.081, 0.111],
      [1.287, 5.59, 0.396],
    ],
    scaffold: [
      [2, [-1.496, 3.172, 0.804], [-2.569, 3.863, 1.171], 1.746],
      [2, [1.439, 3.179, 1.292], [2.102, 3.897, 2.316], 1.727],
      [3, [-0.851, 4.388, -0.576], [-1.766, 4.836, -1.497], 1.779],
      [3, [1.546, 4.157, -1.432], [2.367, 4.626, -2.047], 1.763],
    ],
  },
  fan: {
    girth: 0.406,
    crown: 1.506,
    leader: [
      [0.183, 1.346, 0.061],
      [0.302, 2.666, 0.332],
      [-0.471, 3.637, -0.14],
      [-0.571, 5.021, 0.336],
    ],
    scaffold: [
      [2, [-0.661, 2.876, 1.105], [-1.813, 3.547, 1.974], 1.715],
      [2, [1.404, 3.322, -0.551], [2.432, 3.859, -1.079], 1.634],
      [3, [-1.941, 3.847, -0.64], [-2.71, 4.475, -1.649], 1.815],
      [3, [0.563, 4.027, 1.083], [1.797, 4.481, 1.705], 1.587],
    ],
  },
}

const wood = { alpine: metal.grit(0x584439), badlands: metal.grit(0x735747), ice: metal.grit(0x493d3a) }
const shoot = metal.grit(0x584837)
export const bud = ([x, y, z]: V, angle: number, reach: number, rise: number): V => [
  x + reach * Math.cos(angle),
  y + rise,
  z + reach * Math.sin(angle),
]

// The open fork is visible at all three distances. The points that
// carry the leafy lengths of new wood follow the same light gradient.
function flush(s: Site, root: V, r: number, angle: number, top: boolean) {
  const { fine, mid, w, d, theme, ice, dry } = s
  const count = !mid ? (ice ? 2 : 3) : fine ? 6 : 5
  for (let j = 0; j < count; j++) {
    const a = angle + 2.39996 * j
    const lift = noise(16.74 * a)
    const rise = (lift - 0.37) * (dry ? 0.54 : 0.884) - (ice && !top ? 0.193 : 0)
    const reach = 0.886 + 0.128 * noise(12.501 * a) - 0.132 * Math.abs(rise)
    const light = Math.min(5, Math.floor(2.132 * lift) + (top ? 2 : 1))
    if (!mid) {
      const tip = bud(root, a, r * reach, r * rise)
      branchlet(w, theme, root, tip, r * 0.482, a * 0.541, light, 0)
      continue
    }
    const shoulder = bud(root, a + 0.128, r * reach * 0.42, r * rise * 0.63)
    twig(d, wood[theme], root, shoulder, 0.037 * r)
    const n = fine ? (ice ? 4 : 6) : 4
    for (let i = 0; i < n; i++) {
      const theta = a + i * 2.401
      const t = noise(theta * 73)
      const dir = i === 0 ? a : theta
      const k = r * (i === 0 ? 0.629 : 0.443 + 0.17 * t)
      const high =
        i === 0
          ? r * rise * 0.37
          : k * ((lift + t - 1.01) * (dry ? 0.457 : 0.618) - (ice ? 0.37 : 0.022))
      const tip = bud(shoulder, dir, k, high)
      const face = (noise(37 * theta + 0.3) - 0.5) * 2.733
      const luma = Math.min(5, light + (i === 0 ? 1 : i % 2 === 1 ? -1 : 0))
      if (!fine) {
        branchlet(w, theme, shoulder, tip, k * 0.517, face, luma, 0)
        continue
      }
      const joint = bud(shoulder, dir - 0.136, 0.401 * k, high * 0.425 + 0.041 * r)
      twig(d, shoot, shoulder, joint, k * 0.018)
      branchlet(w, theme, joint, tip, k * 0.208, face, luma, k * 0.096)
      for (const hand of [-1, 1]) {
        const b = dir + hand * (0.714 + 0.281 * noise(theta))
        const droop = ice ? 0.396 : dry ? 0.083 : 0.176
        const h = k * (0.282 * Math.sin(theta + hand) - droop)
        const end = bud(joint, b, k * (0.472 + 0.093 * t), h)
        branchlet(
          w,
          theme,
          joint,
          end,
          k * 0.19,
          face + 1.163 * hand,
          Math.max(0, luma - 1),
          hand === 1 ? 0.076 * k : 0,
        )
      }
    }
  }
}

export function pollard(s: Site, [x, z, key]: Root) {
  const { w, d, theme, mid, fine, ice, dry } = s
  const p = trees[key]
  const old = p.girth
  const root: V = [x, soil - 0.094, z]
  // Raised shelter behind the polar beds protects dwarf cedars.
  // Above its lip the prevailing wind draws the new wood downwind.
  const grow = ([u, y, v]: V): V => {
    const t = Math.max(0, (y - 1.381) / (p.leader[3][1] - 1.381))
    if (ice) return [x + u * (0.814 - 0.181 * t) - 0.331 * t, soil + (y - soil) * 0.751, z + 0.693 * v]
    return [x + u, dry ? y - 0.38 * Math.max(0, y - p.leader[1][1]) : y, z + v]
  }
  // Bury the uphill side of the diagonal cut as well as its centre.
  const leader: V[] = [[x, root[1] - 0.43 * old, z], ...p.leader.map(grow)]
  const seed = 3 * x + 52.11
  if (fine) {
    limb(w, theme, leader, [1.247 * old, old, 0.742 * old, 0.458 * old, 0.126 * old], 9, seed)
    const around = key === 'pleach' ? 5 : 7
    for (let i = 0; i < around; i++) {
      const a = seed + 2.39996 * i
      const b = bud(root, a, 1.474 * old, 0.119 + 0.277 * old)
      const end = bud(root, a + 0.153, (1.914 + 0.506 * noise(17 * a)) * old, 0.051)
      stem(d, wood[theme], [leader[1], b, end], [0.423 * old, 0.269 * old, 0], 5)
    }
  } else if (mid) stem(d, wood[theme], leader, [old * 1.16, old, 0.73 * old, 0.439 * old, 0], 5)
  else stem(d, wood[theme], [root, leader[2], leader[4]], [old, 0.769 * old, 0], 3)
  for (const [i, [fork, elbow, end, r]] of p.scaffold.entries()) {
    const tip = grow(end)
    const start = !mid && fork === 3 ? leader[2] : leader[fork]
    const radius = old * (fork === 2 ? 0.463 : 0.338)
    if (fine)
      limb(
        w,
        theme,
        [start, grow(elbow), tip],
        [radius, radius * 0.693, radius * 0.223],
        6,
        seed + i * 8.43,
      )
    else if (mid) stem(d, wood[theme], [start, grow(elbow), tip], [radius, radius * 0.617, 0], 3)
    else twig(d, wood[theme], start, tip, radius)
    flush(s, tip, r * (ice ? 0.671 : 1), 2.401 * i + seed, false)
  }
  flush(s, leader[4], p.crown * (ice ? 0.617 : 1), seed + 1.281, true)
}
