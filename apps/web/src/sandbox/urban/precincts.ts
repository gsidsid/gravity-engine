import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { drawing } from './precincts/drawing'
import { willow, tides, lyre, assembly } from './precincts/courts'
import { meridian, exchange, auction, compass } from './precincts/avenues'
import { northlight, terrace, fern, astra } from './precincts/quarters'

// Fixed commission order shared with precincts/sizes.json and the survey.
// Each drawing is a complete replacement at its own level of detail.
const commissions = [
  willow,
  northlight,
  meridian,
  exchange,
  tides,
  terrace,
  lyre,
  auction,
  fern,
  assembly,
  compass,
  astra,
]
export function precinct(g: Works, theme: PortTheme, id: number, lod: number) {
  commissions[id](drawing(g, theme, id, lod))
}
