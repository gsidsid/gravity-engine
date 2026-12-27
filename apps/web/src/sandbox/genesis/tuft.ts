import { add, cross, unit, type P } from './exact.ts'
import { natives, organs, spread } from './natives.ts'
import { sheet, shows } from './quads.ts'

// The height on the record is that of the root stock. A fern's fronds,
// a daisy's flower stalks and a cattail's blades can exceed it many times.
// Median measurements of the seven 60-quad stock plants, in root heights.
// Height, radius, leaf area / diagonal² and flower radius / diagonal.
// The test next to this file checks these against the actual growing code.
const measured: Record<string, number[]> = {
  shrub: [1.016, 0.531, 1.162, 0],
  heath: [1.012, 0.671, 0.4, 0.13],
  reed: [1.037, 0.355, 0.147, 0],
  cattail: [21.442, 11.061, 0.046, 0],
  horsetail: [0.89, 0.365, 0.081, 0],
  swordfern: [9.07, 9.554, 2.549, 0],
  bracken: [13.977, 15.43, 2.367, 0],
  agave: [4.927, 4.356, 1.276, 0],
  stonecrop: [3.099, 1.349, 0.426, 0.115],
  daisy: [9.195, 2.859, 0.145, 0.105],
  umbel: [1.159, 0.494, 0.307, 0.073],
  lupin: [1.272, 0.552, 0.666, 0.143],
  lotus: [14.84, 11.838, 0.93, 0.053],
  pitcher: [10.5, 4.735, 0.2, 0.052],
  barrel: [1.181, 0.728, 3.298, 0.092],
  pricklypear: [2.038, 1.098, 0.597, 0.151],
  cholla: [1.096, 0.418, 0.217, 0.031],
  methanereed: [1.096, 0.613, 0.153, 0.022],
  buttercup: [1.937, 1.604, 1.896, 0.103],
  cranesbill: [1.585, 1.592, 1.779, 0.115],
  bellflower: [1.152, 0.393, 0.1, 0.123],
  poppy: [4.658, 1.533, 0.67, 0.077],
  saltbush: [0.997, 0.585, 0.319, 0.011],
  needlegrass: [6.509, 6.333, 0.046, 0],
  bogmyrtle: [1.12, 0.516, 0.823, 0],
  flag: [9.713, 6.041, 0.197, 0.059],
  cottongrass: [8.771, 5.844, 0.096, 0.058],
  cushion: [1.249, 2.286, 0.063, 0.083],
  moss: [1.132, 3.352, 0.059, 0],
  reindeerlichen: [1.631, 3.285, 3.618, 0],
  dwarfwillow: [1.154, 1.626, 0.223, 0.027],
  wormwood: [1.05, 0.449, 0.573, 0],
  dogrose: [0.919, 0.511, 0.239, 0.043],
  ginger: [1.074, 0.563, 0.34, 0],
  taro: [6.606, 6.376, 0.831, 0],
  rattan: [7.203, 8.69, 2.401, 0],
  banana: [1.32, 0.841, 0.712, 0],
  heliconia: [1.48, 0.815, 0.497, 0.166],
}
export const profiles = natives.map(({ id }, i) => measured[id] ?? [1, spread[i], 0.4, 0])
export const tuftQuads = 12
export const sproutQuads = 4

/** An immediate three-dimensional tuft, sharing the grown plant's pigment,
 * leaf cuts, flower formula, air, snow and terrain contact. */
export function tuft(species: number, close = false, quads = tuftQuads) {
  const { genome: g, leaf, id } = natives[species]
  const [height, radius, density, bloom] = profiles[species]
  const length = Math.hypot(height, radius), out = sheet(quads, 1, 0)
  const ribbon = (a: P, b: P, side: P, half: number, kind: number, count = 0, width = 0) => {
    const normal = unit(cross(side, add(b, a, -1)))
    const key = (species * 719 + out.quads() * 4349) & 65535
    out.put(add(a, side, -half), normal, kind, 0.86, 0, 0, key, count, width)
    out.put(add(a, side, half), normal, kind, 0.86, 1, 0, key, count, width)
    out.put(add(b, side, half), normal, kind, 1, 1, 1, key, count, width)
    out.put(add(b, side, -half), normal, kind, 1, 0, 1, key, count, width)
  }
  const plume = id === 'reed' || id === 'cattail'
  if (bloom || plume) {
    // The smallest shape keeps a real stalk, one flower or seed head and
    // two leaves at the original spread, even when viewed from above.
    for (const turn of quads === sproutQuads ? [0] : [0, 2.4]) {
      const x = Math.cos(turn), z = Math.sin(turn), side: P = [-z, 0, x]
      const tip: P = [radius * x * 0.39, height * (turn ? 0.83 : 1), radius * z * 0.39]
      ribbon([0, 0, 0], tip, side, length * (plume ? 0.003 : 0.005), shows.flesh)
      if (plume) ribbon([tip[0], tip[1] * 0.82, tip[2]], tip, side, length * 0.018, shows.seed, 1)
      else {
        const along: P = [0.8 * x, 0.6, 0.8 * z], r = length * bloom * (id === 'daisy' ? 0.55 : 0.85)
        ribbon(add(tip, along, -r), add(tip, along, r), side, r, shows.flower, g.petals, 0.3 * g.disc + 0.12)
      }
    }
  }
  const blades = out.left(), kind = leaf === organs.frond ? shows.frond : leaf === organs.fan ? shows.fan : shows.strap
  // Width lost to the leaf outline and the smaller number of overlapping
  // blades. Estimate projected area after the same cutouts as the live form.
  // Fine plants have more blades than the coarse variants, particularly
  // fans and stands of cattails. Widen the same blades during the approach.
  const coverage = id === 'reed' ? (close ? 0.76 : 0.48)
    : id === 'cattail' ? (close ? 3.05 : 0.62)
    : id === 'daisy' ? (close ? 2.45 : 1.6)
    : id === 'pitcher' || g.mat > 0.15 ? (close ? 2.3 : 1.5)
    : id === 'swordfern' || density > 0.7 && kind === shows.strap ? 1
    : kind === shows.fan ? (close ? 3.3 : 1.25)
    : close ? 1.55 : 1.22
  const half = Math.min(radius * (close ? 0.77 : 0.5), length * density * coverage * 0.72 / blades)
  for (let i = 0; i < blades; i++) {
    const turn = i * g.spiral, x = Math.cos(turn), z = Math.sin(turn)
    const t = i / (blades - 1), span = radius * (1 - 0.84 * t)
    const high = height * (0.32 + 0.68 * t) * (bloom ? 0.64 : 1)
    ribbon([0, 0, 0], [span * x, high, span * z], [-z, 0, x], half,
      kind, kind === shows.frond ? Math.max(3, g.leaflets / 2) : 0, 2 * half / Math.hypot(high, span))
  }
  return out.data
}
