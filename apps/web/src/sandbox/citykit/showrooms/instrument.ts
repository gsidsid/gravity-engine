import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import { bench } from './instrument-bench'
import { sounder } from './instrument-sounder'
import { baseline } from './instrument-baseline'
import { eclipse } from './instrument-eclipse'

/** Gallery cutaways. All three stay inside a 20 × 17 metre floor bay
 * and a 13.5 metre ceiling, with the inspection side toward local +Z. */
export function instrument(g: Works, theme: PortTheme, id: 3 | 5 | 6, lod: number) {
  const p = bench(g,theme,id,lod)
  if (id === 3) sounder(p)
  else if (id === 5) baseline(p)
  else eclipse(p)
}
