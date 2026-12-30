import type { Yard } from '../../urban/admiralty/works'
import { ringBoxes, lanes, type GlacierBox } from './glacierPlan'
import { bedrock, rockBoxes } from './glacierRock'
import { bents } from './glacierBents'
import { rearWorks } from './glacierDoors'
import { dockWorks } from './glacierDocks'

export function* glacierBoxes():Iterable<GlacierBox> {
  yield* rockBoxes()
  yield* ringBoxes()
}

export function glacier(d:Yard) {
  bedrock(d)
  for(const l of lanes){
    bents(d,l)
    rearWorks(d,l)
  }
  dockWorks(d,lanes)
}
