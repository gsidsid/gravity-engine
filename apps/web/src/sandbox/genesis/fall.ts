import { smooth } from './exact.ts'
import { grown, natives, organs } from './natives.ts'

// Trees that drop their leaves for the winter. How far a place is into its
// cold season is one number, 0 in full leaf to 1 when all is bare. It rides on
// the species of a plant record (see `drought` in land/company.ts), so near
// trees, branches, distant crowns, painted woods and shadows agree on it.

/** Broad leaves freeze, so trees of cold country let them go. Trees of warm
 * country keep theirs, and so do needles, but for larch and swamp cypress. */
export const falls: readonly boolean[] = natives.map(
  (s, i) =>
    s.tree && s.form === 'boughs' &&
    (i < grown ? i === 2 || i === 3 : s.leaf === organs.needles ? s.genome.turned > 0.8 : s.genome.warm_k < 292),
)

/** `kelvin` is that of a summer day and `yearly` the mean of the year. */
export function coldSeason(kelvin: number, yearly: number, summer: number) {
  const now = yearly + (kelvin - yearly) * summer
  return smooth((282 - now) / 9) * smooth((kelvin - now) / 6)
}
/** Share of its leaves that a tree has lost. Neighbours are not in step. */
export function bareness(stage: number, seed: number) {
  const own = seed * 29.3
  return 0.97 * smooth((Math.min(1, Math.max(0, 1.3 * stage - 0.3 * (own - Math.floor(own)))) - 0.35) / 0.6)
}

export const coldSeasonGLSL = `
float coldSeason(float kelvin,float yearly_,float summer){
  float now=mix(yearly_,kelvin,summer);
  return smoothstep(0.,9.,282.-now)*smoothstep(0.,6.,kelvin-now);
}
`
/** `stage` is 2.5 times the fraction of the species. */
export const fallGLSL = `
float fallAt(float stage,float seed){return clamp(1.3*stage-.3*fract(seed*29.3),0.,1.);}
float fallBare(float turn){return .97*smoothstep(.35,.95,turn);}
`
