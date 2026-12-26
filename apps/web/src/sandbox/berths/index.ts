import { roadside } from '../headhouses/roadside'
import { pavement } from './connections'
import { headhouses } from '../headhouses/index'
import { approachHardware } from '../approachLights/projector'
import { groundServices } from '../servicing/index'
import { flightTerrace } from '../frontage/index'
import type { Scene } from '@babylonjs/core/scene'
import type { Yard } from '../port/fabrication'
import { roadbed } from '../districts/roadbed'
import { heavyLaunch } from '../launchworks/index'
import { apronsAndPads, elevators } from './elevator'
import { portTheme, type PortTheme } from './reserve'

/** Only mount hardware once its collision survey is present. A stale
 * browser cache should never show an invisible landing target as safe. */
export function planArrivals(yard:Yard,theme:PortTheme,seed:number){
  headhouses(yard,theme)
  roadside(yard,pavement({theme}))
  heavyLaunch(yard,theme,seed)
  if(theme==='alpine')flightTerrace(yard,seed)
  apronsAndPads(yard,theme)
  const state=elevators(yard,theme)
  approachHardware(yard,theme)
  groundServices(yard,theme,seed,state)
  return state
}

export function arrivals(scene:Scene,yard:Yard) {
  const data=roadbed(scene)
  if(!data?.port || !data.districts?.some(d=>d.openGround)) return
  return planArrivals(yard,portTheme(data.theme),data.seed)
}
