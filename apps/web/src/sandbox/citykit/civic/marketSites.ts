import { districtExamples } from '../districts.ts'
import type { Piece, Seat } from '../../urban/fittings'
import type { Footprint } from '../../urban/pavement/survey'
import type { Ward } from '../../urban/chart'

const plan = districtExamples.find(row=>row.placements[0].id==='public-space-market-viaduct')!

// Keep the registry as the single source of socket positions. Independent
// prototypes can be streamed as shutters, plant and moving gear come into
// view, without instancing the full detailed drawing as a single model.
export function marketParts(entries:ReadonlyMap<string, Piece>) {
  const pieces:Seat[]=[]
  for(const {id,at:[x,y,z],yaw} of plan.placements) {
    const piece=entries.get(id)
    if(!piece)return []
    pieces.push({piece,x,y,z,turn:(Math.round(2*yaw/Math.PI)+4)%4})
  }
  return pieces
}

type Candidate={x:number,z:number,turn:number}
const cos=[1,0,-1,0], sin=[0,1,0,-1]

/**
 * Reserve the whole block before placing a single threshold. The street
 * reservation rules out intersections, motorway piers, shops, neighbouring
 * doors and the existing shelters. Approach from the short cross street
 * first, then from the back of a retail row. A failed search leaves the
 * original tenant sequence and its random stream unchanged.
 */
export function siteMarket(ward:Ward,parts:readonly Seat[],lots:readonly Footprint[],
    street:number,cross:number,clear:(q:Footprint)=>boolean,
    reserved:Footprint[],seats:Seat[]) {
  if(!parts.length)return
  const [,,u,v,,,,,,,use,packed]=ward
  const seed=Math.floor(packed/4)
  if((use!==5&&use!==6&&use!==12)||((Math.imul(seed^0x39f71,0x7feb352d)>>>24) % (use===5?3:5)))return
  const order=(seed&2)?[1,-1]:[-1,1]
  const front=(seed&8)?[-1,1]:[1,-1]
  const candidates:Candidate[]=[]
  const boundaryX=use===12?10:Math.max(13,Math.min(20,cross))
  const boundaryZ=use===12?10:Math.max(15,Math.min(23,street))
  // Outside the traffic sight lines, one extra metre behind, a complete
  // path at both ends, and a level queue / loading apron on the front.
  const width=12.72,depth=6.64
  for(const side of order)for(const bank of front) {
    // Test just behind a real facade first. This seats the market in a
    // court even if the adjoining leases differ in size or orientation.
    const row=lots.filter(l=>l.x*side>0&&l.z*bank>0)
    for(const p of row.slice(0,4)) {
      const near=Math.max(boundaryX+width,Math.abs(p.x)-p.u+width)
      candidates.push({x:side*near,z:p.z+bank*(p.v+depth+1.85),turn:bank>0?2:0})
      candidates.push({x:p.x+side*(p.u+depth+1.85),z:bank*Math.max(boundaryZ+width,Math.abs(p.z)),turn:side>0?3:1})
    }
    for(const x of [boundaryX+width+.25,u*.54,u-width-8.75]) {
      candidates.push({x:side*x,z:bank*(boundaryZ+depth+.55),turn:bank>0?2:0})
      candidates.push({x:side*x,z:bank*(v-depth-8.75),turn:bank>0?2:0})
    }
    for(const z of [boundaryZ+width+.25,v*.57,v-width-8.75]){
      candidates.push({x:side*(boundaryX+depth+.55),z:bank*z,turn:side>0?3:1})
      candidates.push({x:side*(u-depth-8.75),z:bank*z,turn:side>0?3:1})
    }
  }
  for(const {x,z,turn} of candidates) {
    const q={x,z,u:turn%2?depth:width,v:turn%2?width:depth}
    if(Math.abs(x)-q.u<boundaryX||Math.abs(z)-q.v<boundaryZ||
      Math.abs(x)+q.u>u-8||Math.abs(z)+q.v>v-8||!clear(q))continue
    reserved.push(q)
    for(const p of parts){
      seats.push({
        x:x+cos[turn]*p.x+sin[turn]*p.z,z:z+cos[turn]*p.z-sin[turn]*p.x,
        y:p.y,turn:(turn+p.turn)%4,piece:p.piece,
      })
    }
    return
  }
}
