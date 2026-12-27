import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { drawing } from './citadels/shop'
import { street } from './citadels/street'
import { exchange } from './citadels/exchange'
import { refinery } from './citadels/refinery'
import { barrage } from './citadels/barrage'
import { archive } from './citadels/archive'
import { courts } from './citadels/courts'
import { slip } from './citadels/slip'

const programmes = [exchange, refinery, barrage, archive, courts, slip]

// One whole district per address. All levels carry the complete silhouette
// and entrance, so the caller can substitute a single mesh at any distance.
// The front door faces +Z. Finished street level is zero at the threshold.
export function citadel(g: Works, theme: PortTheme, id: number, lod: number): void {
  const b = drawing(g, theme, id, lod)
  street(b)
  programmes[id](b)
}
