import type { PortTheme } from '../../../berths/reserve'
import type { Streets, Prototype } from '../../../urban/batches'
import type { Works } from '../../../port/kit'
import type { Capital } from '../../../urban/chart'

// An accident or repair belongs to a place on the road. Group the road
// into stretches with different maintenance histories, independent of the
// number of slope cuts, level of detail or the current list of draws.
function mix(x:number){
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return (x^(x>>>16))>>>0
}
export const roll=(seed:number,n:number)=>mix(seed+Math.imul(n,0x9e3779b1))/4294967296
export function routeKey(x:number,z:number){
  return mix(Math.imul(Math.round(x*16),0x2ab5f31d)^Math.round(z*16))
}
export function freightDistricts(city:Capital){
  const roles=new Uint8Array(city.wards.length+1)
  for(const [,first,count,,use] of city.districts??[])roles.fill(use,first+1,first+count+1)
  return roles
}

export type Trace={
  seed:number,hand:number,
  damage:'dent'|'splice'|'none',
  scar:'scrub'|'patch'|'seam',
  freight:boolean
}
export function trace(theme:PortTheme,seed:number,freight:boolean):Trace{
  const snow=theme==='ice',rust=theme==='badlands'
  const collision=roll(seed,3),road=roll(seed,4)
  const damage=snow?'none':collision<(rust?(freight?.43:.31):.115)?'dent':
    collision<(rust?.725:.52)?'splice':'none'
  const scar=snow?'seam':damage==='dent'||road<(rust?.38:.23)?'scrub':road<.77?'patch':'seam'
  return {seed,hand:roll(seed,5)<.5?-1:1,damage,scar,freight}
}

export function incident(theme:PortTheme,key:number,at:number,span:number,purpose:number,mode:number):Trace|undefined{
  if(span<18)return
  const freight=purpose===5||purpose===7||mode===3
  const spacing=freight?134:174
  const meter=at+spacing*(key%997)/997,cell=Math.floor(meter/spacing)
  const seed=mix(key+Math.imul(cell,0x40a790f1))
  // Only one member of a cluster of short grade changes owns the mark.
  const station=(cell+.28+.44*roll(seed,0))*spacing-meter
  if(station<-.5*span||station>=.5*span)return
  const district=roll(key,Math.floor(cell/4)+8191)
  const rate=theme==='ice'?.078:theme==='alpine'?(freight?.37:.27):
    freight?.89:purpose===1||purpose===2?.355:.625
  if(roll(seed,1)>rate*(.57+.72*district))return
  return trace(theme,seed,freight)
}

// Substitute a complete chord only near its incident. The original instance
// remains visible during upload. Never retain a second, city-wide stock of
// low-detail spans or queue both bespoke detail levels on the same frame.
export const reach=384
export function altered(streets:Streets,key:string,distance:number,near:number,
    draw:(g:Works,lod:number)=>void):Prototype|undefined{
  if(distance>=reach)return
  const level=distance<near?2:1
  const part=streets.part(key+'/'+level,g=>draw(g,level),true)
  if(streets.request(part,distance+(level===2?17:42)))return part
}
