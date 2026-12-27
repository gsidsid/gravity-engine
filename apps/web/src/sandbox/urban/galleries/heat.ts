import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { site } from '../valley/frame'
import { channel } from './heat/common'
import { lining } from './heat/wall'
import { turbine } from './heat/transfer'
import { exchange } from './heat/exchange'
import { stacks } from './heat/exhaust'

export { outlets, outletZ } from './heat/exhaust'

const cells = [turbine, exchange, stacks]

// Runs are assembled at the end planes x=±32. Negative z is always
// the walking level. Positive z carries the district steam mains.
export function heat(g: Works, theme: PortTheme, kind: number, lod: 0 | 1 | 2) {
  const b = site(g, theme, lod)
  channel(b, kind)
  lining(b, kind)
  cells[kind](b)
}
