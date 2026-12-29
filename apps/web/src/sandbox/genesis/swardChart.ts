import { child, type P } from './exact.ts'
import { traitAt, type Genome, type Species } from './genome.ts'
import { leafColour } from './grow.ts'
import type { Turf } from './sward.ts'

/** Nearby geometry needs the complete plant. For the chart of a 128 m
 * square, 64 neighbourhoods each need only colour and five grass traits. */
type Blade = Pick<Genome, 'turned' | 'stems' | 'height_m' | 'slim' | 'leaf_m'>
type Herb = { fresh: P }
type Grass = Herb & Blade
type Cell = { grass: (i: number) => Grass, herb: (i: number) => Herb, moss: (i: number) => Herb }

function leaves(s: Species) {
  const key = child(s.key, 999), shade = child(s.key, 998)
  const dark = traitAt(s, key, 'dark'), green = traitAt(s, key, 'green'), hairy = traitAt(s, key, 'hairy')
  const pigment = s.genome.pigment
  return (x: number, z: number) =>
    leafColour({ dark: dark(x, z), green: green(x, z), hairy: hairy(x, z), pigment }, shade)
}
function blades(s: Species) {
  const key = child(s.key, 999), fresh = leaves(s)
  const turn = traitAt(s, key, 'turned'), stems = traitAt(s, key, 'stems')
  const high = traitAt(s, key, 'height_m'), slim = traitAt(s, key, 'slim'), long = traitAt(s, key, 'leaf_m')
  return (x: number, z: number): Grass => ({
    fresh: fresh(x, z), turned: turn(x, z), stems: stems(x, z),
    height_m: high(x, z), slim: slim(x, z), leaf_m: long(x, z),
  })
}

const charts = new WeakMap<Turf, ReturnType<typeof chart>>()
function chart(t: Turf) {
  const growers = t.grasses.map(blades), herbs = t.herbs.map(leaves), mosses = t.mosses.map(leaves)
  const cells = new Map<number, Cell>()
  return (x: number, z: number) => {
    const i = Math.floor(x / 16), j = Math.floor(z / 16)
    const key = i * 4194304 + j
    let cell = cells.get(key)
    if (!cell) {
      // Retain nearby species across interleaved chart sizes without
      // flushing the entire neighbourhood on each eviction.
      if (cells.size >= 1024) cells.delete(cells.keys().next().value!)
      const u = (i + 0.5) * 16, v = (j + 0.5) * 16
      const blades: Grass[] = [], flowers: Herb[] = [], cushions: Herb[] = []
      cell = {
        grass: (k) => blades[k] ??= growers[k](u, v),
        herb: (k) => flowers[k] ??= { fresh: herbs[k](u, v) },
        moss: (k) => cushions[k] ??= { fresh: mosses[k](u, v) },
      }
      cells.set(key, cell)
    }
    return cell
  }
}

export function chartAt(t: Turf, x: number, z: number) {
  let tiles = charts.get(t)
  if (!tiles) charts.set(t, tiles = chart(t))
  return tiles(x, z)
}
