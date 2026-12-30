import type { PortTheme } from '../../berths/reserve'

// Phase W packs a nonzero vehicle paint lot with the brake signal.
export function roadLot(theme:PortTheme,model:number){
  return 1+64*model+(theme==='alpine'?0:theme==='ice'?21:42)
}
export function roadDemand(lot:number,number:number,brake:number){
  return brake-2*(lot+Math.abs(Math.trunc(number)%21))
}
