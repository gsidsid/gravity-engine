import { address, type Capital, type Ward } from '../chart'
import type { Footprint } from '../pavement/survey'
import type { Piece, Seat } from '../fittings'
import { across, way } from '../pavement/surface'

export type Approach = {
  pad: Footprint
  walk: Footprint
  utility: boolean
}

const right=[1,0,-1,0], forward=[0,1,0,-1]

/** Lay out in a rear garden only if the short public way along its
 * front can actually reach the promenade. Reserve both before the
 * unstaffed furniture, customers and pedestrian trips are distributed.
 * On narrow lots the garden gives way to the return walk. */
export function backyards(
  city:Capital, ward:Ward, yards:readonly Piece[], seats:Seat[], empty:(q:Footprint)=>boolean,
  place:(p:Piece,x:number,z:number,turn:number)=>boolean, taken:Footprint[],
) {
  const [,,u,v,,,,,first,count,use,code]=ward
  if(use<4 || use>=12 || !count || !yards.length)return
  const [arbor,lodge,water,power]=yards
  const used=new Set<Piece>()
  const corners=new Set<number>()
  function visit(index:number){
    const [x,z,a,b,,f,k,turn]=address(city,index)
    if (f>8 || f===5 || f===6) return
    const key=(x>0?1:0)+(z>0?2:0)
    if (corners.has(key)) return
    const along=!(turn&1)
    const c=right[turn],s=forward[turn],hand=along?Math.sign(x):Math.sign(z)
    const edge=along?u:v, lane=along?across:way
    const rear=along?v:u, depth=b-s*x-c*z
    // Respect the cut corners of the outer parapet and its 3.87 m walk.
    const limit=rear-6.6
    const ground=(offset:number,behind:number)=>[x+c*offset-s*behind,z-s*offset-c*behind]
    if(depth<9 || limit-depth<15.6)return
    const shop=f===3||f===4
    const publicHall=f===7||f===8
    const court=shop ? [power,water] : publicHall ? [water,lodge,arbor] :
      (code+index+k)&4 ? [arbor,lodge,water] : [lodge,arbor,water]
    for(const piece of court){
      if(used.has(piece))continue
      const {width,depth:d}=piece
      const room=limit-depth-d-5.1
      if (room<0)continue
      const gap=4.1+Math.min(9,room*(publicHall?.62:shop?.41:.25))
      const walk=depth+gap-1.83
      const half=width*.5
      // Front of the occupied court, measured back from its house.
      // Slide along the row to stop on a jamb, never resize to fit.
      const shift=Math.max(0,a-half-1.62)
      for(const offset of [0,shift,-shift]){
        const [X,Z]=ground(offset,b+gap+d*.5)
        const center=hand*(along?X:Z)
        if(center-half<lane+2.8 || center+half>edge-6.6)continue
        if(center+half>edge-13 && depth+gap+d>rear-13)continue
        const band=(l:number,r:number,near:number,far:number):Footprint=>{
          const span=(r-l)/2,depth=(far-near)/2
          const A=hand*.5*(l+r), B=(along?-c:-s)*.5*(near+far)
          return along?{x:A,z:B,u:span,v:depth}:{x:B,z:A,u:depth,v:span}
        }
        const pad=band(center-half-.7,center+half+.7,depth+gap-.68,depth+gap+d+.71)
        if(!empty(pad))continue
        // Offer both paths when unobstructed. If only one connects,
        // terminate at the last seat of the public threshold.
        const left=center-half-.46, end=center+half+.46
        const central=lane+2.23, outer=edge-3.17
        const bandAt=(a:number,b:number)=>band(a,b,walk-1.29,walk+1.29)
        const returns=walk<rear-14 && empty(bandAt(left,outer))
        const inward=empty(bandAt(central,end))
        if(!inward&&!returns)continue
        const path=bandAt(inward?central:left,returns?outer:end)
        if (!place(piece,X,Z,turn))continue
        taken.push(path)
        seats[seats.length-1].approach={pad,walk:path,utility:piece===power}
        used.add(piece)
        corners.add(key)
        return
      }
    }
  }
  // Give the serviced yards priority for the one transformer court.
  // Each quadrant can subsequently have at most one independent venue.
  const start=(code>>>3)%count
  for(let pass=0;pass<2;pass++)for(let j=0;j<count;j++){
    const i=first+((j+start)%count)
    const f=address(city,i)[5]
    if((f===3||f===4)===(pass===0))visit(i)
    if(used.size===yards.length)return
  }
}
