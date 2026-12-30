import { type Car, sides } from '../../../urban/fleet/schedule'
import { jig } from './rimTool'
import { roadCasing } from './rimTyre'
import { upright, rotor } from './rimBrake'
import { forging } from './rimCasting'

// Each upright remains fixed. The rotor, hub, vanes, rim and belt use
// exactly one existing steering and rolling mask for each axle end.
export function coupeWheels(b: Car) {
  for (const s of sides) for (const z of b.axles) {
    const q = jig(b, s, z)
    upright(q)
    b.g.articulated(-32 - z, () => {
      roadCasing(q,true)
      if (b.mid) rotor(q,2)
      forging(q)
    }, b.r * .25)
  }
}
