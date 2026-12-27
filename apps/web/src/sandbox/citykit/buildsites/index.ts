import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { apron } from './apron'
import { casting } from './casting'
import { crane } from './derrick'
import { envelope } from './envelope'
import { erection } from './erection'
import { rigging } from './rigging'
import { isConstruction } from './survey'
import { bench } from './yard'

/** Street model, in the original registered parcel. The distant drawing
 * includes all major structural gaps, trusses, working cables and loads. */
export function construction(g: Works, theme: PortTheme, f: number, lod: number) {
  if (!isConstruction(f, 1)) return
  const q = bench(g, theme, f, lod)
  apron(q)
  if (f === 110) casting(q)
  else if (f === 103) erection(q)
  else envelope(q)
  crane(q)
  rigging(q)
}
