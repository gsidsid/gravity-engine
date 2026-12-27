import type { UrbanLot } from '../../simulation/sites'
import { address, building, type Capital } from '../../urban/chart'
import { plazaPlan } from '../projectors/survey'

// The structural bearings, flight height, window planes and lights are
// the same for all three drawings of a concession. All distances are m.
export type Hall = {
  id:3|5|6
  family:number
  issue:number
  u:number
  v:number
  height:number
  floor:number
  soffit:number
  roof:number
  x:number
  z:number
  cut:number
  pitch:number
  turn:number
}
export const sounding:Hall={id:3,family:14,issue:0,u:72,v:46,height:423,
  floor:365,soffit:398,roof:406,x:61,z:35,cut:3.6,pitch:9.6,turn:0}
export const baseline:Hall={id:5,family:111,issue:2,u:117,v:65,height:236,
  floor:173,soffit:212,roof:221,x:102,z:50,cut:4.8,pitch:12,turn:1}
export const eclipse:Hall={id:6,family:107,issue:3,u:122,v:51,height:167,
  floor:116,soffit:145,roof:153,x:107,z:37,cut:3.2,pitch:10.5,turn:3}

export function hallFor(f:number,k:number){
  if(f===14&&k===0)return sounding
  if(f===111&&k===2)return baseline
  if(f===107&&k===3)return eclipse
}

export type Addressed={lot:UrbanLot,hall:Hall}
type Bid=Addressed & {i:number,cost:number}
export function showroomPlan(city:Capital) {
  const reserved=plazaPlan(city)
  const [east,south]=city.gate??[0,0]
  const choices:Bid[]=[]
  for(const w of city.wards){
    if(reserved.at.has(w))continue
    const [, , u, v, y, , , , first, count]=w
    for(let i=first;i<first+count;i++){
      const a=city.houses[i]
      const family=a?a[5]:city.frontage![i-city.houses.length]>>>21
      if(family!==111&&family!==107&&family!==14)continue
      const record=a??address(city,i)
      const hall=family===111?baseline:family===107?eclipse:sounding
      const lot=building(w,record)
      if(lot[2]!==hall.u||lot[3]!==hall.v||lot[5]!==hall.height||record[6]!==0)continue
      const dx=east-lot[0],dz=south-lot[1],d=Math.hypot(dx,dz)
      const broadside=Math.abs(dx*lot[7]+dz*lot[6])/Math.max(d,1)
      const edge=record[7]&1?u-Math.abs(record[0])-hall.v:v-Math.abs(record[1])-hall.v
      // Prefer a broad face overlooking the approach, high in the ward.
      const cost=d+1.38*Math.max(0,d-7600)+Math.min(160,edge)*3.2-2.84*y-650*broadside
      choices.push({i,lot,hall,cost})
    }
  }
  const sites:Addressed[]=[]
  const orders=new Map<number,number>()
  for(const hall of [sounding,baseline,eclipse]){
    let best:Bid|undefined,price=Infinity
    for(const b of choices){
      if(b.hall!==hall)continue
      let cost=b.cost
      for(const a of sites)cost+=4*Math.max(0,2900-Math.hypot(a.lot[0]-b.lot[0],a.lot[1]-b.lot[1]))
      if(cost<price){best=b;price=cost}
    }
    if(!best)continue
    orders.set(best.i,hall.issue)
    sites.push({hall,lot:best.lot})
  }
  return {sites,orders}
}

// Each glazed run terminates at two steel corner posts. Start at the back
// left and travel round the hall. e runs right as seen from outside and n
// is the outward normal. The renderer and mullion shop use this exact grid.
export function panes(h:Hall) {
  const {x,z,cut:k}=h
  const points=[[-x+k,-z],[x-k,-z],[x,-z+k],[x,z-k],[x-k,z],[-x+k,z],[-x,z-k],[-x,-z+k]]
  return points.map(([a,b],i)=>{
    const [c,d]=points[(i+1)%8]
    const w=Math.hypot(c-a,d-b)
    const count=i%2?1:Math.max(2,Math.round(w/(2*h.pitch))*2)
    return {x:c,z:d,u:(a-c)/w,v:(b-d)/w,w,count,pitch:w/count}
  })
}
