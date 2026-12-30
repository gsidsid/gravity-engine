import type { Yard } from '../../urban/admiralty/works'
import { cradle, foundation } from './fieldPlantFrame'
import { rain } from './fieldPlantRain'
import { coils } from './fieldPlantCoils'
import { coolant } from './fieldPlantCoolant'

// Utilities mounted to the two landing bus galleries. Approach optics
// and the pad survey belong to the apron, outside this equipment run.
export function fieldPlant(d: Yard, x: number, z: number, u: number, v: number) {
  const c = cradle(d, x, z)
  foundation(c, u, v)
  if (d.ice) coils(c)
  else if (d.dry) coolant(c)
  else rain(c)
}
