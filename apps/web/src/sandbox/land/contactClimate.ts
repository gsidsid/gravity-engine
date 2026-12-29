import type { ContactGrid } from './detail.ts'

/** The near mesh carries unquantized cover, including its feathered rim.
 * The chart chooses which program to prepare. Only the attributes actually
 * about to be bound may authorize its use. Never infer this from a biome,
 * altitude, a previous patch, or the season at the centre. */
export type ContactKind = 'warm' | 'temperate'
type Patch = { state: Float32Array, mineral: Float32Array, burnt: Float32Array }

const clayOrLava = Math.fround(4 / 255)
const grit = Math.fround(19 / 255)
const ice = Math.fround(75 / 255)
const warm = Math.fround(155 / 255)

export function allowsContact(kind: ContactKind, { state, mineral, burnt }: Patch, first = 0, end = state.length) {
  const n = state.length
  if (n === 0 || n % 4 || mineral.length !== n || burnt.length !== n) return false
  const annual = kind === 'warm' ? warm : 0
  // Same margins as the tiled shader. There is no parent interpolation
  // here. All three vertices of every triangle, including the stitched
  // border, must leave clay and lava below .02, sand below .08, glacier
  // ice below .30 and actual snow supply zero. Only a warm patch can
  // omit permafrost, peat heave and heath (annual mean >= 277.5 K).
  for (let i = first; i < end; i += 4) {
    if (!(state[i] <= clayOrLava && state[i + 1] <= ice && state[i + 3] >= annual &&
          mineral[i + 1] <= grit && mineral[i + 2] === 0 && burnt[i] <= clayOrLava)) return false
  }
  return true
}

// All contact, rim and stitch attributes are convex mixtures. Certify
// their sources directly. An inconclusive chart uses the full material.
function supports(kind: ContactKind, chart: Patch, { axis, detail }: ContactGrid) {
  const { biomes, soils } = detail
  if (!biomes || !soils) return false
  const n = axis[0], width = axis[1]
  const left = axis[4], right = axis[4+5*(n-1)] + 2
  for (let y = axis[4+5*n]; y <= axis[4+5*(2*n-1)] + 1; y++) {
    if (!allowsContact(kind, chart, 4*(y*width+left), 4*(y*width+right))) return false
  }
  const annual = kind === 'warm' ? 155 : 0
  for (let i = 0, j = 0; i < soils.length; i += 12, j += 8) {
    if (!(soils[i+4] <= 4 && soils[i+5] <= 75 && soils[i+7] >= annual && soils[i+8] <= 4 &&
          biomes[j+5] <= grit && biomes[j+6] === 0)) return false
  }
  return true
}

/** A native program may be expensive even after linking. Retain exactly
 * one alternate for the life of a terrain chart, and only carry it into
 * flight if launch draws exercised both the main and reflection layouts. */
export function contactProgram(kind: ContactKind, signature: string) {
  let main = false, cube = false
  return {
    signature,
    defines: ['#define NO_DESERT_TILE', kind === 'warm' ? '#define WARM_TILE' : '#define NO_GROUND_SNOW'],
    used(pass: 'main' | 'cube') {
      if (pass === 'main') main = true
      else cube = true
    },
    get ready() { return main && cube },
    permits(chart: Patch, preparing: boolean, patch?: ContactGrid) {
      return (preparing || (main && cube)) && (patch ? supports(kind, chart, patch) : allowsContact(kind, chart))
    },
  }
}
