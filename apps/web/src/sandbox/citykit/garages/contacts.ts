import type { UrbanLot, StationBox } from '../../simulation/sites'
import { garageEV, rampX, rampHalf, bayFloor } from './plan.ts'
import { apron, landing, property } from './parcel.ts'
import { salesFloor, salesLayout, salesGrade, mainDoor, sideDoor } from './salesPlan.ts'

/** Empty vehicle throat and covered public aisle. The street survey has
 * upright boxes only. Use the lower end of each grade chord for the sill
 * so a tyre can reach it without hitting a higher step. */
export function* garageBoxes([x,z,u,v,y,h,c,s,f]:UrbanLot,near:boolean,variant=1){
  const {run,end,start,cells}=property(f)
  const a=rampX-rampHalf,b=rampX+rampHalf
  const span=(x0:number,x1:number,z0:number,z1:number,lo:number,hi:number)=>{
    const a=(x0+x1)*.5,b=(z0+z1)*.5
    const box:StationBox=[x+a*c+b*s,z-a*s+b*c,(x1-x0)*.5,(z1-z0)*.5,y+lo,hi-lo,c,s]
    return {box}
  }
  // The deck is supported on the workshop, the core and the outer casing.
  yield span(-u,u,-v,v,8.69,h)
  yield span(-u,a,-v,v,0,8.69)
  yield span(a,-3.38,v-1.83,v,4.32,8.69)
  yield span(b,-3.38,-v,v-11,0,landing)
  yield span(b,-3.38,v-11,v,0,bayFloor)
  yield span(b,-3.38,v-11,v,3.58,landing)
  yield span(b,b+.27,v-11,v,0,landing)
  const {charger:[ex,,ez]}=garageEV(f)
  yield span(ex-.816,ex+.822,ez-.73,ez+.662,bayFloor,3.48)
  yield span(ex-.809,ex+.539,ez-2.525,ez-.73,2.532,3.459)
  yield span(-4.196,-3.38,v-9.2,v-4,bayFloor,3.58)
  yield span(-4.015,-3.38,v-11,v-9.2,bayFloor,3.58)
  yield span(-4.015,-3.38,v-4,v-3.248,bayFloor,3.58)
  yield span(-4.015,-3.38,v-.777,v,bayFloor,3.58)
  yield span(-4.015,-3.38,v-3.248,v-.777,2.712,3.58)
  yield span(-3.38,3.38,-v,v,0,.039)
  yield span(-3.38,3.38,-v,v,3.36,landing)
  if(salesFloor(f,variant)){
    const p=salesLayout(f,variant),side=v-sideDoor
    yield span(3.38,u,-v,v-14.8,0,landing)
    yield span(3.38,u,v-14.8,v-.674,0,salesGrade)
    yield span(3.38,u,v-14.8,v,2.701,landing)
    yield span(u-1.221,u,v-14.8,v,0,2.701)
    yield span(3.38,3.874,v-14.8,side-1.18,0,2.701)
    yield span(3.38,3.874,side+1.18,v-2.883,0,2.701)
    yield span(3.874,7.518,v-4.629,v-2.918,0,2.701)
    yield span(7.518,mainDoor-1.22,v-3.08,v-.061,0,2.701)
    yield span(mainDoor+1.22,u-1.221,v-.807,v-.084,0,2.701)
    yield span(3.874,u-1.221,v-14.8,v-13.592,0,2.701)
    yield span(5.251,11.626,v-13.592,v-12.371,0,1.496)
    if(f===99){
      yield span(12.231,13.624,v-12.654,v-11.26,0,1.098)
      yield span(15.019,16.388,v-12.637,v-11.241,0,1.098)
      yield span(13.867,14.841,v-11.958,v-10.984,0,.553)
    }else if(f===100)yield span(12.887,17.771,v-13.155,v-12.49,0,.967)
    for(const q of p.cars)
      yield span(q.x-q.u,q.x+q.u,q.z-q.v,q.z+q.v,0,q.y+q.head)
  }else{
    // The public payment porch is reached directly from the underpass.
    // Its snow seal and dispenser are outside the accessible cross-route.
    yield span(3.38,u,-v,v-2.954,0,landing)
    yield span(7.178,u,v-2.954,v,0,landing)
    yield span(3.38,7.178,v-2.954,v,0,.044)
    yield span(3.38,7.178,v-2.954,v,2.705,landing)
    yield span(3.478,3.809,v-1.373,v-.621,.044,2.706)
  }
  yield span(a,u,-v,-v+.51,landing,8.69)
  yield span(b,u,v-.44,v,landing,5.17)
  yield span(b,b+.35,end,v,landing,5.12)
  yield span(u-.55,u,-v,v,landing,8.69)
  // Reserve the inspection lift and the brakes at the front of the deck.
  for(const a of cells)if(a.y===landing)
    yield span(a.x-1.26,a.x+1.26,a.z-3.23,a.z+3.23,a.y,a.y+2.95)
  yield span(a,b,-v,end,0,landing)
  yield span(a,b,v-apron,v,0,bayFloor)
  const n=near?84:14
  for(let j=0;j<n;j++){
    const za=start+(end-start)*j/n,zb=start+(end-start)*(j+1)/n
    yield span(a,b,zb,za,0,run(za))
  }
}
