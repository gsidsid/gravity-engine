import type { Car } from '../../../urban/fleet/schedule'
import { monocoque } from '../motor/monocoque'
import { canopy, lining } from './marqueCab'
import { vesperWheels } from './vesperWheels'
import { vesperLights } from './vesperLights'
import { roadWheels } from './marqueAxle'
import { vesperTub } from './vesperTub'
import { salon } from '../motor/salon'
import { chassis } from './identity'
import { mounting } from './marqueShell'
import { coachLamps } from './marqueLighting'
import { vesper } from './marqueVesper'
import { nami } from './marqueNami'
import { d7 } from './marqueD7'
import { h82 } from './h82'
import { coupe } from './coupe'
import { d2 } from './d2'
import { mica } from './mica'
import { consul } from './consul'

const range=[vesper,nami,d7]

// Kept separable for the tyre sweep probe. Lights and glazing are still
// the same physical gauge as the running chassis, independent of body.
export function coachPanels(car:Car,id:number){
  if(id===17)return coupe(car,true)
  if(id===16)return h82(car,true)
  if(id===15)return d2(car,true)
  if(id===14)return mica(car,true)
  if(id===13)return consul(car,true)
  const model=range[id-10]
  if(!model || chassis(id)!==car.model)throw Error('Wrong running gear for coach '+id)
  const {ink,accent}=model
  const b={...car,ink,accent}
  canopy(b,id,model)
  model.paintwork(b)
  if(id===10)vesperLights(b)
  else coachLamps(b,id)
  mounting(b,id)
}

export function coachbody(car:Car,id:number){
  if(id===17)return coupe(car)
  if(id===16)return h82(car)
  if(id===15)return d2(car)
  if(id===14)return mica(car)
  if(id===13)return consul(car)
  const model=range[id-10]
  if(!model || chassis(id)!==car.model)throw Error('Wrong running gear for coach '+id)
  const {ink,accent,frame}=model
  const b={...car,ink,accent,sill:id===12?.261:car.sill}
  monocoque(b,frame)
  coachPanels(b,id)
  if(id===10)vesperTub(b)
  else if(id!==11)salon(b)
  lining(b,id)
  if(id===10)vesperWheels(b)
  else roadWheels(b,id===12)
}
