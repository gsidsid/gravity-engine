import type { Capital } from '../../urban/chart'
import { bank, reach } from '../lifts/survey.ts'
import { paving } from '../orbits/alignment.ts'
import { orbits } from '../orbits/survey.ts'
import { mastSchedule, type Seat } from './survey.ts'

type Eye = { x:number; y:number; z:number }
type Chord = {
  ax:number; az:number; bx:number; bz:number; y:number
  tx:number; tz:number; span:number; station:number
  half:number; opening:number; mast:number; scale:number
  index:number; chain:Chord[]
}
const capacity=8, stride=12, tile=128, radius=72
const cell=(x:number,z:number)=>x+z*65536
type Index=Map<number,Chord[]>

// Use the same panel limits as urban/motorways. Each row describes an
// actual level deck between two cuts perpendicular to the ward axis.
// Splitting a panel between two closely spaced low masts avoids aliasing
// the second light onto an adjacent bay. Do not change the road station.
function survey(city:Capital){
  const cells:Index=new Map()
  const {joins}=orbits(city)
  for(const [road,seats] of mastSchedule(city)){
    if(road.length<2)continue
    const ward=city.wards[road[0][3]-1]
    if(!ward)continue
    const chain:Chord[]=[],lifts=bank(city,road),mouths=joins.get(road)
    let station=0
    for(let i=1;i<road.length;i++){
      const [x,,z]=road[i-1],[u,y,v]=road[i]
      const length=Math.hypot(u-x,v-z)
      if(!(length>0))continue
      const tx=(u-x)/length,tz=(v-z)/length
      // Project the sheared transverse cut onto the chord normal.
      // Lane and paint offsets have this same scale as the crash kerb.
      const scale=tx*ward[6]-tz*ward[7]
      if(!(scale>0)){station+=length;continue}
      const q=mouths?.get(i),cuts=q&&paving(q,length,false)
      const n=cuts?.length??Math.max(1,Math.round(length/36))
      const lamps=seats[i]
      let j=0
      const put=(lo:number,hi:number,opening:number,post?:Seat)=>{
        if(hi-lo<.001)return
        const ax=x+lo*tx,az=z+lo*tz,bx=x+hi*tx,bz=z+hi*tz
        const chord:Chord={
          ax,az,bx,bz,y,tx,tz,span:hi-lo,station:station+lo,
          half:12.38*scale,opening,
          mast:post?Math.max(0,Math.min(hi-lo,post.station-station-lo)):-1000,
          scale:post?.low?-post.stretch:scale,
          index:chain.length,chain,
        }
        chain.push(chord)
        // Normal bays are at most 54 m. A 3 by 3 query finds every
        // midpoint within the search radius plus that half-span.
        const key=cell(Math.floor((ax+bx)/2/tile),Math.floor((az+bz)/2/tile))
        let list=cells.get(key)
        if(!list)cells.set(key,list=[])
        list.push(chord)
      }
      for(let k=0;k<n;k++){
        const part=cuts?.[k],open=part?.open&&q?Math.sign(q.hand):0
        let lo=(part?.start??k/n)*length
        let hi=(part?.finish??(k+1)/n)*length
        if(lifts&&i===1&&k===0)lo+=reach
        if(lifts&&i===road.length-1&&k===n-1)hi-=reach
        while(j<lamps.length&&lamps[j].station<station+lo-.00001)j++
        let post:Seat|undefined
        while(j<lamps.length&&lamps[j].station<=station+hi){
          const next=lamps[j++]
          if(post){
            const split=(post.station+next.station)*.5-station
            put(lo,split,open,post)
            lo=split
          }
          post=next
        }
        put(lo,hi,open,post)
      }
      station+=length
    }
  }
  return cells
}

function distance(chord:Chord|undefined,eye:Eye){
  if(!chord)return Infinity
  const dy=eye.y-chord.y
  if(dy<-.5||dy>42)return Infinity
  const x=eye.x-chord.ax,z=eye.z-chord.az
  const t=Math.max(0,Math.min(chord.span,x*chord.tx+z*chord.tz))
  return (x-t*chord.tx)**2+(z-t*chord.tz)**2+dy*dy
}

/** Chart metres, before horizon curvature. Three vec4s per row.
 *  A.xyz, perpendicular half-width to the crash kerb
 *  B.xyz, continuous distance from the beginning of this motorway to A
 *  missing outer rail (-1 or +1, else 0), mast metres from A (-1000 if
 *  absent), mast side (0 median), transverse scale (negative for low).
 * The direction A to B is independent of traffic and camera heading. */
export class RailSurvey {
  readonly rows=new Float32Array(capacity*stride)
  count=0
  private cells?:Index
  private city?:Capital

  constructor(city?:Capital){
    if(city?.motorways?.length)this.city=city
  }

  update(eye:Eye){
    // At construction the stepped orbit survey is still in progress.
    // At first update both road plans are already resident and shared.
    if(this.city){
      this.cells=survey(this.city)
      this.city=undefined
    }
    const cells=this.cells
    if(!cells)return
    const a=Math.floor(eye.x/tile),b=Math.floor(eye.z/tile)
    let nearest:Chord|undefined,rank=radius*radius
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const pieces=cells.get(cell(a+i,b+j))
      if(!pieces)continue
      for(let k=0;k<pieces.length;k++){
        const p=pieces[k],d=distance(p,eye)
        if(d<rank){rank=d;nearest=p}
      }
    }
    // Walk both ways from the receiver. Never splice two decks together
    // at an overpass or allow a nearby unrelated road to evict the bay
    // containing the car. A stationary update allocates no new objects.
    const {rows}=this
    const last=this.count
    this.count=0
    if(nearest){
      const track=nearest.chain
      let left=nearest.index-1,right=nearest.index+1
      let q:Chord|undefined=nearest
      while(q&&this.count<capacity){
        const k=stride*this.count++
        rows[k]=q.ax;rows[k+1]=q.y;rows[k+2]=q.az;rows[k+3]=q.half
        rows[k+4]=q.bx;rows[k+5]=q.y;rows[k+6]=q.bz;rows[k+7]=q.station
        rows[k+8]=q.opening;rows[k+9]=q.mast;rows[k+10]=0;rows[k+11]=q.scale
        if(this.count===capacity)break
        const before=distance(track[left],eye),after=distance(track[right],eye)
        if(Math.min(before,after)>156*156)break
        q=before<=after?track[left--]:track[right++]
      }
    }
    if(this.count<last)rows.fill(0,this.count*stride,last*stride)
  }
}
