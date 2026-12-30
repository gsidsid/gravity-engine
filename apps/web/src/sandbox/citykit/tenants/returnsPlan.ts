import type { PortTheme } from '../../berths/reserve'

// Seat measured from the existing rear sign carrier. A service hatch can be
// changed without moving the roof, advertising brackets or front equipment.
type Stall = {
  name: string; width: number; depth: number; soffit: number; wall?: number
}
export type ReturnLight = {
  name: string
  wall: number
  back: number
  liner: number
  glass: number
  span: number
  sill: number
  head: number
  height: number
  hatch: number
  /** A reeded lower light in a dining room. Absent on ordinary lites. */
  reed?: boolean
  /** Deep, fixed shop windows. Distinct from opening hatches and sales rooms. */
  display?: 'warm' | 'work' | 'ribbed'
  // Normalised station coordinates of each glazing bar and the end shoes.
  bars: readonly number[]
}
const jambs:Record<string,{bars:readonly number[];hatch:number}>={
  'STEAM PRESS':{bars:[0,.212,.396,.578,.706,.855,1],hatch:3},
  'TOOL HIRE':{bars:[0,.252,.492,.622,.817,1],hatch:2},
  BROTH:{bars:[0,.388,.667,1],hatch:1},
  BATHS:{bars:[0,.293,.645,1],hatch:2},
}
// The public slot and pull sit outside the glass. The transom shoe
// carries a shortened pane above that opening, not a full-height door.
export const slotHeight=.871
export const paneBottom=(p:ReturnLight,i:number)=>
  p.name==='BROTH'&&i!==p.hatch?(i===0?.297:2.438):p.sill+(i===p.hatch?slotHeight:.031)
export function serviceWindow({name,width,depth,soffit,wall}: Stall,theme?:PortTheme):ReturnLight|undefined {
  if(wall===undefined||!jambs[name])return
  const glass=-depth*.5+.094
  const order=name==='BROTH' ? theme==='ice'?{bars:[0,.411,.681,1],head:3.12}:
    theme==='badlands'?{bars:[0,.463,.684,1],head:2.978}:undefined:undefined
  return {
    name,wall,glass,back:-depth*.5+.161,liner:name==='BROTH'?1.275:Math.min(wall-.067,glass+.426),
    span:width-1.012,sill:.816,head:order?.head??soffit*.676,height:soffit,
    bars:order?.bars??jambs[name].bars,hatch:jambs[name].hatch,
  }
}
