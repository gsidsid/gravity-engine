import { portals } from './portals.ts'
import { undercity,transferBounds } from './undercity.ts'
import type { Range } from '../chart'
import type { StationBox } from '../../simulation/sites'
import foundations from './foundations.json' with { type: 'json' }
import anchorages from './anchorages.json' with { type: 'json' }
import headroom from './headroom.json' with { type: 'json' }
import obstacles from './apron/clearance.json' with { type: 'json' }
import { apronSeats, apronX, apronZ } from '../../citykit/garages/apronPlan.ts'

/** Local +z faces the runway. Flight and drawing use the same exposed
 * deck, stepped command building and the same two open approach discs. */
export type Gate = [x:number,z:number,y:number,rise:number,c:number,s:number,role:number]
const climates = ['alpine','badlands','ice'] as const

export function validGate(gate:Gate){
  if(!Array.isArray(gate)||gate.length!==7||!gate.every(Number.isFinite))return false
  const [x,z,,height,c,s,role]=gate
  const drawing=foundations[climates[role]]
  return !!drawing&&[x,z,height,c,s].every((v,i)=>v===drawing.axis[i])
}

export function* gateBoxes(gate:Gate,range?:Range){
  const [x,z,y,rise,c,s,role]=gate
  if(range&&Math.max(Math.abs(range.x-x),Math.abs(range.z-z))>range.radius+4600)return
  const theme=climates[role]
  const point=(a:number,b:number,u:number,v:number,floor:number,top:number):StationBox=>
    [x+a*c+b*s,z-a*s+b*c,u,v,y+floor,top-floor,c,s]
  yield {box:point(0,160,336,378,-132,0)}
  let west=0, east=0
  for(const [a,b,u,v,level]of foundations[theme].wings){
    if(a<0)west=level
    else east=level
    yield {box:point(a,b,u,v,-148,level)}
  }
  // The terminal baker cuts at both slab joints. Contour tops use the
  // passenger datum even on transfer galleries below the main flight line.
  const {x:axis,half,slots}=portals[theme]
  for(const [a,b,u,v,top]of headroom[theme]){
    const level=a < -336?west:a > 336?east:0
    // The planning map reserves each entire roof. For contact and
    // shadows, split only columns that cross a real through opening.
    const left=Math.max(a-u,axis-half),right=Math.min(a+u,axis+half)
    if(left>=right||top<=slots[0][0]){
      yield {box:point(a,b,u,v,level,top)}
      continue
    }
    if(a-u<left)yield {box:point((a-u+left)/2,b,(left-a+u)/2,v,level,top)}
    if(right<a+u)yield {box:point((right+a+u)/2,b,(a+u-right)/2,v,level,top)}
    const mid=(left+right)/2,width=(right-left)/2
    let from=level
    for(const [low,high] of slots){
      if(low>=top)break
      if(from<low)yield {box:point(mid,b,width,v,from,low)}
      from=high
    }
    if(from<top)yield {box:point(mid,b,width,v,from,top)}
  }
  // Preserve the real clearances below carrier decks and inside the
  // mountain, including the track bed below an entering ship.
  for(const [a,b,u,v,low,high] of anchorages[theme]){
    if(range&&(Math.abs(x+a*c+b*s-range.x)>range.radius+v ||
        Math.abs(z-a*s+b*c-range.z)>range.radius+u))continue
    yield {box:point(a,b,u,v,low,high)}
  }
  for(const [a,b,u,v,h]of obstacles)yield {box:point(a,b,u,v,0,h)}
  for(const [l,r,k,h,lo,hi] of apronSeats)
    yield {box:point(apronX+(l+r)*.5,apronZ+(k+h)*.5,(r-l)*.5,(h-k)*.5,lo,hi)}
  for (const part of undercity(theme)) {
    for (const [a,b,u,v,low,high] of transferBounds(part)) {
      yield {box:point(a,b,u,v,low,high)}
    }
  }
  for(const [a,b,r,seat]of foundations[theme].feet){
    yield {box:point(a,b,r,r,seat-rise,-58)}
  }
}
