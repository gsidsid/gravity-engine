import { founders } from './founders.ts'
import type { Genome } from './genome.ts'

// The trees the first world already plants, written as genomes. The index is
// the species number in its plant records. A new species is a new entry.
const c = founders.conifer,
  b = founders.broadleaf
const list: { id: string; genome: Genome; leaf: 0 | 1 }[] = [
  { id: 'spruce', leaf: 0, genome: { ...c, leaf_m: 0.02, reach: 0.165, orders: 2, up: 0.1, weep: 0.42 } },
  { id: 'fir', leaf: 0, genome: { ...c, leaf_m: 0.026, reach: 0.145, orders: 2, fork: 1.5, units: 34, weep: 0.2, up: 0.2, flat: 0.85 } },
  { id: 'larch', leaf: 0, genome: { ...c, leaf_m: 0.03, reach: 0.185, orders: 2, units: 25, whorl: 3.6, crowd: 1.4, bare: 0.12, weep: 0.6, kink: 0.12 } },
  { id: 'aspen', leaf: 1, genome: { ...b, leaf_m: 0.06, reach: 0.27, orders: 2, units: 19, whorl: 1.8, bare: 0.32, slim: 0.46, crowd: 2.3, fork: 0.95, kink: 0.24 } },
]
export const natives = list.map((s, i) => ({ ...s, key: [0x9e37 + i, 0x79b9 * (i + 1)] as const, founder: i < 3 ? 'conifer' : 'broadleaf' }))
/** Radius of an average crown as a share of its height. */
export const spread = [0.165, 0.145, 0.185, 0.25] as const
