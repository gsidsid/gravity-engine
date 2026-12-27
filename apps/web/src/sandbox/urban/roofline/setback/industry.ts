import { install } from '../../commons/district'
import { kiln, turbine } from './industry/energy'
import { foundry, gantry } from './industry/lifting'
import { joinery, overhaul } from './industry/supply'
import type { Terrace } from './lot'

const trades = [overhaul, joinery, kiln, turbine, gantry, foundry]

// Reserve an unobstructed metre along the open side for hand carts. The rest
// of the depth sets the stroke of the kiln car, travelling bridge, etc.
// Width buys staging space and longer runways, never larger machine parts.
export function industry(s: Terrace) {
  const back = 1.08 + (s.r - 1.55) * 0.25
  install(s.d, 0, back - s.r, 1, 0, () => {
    trades[s.use]({ d: s.d, u: s.a - 0.28, front: s.depth - back - 1.02 })
  })
}
