import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { corporateFace } from '../companies/face'
import type { Lease } from './leases'
import { type Printer, workshop } from './millwork'
import { marlowe, linden } from './clinics'
import { kern, orsini, strait } from './industrial'
import { pelagos, longArc, solstice } from './instruments'

const elevations = [marlowe, kern, orsini, pelagos, strait, longArc, solstice, linden]

export function headquarters(g: Works, theme: PortTheme, lease: Lease, lod: number, print: Printer = corporateFace) {
  elevations[lease.id](workshop(g, theme, lease, lod, print))
}
