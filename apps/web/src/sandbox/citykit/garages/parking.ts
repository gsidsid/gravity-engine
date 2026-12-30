import type { Eye } from '../../metropolis/intercity'
import type { Capital } from '../../urban/chart'
import { courtParking, type Parked } from '../courtyards/parcels'
import { postalVans } from '../courtyards/postSurvey'
import { isGarage } from './plan'
import { property } from './parcel'
import { salesFloor, salesLayout } from './salesPlan'

export type Standing=Parked&{number:number,range:number,showroom?:boolean}
const rows=new Map<number,readonly Parked[]>()
export function spaces(f:number,k:number){
  const key=4*f+k
  let lot=rows.get(key)
  if(!lot){
    lot=salesFloor(f,k)?salesLayout(f,k).positions:isGarage(f,k)?property(f).cells:courtParking(f,k)
    rows.set(key,lot)
  }
  return lot
}

// Only offer vehicles whose actual floor is in the current street draw.
// Reuse the submitted building matrix, including the district quarter turn.
// No mutable timetable entries, lights or draw eligibility cross into traffic.
export function forecourt(city?:Capital){
  const standing:Standing[]=[]
  let count=0
  return {
    begin(){count=0},
    offer(stakes:Float32Array,i:number,f:number,k:number,offset=i*16){
      if(!isGarage(f,k)&&(f<82||f>89))return
      const a=offset,c=stakes[a],s=stakes[a+8]
      const cells=spaces(f,k)
      const van=city&&f===86&&k===3?postalVans(city).get(i):undefined
      for(let j=0;j<cells.length+(van?1:0);j++){
        const car=cells[j]??van!
        const record=standing[count]??={x:0,y:0,z:0,c:1,s:0,id:0,number:0,range:0}
        record.x=stakes[a+12]+car.x*c+car.z*s
        record.z=stakes[a+14]+car.z*c-car.x*s
        record.y=stakes[a+13]+car.y
        record.c=car.c*c-car.s*s
        record.s=car.s*c+car.c*s
        // Reserve sixteen registrations per space. A pickup (slot 9)
        // and the next sweeper (slot 1) must not share a paint seed.
        record.number=(i*8+j)*16+car.id
        record.id=car.id
        record.showroom=salesFloor(f,k)&&'head' in car
        count++
      }
    },
    visible(eye:Eye){
      standing.length=count
      for(const car of standing)
        car.range=(eye.x-car.x)**2+(eye.y-car.y)**2+(eye.z-car.z)**2
      return standing.sort((a,b)=>a.range-b.range)
    },
  }
}
