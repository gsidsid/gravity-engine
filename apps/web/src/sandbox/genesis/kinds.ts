import { skin } from './bark.ts'
import { falls } from './fall.ts'
import { child, smooth, type P } from './exact.ts'
import { palette } from './grow.ts'
import { edgeOf, leafletOf, outline, wilts } from './leaf.ts'
import { needleOf } from './leafage.ts'
import { field } from './sprigs.ts'
import { natives, organs, spread } from './natives.ts'
import { grain } from '../view/detail.ts'
import { forms } from '../view/forms.ts'

// The table of kinds for shaders: colours and shapes from the genes, by the
// species number of a plant record. Functions of the number only, so near
// plants, branches and distant crowns agree without passing anything along.

/** Narrow crowns whose measured profile can carry the outer branches. */
export const conical = natives.map(s => s.form === 'boughs' && s.leaf === organs.needles && s.genome.apical > .7)

// Keep the decimal values authored by the original shader generator. Its
// decimal strings represented negative zero as zero.
const rounded = (v: number) => {
  if (!Number.isFinite(v)) throw Error('Non-finite plant trait')
  const value = Math.round(v * 1e4) / 1e4
  return value === 0 ? 0 : value
}
// A zoomed-in observer can resolve a plant further off. Keep at least the
// existing view of its own branches. The close grove holds roots to 47 m.
const branchPixels = forms.shrub.forms[0].until
export const plantFrames = 10
// One set of metre limits for slot selection and the four shader intervals.
export const stockLimits = {
  close: 12, fineLimit: 17, distant: 34, bedLimit: 38, reedLimit: 53,
  leavesUntil: forms.herb.forms[0].until,
} as const
export const shrubReach = (species: number, height: number) =>
  Math.min(47, Math.max(16, height * Math.max(1, 2 * spread[species]) *
    Math.max(45, 1 / (branchPixels * grain()))))
const inks = natives.map((s) => palette(s.genome, child(s.key, 998)))
const col = (pick: (i: (typeof inks)[number]) => P) => inks.map(pick)

// Arrays of both vec3f and vec4f have a 16-byte stride in a WGSL uniform.
function speciesTable() {
  const columns = {
    kindLeaf: col(i => i.leaf),
    kindOld: col(i => i.old),
    kindBark: col(i => i.bark),
    kindPetal: col(i => i.petal),
    kindMiddle: col(i => i.middle),
    kindSpine: col(i => i.spine),
    kindSeed: col(i => i.seed),
    // Reach, crown shape, response to wind, tree flag.
    kindForm: natives.map((s, i) => [
      spread[i],
      s.form !== 'boughs' ? -1 : Number(conical[i]),
      s.give,
      s.tree ? 1 : 0,
    ]),
    // Cracking, depth, shedding and banding of mature bark.
    kindRind: natives.map(({ genome: g }) => {
      const { cracked, cork } = skin(g, 0.2)
      return [cracked, Math.min(1, 0.35 + 60 * cork), g.sheds, smooth(g.yields * 2 - 0.5)]
    }),
    // Leaflet width, divisions, lobes and stalk attachment.
    kindCut: natives.map(({ genome: g }) => [
      g.leaflets < 2 ? 0.6 : Math.min(0.92, Math.max(0.3, g.slim * leafletOf(g) * Math.max(3, g.leaflets))),
      g.leaflets < 2 ? g.slim : g.again,
      g.fan > 0.5 && g.leaflets >= 2 ? 0.93 : Math.max(g.cut, g.split),
      g.shield > 0.12 ? 1 : g.thick > 0.3 ? -1 : 0,
    ]),
    kindEdge: natives.map((s) => [...edgeOf(s.genome), 0.3 * s.genome.gloss]),
    kindBlade: natives.map(s => outline(s.genome)),
    // Winter leaf loss, drought sensitivity, width of palm lobes.
    kindTraits: natives.map(({ tree, genome: g }, i) => [
      falls[i] ? 1 : 0, tree ? 0 : wilts(g), Number((g.palm > 0.5 ? Math.max(0.05, g.cut) : 0).toFixed(3)),
    ]),
    // Needle length, lean, count per unit and aspect ratio.
    kindNeedle: natives.map(({ leaf, genome: g }) => leaf === organs.needles
      ? [needleOf(g), g.lean + 0.2, g.tuft > 8 ? 9 : 7.5, g.tuft > 8 ? 0.02 : 0.042].map(v => Number(v.toFixed(4)))
      : [0, 0, 0, 0]),
    // Layers of the foliage and needle atlases, and the frond crown flag.
    kindField: field.map(([a, b], i) => [a, b, natives[i].form === 'fronds' ? 1 : 0]),
    // Fan shape, green stems, width of a leaf bunch and droop.
    kindFar: natives.map(({ leaf, genome: g }) => [
      leaf === organs.fan ? 2 : 1,
      g.swell > 0.5 || g.wood < 0.3 || g.joint > 0.5 ? 1 : 0,
      Number((g.slim * (g.holds < 0.5 ? 2 : 1)).toFixed(4)),
      Number((leaf === organs.needles ? Math.min(0.5, Math.max(0.36, 2.6 * needleOf(g))) : g.weep).toFixed(3)),
    ]),
  }
  const name = 'PlantKinds'
  const data = new Float32Array(Object.keys(columns).length * natives.length * 4)
  let table = 'struct PlantTable {\n', cursor = 0
  for (const [key, rows] of Object.entries(columns)) {
    const width = rows[0].length
    if ((width !== 3 && width !== 4) || rows.length !== natives.length) throw Error('Invalid plant column ' + key)
    table += `  ${key}: array<vec${width}f, ${rows.length}>,\n`
    for (const row of rows) {
      if (row.length !== width) throw Error('Invalid plant row in ' + key)
      for (let i = 0; i < width; i++) data[cursor + i] = rounded(row[i])
      cursor += 4
    }
  }
  return { name, data, wgsl: table + `}\nvar<uniform> ${name}: PlantTable;\n` }
}
export const species = speciesTable()
