import { billSill } from '../citykit/fitout/billSill'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { address } from './fronts/site'
import { passage } from './fronts/passage'
import { wing } from './fronts/wings'
import { roof } from './fronts/roof'
import { eveningBill } from '../citykit/fitout/eveningBill'
import { loomFolio } from '../citykit/fitout/sponsorRibbon'
import { clothReturn } from '../citykit/fitout/clothReturn'

// Compact lots 90..101. Each drawing is complete from the shared
// pavement to the roof. A pedestrian passage connects +Z and -Z.
export function front(g: Works, theme: PortTheme, role: number, lod: number) {
  const b = address(g, theme, role, lod)
  passage(b)
  for (const row of b.plan.courses) wing(b, row)
  roof(b)
  if (b.mid && role === 4) {
    eveningBill(b)
    billSill(b)
  }
  if (b.mid && role === 3 && b.dry) loomFolio(b)
  if (role === 3 && b.fine && b.dry) clothReturn(b)
}
