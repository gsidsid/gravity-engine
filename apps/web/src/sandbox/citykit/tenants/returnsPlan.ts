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
  // Normalised station coordinates of each glazing bar and the end shoes.
  bars: readonly number[]
}
const jambs:Record<string,readonly number[]>={
  'STEAM PRESS':[0,.212,.396,.578,.706,.855,1],
  'TOOL HIRE':[0,.252,.492,.622,.817,1],
  BROTH:[0,.388,.667,1],
  BATHS:[0,.293,.645,1],
}
export function serviceWindow({name,width,depth,soffit,wall}: Stall):ReturnLight|undefined {
  if(wall===undefined||!jambs[name])return
  const glass=-depth*.5+.094
  return {
    name,wall,glass,back:-depth*.5+.161,liner:Math.min(wall-.067,glass+.426),
    span:width-1.012,sill:.816,head:soffit*.676,height:soffit,bars:jambs[name],
  }
}
