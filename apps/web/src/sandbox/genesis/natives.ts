import { clamp } from './exact.ts'
import { founders } from './founders.ts'
import type { Genome } from './genome.ts'

// Every kind of plant that a plant record can name, as a genome. The row is the
// species number in the record, so rows never move: a new kind goes at the end.
// Near plants, distant trees, shaders and planting all read this one table.
const f = founders,
  c = f.conifer,
  b = f.broadleaf
/** What the smallest cards show. */
export const organs = { needles: 0, leaves: 1, frond: 2, fan: 3, strap: 4, none: 5 } as const
/** How the body is built, for those who draw it from afar. `boughs`: one stem
 * and its branches. `fronds`: one stem with long leaves at the top. `stems`:
 * anything else, to be measured on the grown plant. */
export type Form = 'boughs' | 'fronds' | 'stems'
type Row = { id: string; genome: Genome; form: Form; founder: string }
const row = (id: string, genome: Genome, form: Form = 'stems', founder = id): Row => ({ id, genome, form, founder })
/** Twigs are drawn as whole sprays, so branching stops at the second order. */
const tree = (id: keyof typeof founders, change: Partial<Genome> = {}) => row(id, { ...f[id], orders: 2, ...change } as Genome, 'boughs')
const own = (id: keyof typeof founders, form: Form = 'stems') => row(id, f[id] as Genome, form)

const list: Row[] = [
  // Each conifer has its own part of the cold: fir where snow lies deep, larch
  // on dry ground up to where no other tree stands.
  row('spruce', { ...c, warm_k: 277, width_k: 9, leaf_m: 0.016, reach: 0.21, orders: 2, units: 25, whorl: 5.9, fork: 1.75, close: 0.75, up: 0.05, seek: 0.05, weep: 1, ratio: 0.4, flat: 0.75, crowd: 2.2 }, 'boughs', 'conifer'),
  row('fir', { ...c, warm_k: 279, width_k: 8, wet: 0.62, leaf_m: 0.026, reach: 0.145, orders: 2, fork: 1.5, units: 34, weep: 0.2, up: 0.2, flat: 0.85 }, 'boughs', 'conifer'),
  row('larch', { ...c, warm_k: 273, width_k: 10, wet: 0.36, shade: 0.35, leaf_m: 0.03, reach: 0.185, orders: 2, units: 25, whorl: 3.6, crowd: 1.4, bare: 0.12, weep: 0.6, kink: 0.12 }, 'boughs', 'conifer'),
  row('aspen', { ...b, yields: 0.9, leaf_m: 0.06, reach: 0.27, orders: 2, units: 19, whorl: 1.8, bare: 0.32, slim: 0.46, crowd: 2.3, fork: 0.95, kink: 0.24 }, 'boughs', 'broadleaf'),
  // Planted before there were genomes, and still drawn by their own shapes.
  row('juniper', { ...f.shrub, orders: 2 }, 'stems', 'shrub'),
  row('sagebrush', { ...f.shrub, orders: 2 }, 'stems', 'shrub'),
  row('scrub', { ...f.shrub, orders: 2 }, 'stems', 'shrub'),
  row('sedge', f.reed, 'stems', 'reed'),
  // Grown kinds
  tree('maple', { reach: 0.5, fork: 1.2, close: 0.6, up: 0.14, seek: 0.24, kink: 0.32, apical: 0.2, middle: 0.4, whorl: 2, ratio: 0.58, bare: 0.17 }),
  tree('oak'),
  tree('birch'),
  tree('willow'),
  tree('pine'),
  tree('thorntree'),
  tree('bottletree'),
  own('palm', 'fronds'),
  own('fanpalm', 'fronds'),
  own('treefern', 'fronds'),
  own('dragon'),
  own('bamboo'),
  own('column'),
  row('shrub', { ...f.shrub, orders: 2 }),
  own('heath'),
  own('reed'),
  own('cattail'),
  own('horsetail'),
  own('swordfern'),
  own('bracken'),
  own('agave'),
  own('stonecrop'),
  own('daisy'),
  own('umbel'),
  own('lupin'),
  own('lotus'),
  own('pitcher'),
  own('barrel'),
  own('pricklypear'),
  own('cholla'),
  own('lantern'),
  own('methanereed'),
  own('buttercup'),
  own('cranesbill'),
  own('bellflower'),
  own('poppy'),
  own('saltbush'),
  own('needlegrass'),
  own('bogmyrtle'),
  own('flag'),
  own('cottongrass'),
  own('cushion'),
  own('moss'),
  own('reindeerlichen'),
  own('dwarfwillow'),
  tree('kapok'),
  own('wormwood'),
  own('dogrose'),
  own('ginger'),
  own('taro'),
  own('rattan'),
  own('banana'),
  own('heliconia'),
  tree('shadewood'),
  tree('cypress'),
  tree('alder'),
  tree('mangrove'),
]
/** Rows from here on are grown and coloured from their genes alone. */
export const grown = 8
function organ(r: Row) {
  const g = r.genome
  if (r.founder === 'conifer' || g.slim < 0.02 && r.form === 'boughs') return organs.needles
  if (r.form === 'boughs') return organs.leaves
  if (g.leaves < 0.12) return organs.none
  if (g.leaflets >= 2) return g.fan > 0.5 ? organs.fan : organs.frond
  return g.palm > 0.5 ? organs.fan : organs.strap
}
/** How far leaves reach beyond the stems that carry them, and so the crown. */
const crown = (g: Genome, form: Form) => (form === 'boughs' ? 0.93 * g.reach : clamp(g.reach * (g.orders >= 0.5 ? 1 : 0) + (0.8 * g.leaf_m) / g.height_m, 0.04, 6))
export const natives = list.map((r, i) => ({
  ...r,
  key: [0x9e37 + i, 0x79b9 * (i + 1)] as const,
  /** What its leaves are, see `organs`. */
  leaf: organ(r) as number,
  /** Tall enough to be seen as a tree from afar. */
  tree: r.genome.height_m >= 4.5,
  /** How far it gives way to wind: 0 stiff as stone, 1 as a tree. */
  give: r.genome.swell > 0.5 ? 0 : r.genome.thick > 0.3 ? 0.1 : 1,
}))
/** Radius of an average crown as a share of its height. */
export const spread: readonly number[] = natives.map((s, i) => [0.165, 0.145, 0.185, 0.25][i] ?? crown(s.genome, s.form))
/** The shared shape that stands in for a kind: 0 to 3 a tree, 5 a shrub. */
export const like = (species: number) =>
  species < grown ? Math.min(5, species) : natives[species].tree ? (natives[species].leaf === organs.needles ? 0 : 3) : 5
/** Kinds with a body of their own, near by and as a tree from afar. */
export const wooded = (species: number, height: number) => (species < grown ? species < 4 && height >= 4.5 : natives[species].tree)
/** How far off a plant is still drawn from its own shape. */
export const seen = (species: number, height: number) =>
  wooded(species, height) ? 47 : clamp(45 * height * Math.max(1, 2 * spread[species]), 16, 47)
