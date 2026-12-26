import type { Yard } from '../port/fabrication'
import { field, type PortTheme } from '../berths/reserve'
import { polarLaunch } from './iceDock'
import { hardstand } from './hardstand'
import { copperLaunch } from './copperDock'

// The dry cargo pad and the polar passenger berth use different lifting
// equipment. Range 04 already owns two launch towers in port/lifters.
export function heavyLaunch(yard: Yard, theme: PortTheme, seed: number) {
  const mount = field(theme).carrier
  if (!mount) return
  const [x, z] = mount
  hardstand(yard, x, z, theme === 'ice')
  if (theme === 'ice') polarLaunch(yard, x, z, seed)
  else copperLaunch(yard, x, z, seed)
}
