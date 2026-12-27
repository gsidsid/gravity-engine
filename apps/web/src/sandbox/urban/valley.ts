import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { site } from './valley/frame'
import { mill, sluice } from './valley/transfers'
import { kiln, glass } from './valley/thermal'
import { cold, flight } from './valley/flight'

// The order is the survey order in valley.json. Every LOD is a complete
// assembly on the same datum. The freight face of each plant points +Z.
const plants = [mill, sluice, kiln, glass, cold, flight]
export function valley(g: Works, theme: PortTheme, role: number, lod: number) {
  plants[role](site(g, theme, lod))
}
