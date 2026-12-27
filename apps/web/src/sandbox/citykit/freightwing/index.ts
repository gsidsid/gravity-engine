import type { Yard } from '../../urban/admiralty/works'
import { station } from './station'
import { halls } from './halls'
import { returnPlant } from './power'
import { control } from './control'

export function freightWing(yard: Yard) {
  const d = station(yard)
  halls(d)
  control(d)
  returnPlant(d)
  return d
}
