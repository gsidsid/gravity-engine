import { address, building, type Capital, type Ward } from '../../urban/chart.ts'
import { commissionsForStreet, drawing } from '../../urban/commons/commission.ts'
import type { StationBox } from '../../simulation/sites'
import type { V } from '../../vessel/geometry'
import { reservePiers } from '../../urban/motorways/section.ts'
import { reserves } from '../mobility/survey.ts'
import { plazaPlan } from '../projectors/survey.ts'
import type { CourtEntry,Parked } from './parcels.ts'

// Coordinates are relative to the existing Soundings Registry plot. The
// door is public. The loading threshold serves the back of the sorting hall.
// The public routes use floor points. The scale and dispatch sockets
// are on working surfaces above the floor.
export const hallFloor=.119
export const postApron=.044
export const postEntries:readonly CourtEntry[]=[
  {x:11,z:46,c:1,s:0,half:1.9,kind:'walk'},
  {x:35,z:46,c:1,s:0,half:2.14,kind:'drive'},
]
export const postSockets={
  walk:[11,0,46] as V,
  door:[11,hallFloor,44.11] as V,
  desk:[15.4,hallFloor,41.526] as V,
  staff:[15.4,hallFloor,39.091] as V,
  service:[8.18,hallFloor,39.221] as V,
  collection:[8.18,hallFloor,41.378] as V,
  loading:[31.055,hallFloor,40.25] as V,
  dock:[33.25,postApron,40.25] as V,
  loads:[35,postApron,40.762] as V,
  pickup:[8.18,1.536,38.409] as V,
  // Standing positions on the public and the secure sides of the
  // respective machines. The van and its driver are outside the sorter.
  balance:[16.242,hallFloor,41.387] as V,
  belt:[28.91,hallFloor,41.572] as V,
  scale:[16.242,1.119,40.269] as V,
  dispatch:[28.91,1.056,42.762] as V,
}
const p=postSockets
export const postWalk=[p.walk,p.door,[11,hallFloor,41.526] as V,p.desk]
export const postService=[p.desk,[15.4,hallFloor,42.13] as V,[8.18,hallFloor,42.13] as V,p.collection]
export const postTransfer=[p.staff,[23.61,hallFloor,39.091] as V,[23.61,hallFloor,40.25] as V,p.loading,p.dock]
export const beltWalk=[postTransfer[2],[28.91,hallFloor,40.25] as V,p.belt]
export type PostalBranch={
  i:number; ward:number; x:number; y:number; z:number; c:number; s:number
  cross:boolean; edge:number; transverse:number; preferred:boolean; climate:number
  entries:readonly CourtEntry[]
} & typeof postSockets

type Lease={x:number;z:number;u:number;v:number}
function clear(city:Capital,ward:Ward,index:number) {
  const [a,b,,, ,,,turn]=address(city,index)
  const cross=!!(turn&1),sign=turn<2?1:-1
  const side=-sign, road=cross?5.22:6.07
  const edge=side*(cross?a:b)-46
  const size=ward[cross?3:2]
  const transverse=(x:number)=>cross?b-x*sign:a+x*sign
  if(edge<road+2.68)return
  const reservations:Lease[]=[]
  reservePiers(city,ward,reservations)
  const rail=reserves(city,ward)
  if(rail)reservations.push(...rail)
  for(let i=ward[8];i<ward[8]+ward[9];i++)if(i!==index){
    const [x,z,p,q,,,,t]=address(city,i)
    reservations.push({x,z,u:t%2?q:p,v:t%2?p:q})
  }
  for(const entry of postEntries){
    const u=transverse(entry.x),v=(road+edge)*side*.5
    if(Math.abs(u)<16||Math.abs(u)>size-12)return
    const hw=entry.half+1.34,hl=(edge-road)*.5+.024
    if(reservations.some(o=>Math.abs(o.x-(cross?v:u))<o.u+(cross?hl:hw)&&
      Math.abs(o.z-(cross?u:v))<o.v+(cross?hw:hl)))return
  }
  const meter=transverse(35)
  const preferred=!cross&&edge>=10.8&&edge<=19&&Math.abs(meter)>24&&Math.abs(meter)<size-44
  return {edge,cross,transverse:meter,preferred}
}

// The exact commission walk matters. Repeat the very small public-family
// subset only and skip replaced plazas. Never promote a four-slot catalogue
// entry to an invalid fifth elevation or reclaim its neighbours' addresses.
export function postalOffers(city:Capital){
  const offers:PostalBranch[]=[],plazas=plazaPlan(city)
  const select=commissionsForStreet()
  for(let ward=0;ward<city.wards.length;ward++) {
    const w=city.wards[ward]
    if(plazas.at.has(w))continue
    for(let i=w[8];i<w[8]+w[9];i++){
      const family=i<city.houses.length?city.houses[i][5]:city.frontage![i-city.houses.length]>>>21
      if(family<82||family>89)continue
      const a=address(city,i)
      const edition=select(w,a)
      if(family!==86||edition!==3)continue
      const opening=clear(city,w,i)
      if(!opening)continue
      const [x,z,,,y,,c,s]=building(w,a)
      offers.push({i,ward,x,y,z,c,s,entries:postEntries,climate:city.gate?.[6]??0,...opening,...postSockets})
    }
  }
  return offers
}

const saved=new WeakMap<Ward[],ReadonlyMap<number,PostalBranch>>()
export function postalPlan(city:Capital):ReadonlyMap<number,PostalBranch>{
  const known=saved.get(city.wards)
  if(known)return known
  const sites=new Map<number,PostalBranch>()
  const offers=postalOffers(city)
  // Anchor one office near arrivals. Fill the next largest gap in
  // service, preferring a van approach straight from the long road.
  const x=city.gate?.[0]??0,z=city.gate?.[1]??0
  while(sites.size<8){
    let selected:PostalBranch|undefined,best=-Infinity
    for(const a of offers){
      if(sites.has(a.i))continue
      let separation=Infinity
      for(const b of sites.values())
        separation=Math.min(separation,Math.hypot(a.x-b.x,a.z-b.z))
      if(separation<310)continue
      const priority=a.preferred?2:a.cross?0:1
      const score=priority*100000+(sites.size?separation:-Math.hypot(x-a.x,z-a.z))
      if(score>best){selected=a;best=score}
    }
    if(!selected)break
    sites.set(selected.i,selected)
  }
  saved.set(city.wards,sites)
  return sites
}

// Three district bays receive a city van on the same shift. The arrivals
// office keeps its public view of the loading shutter and weighing line.
const vans=new WeakMap<Ward[],ReadonlyMap<number,Parked>>()
export function postalVans(city:Capital):ReadonlyMap<number,Parked>{
  const known=vans.get(city.wards)
  if(known)return known
  const roster=new Map<number,Parked>()
  let order=0
  for(const branch of postalPlan(city).values()){
    order++
    if(order!==2&&order!==4&&order!==7)continue
    const [x,y,z]=branch.loads
    roster.set(branch.i,{x,y,z,c:1,s:0,id:6})
  }
  vans.set(city.wards,roster)
  return roster
}

export function postalPoint(b:PostalBranch,[x,y,z]:V):V {
  return [b.x+x*b.c+z*b.s,b.y+y,b.z-x*b.s+z*b.c]
}

// Keep the whole occupied block at each elevation. Only the genuinely
// empty courtyard and two door openings are released by a local survey.
export function* postalBoxes(branch:PostalBranch):Generator<StationBox> {
  const {x,y,z,c,s}=branch
  const seat=(a:number,b:number,l:number,r:number,lo:number,hi:number):StationBox=>{
    const u=(a+b)*.5,v=(l+r)*.5
    return [x+c*u+s*v,z-s*u+c*v,(b-a)*.5,(r-l)*.5,y+lo,hi-lo,c,s]
  }
  const plan=drawing(4,3)
  for(const [,lo,hi,outline] of plan.houses){
    const us=outline.map(p=>p[0]),vs=outline.map(p=>p[1])
    yield seat(Math.min(...us),Math.max(...us),Math.min(...vs),Math.max(...vs),lo,hi)
  }
  yield seat(6.25,31.26,36.94,44.31,0,hallFloor)
  yield seat(6.25,31.26,36.94,37.23,hallFloor,4.17)
  yield seat(6.25,6.57,37.23,44.31,hallFloor,4.17)
  yield seat(6.57,9.34,44,44.31,hallFloor,4.17)
  yield seat(12.66,31.26,44,44.31,hallFloor,4.17)
  yield seat(9.34,12.66,44,44.31,2.934,4.17)
  if(branch.climate===2){
    yield seat(25.371,29.171,44.216,45.048,0,3.319)
    yield seat(25.916,28.606,44.313,45.472,3.026,4.168)
    // Front and rear pressure doors are parked in staggered pockets.
    // A 2.036 m clear line continues through the centre of both doors.
    for(const s of [-1,1]){
      const x=11+s*1.69
      yield seat(x-.121,x+.121,43.114,45.334,0,2.91)
      for(const z of [42.926,45.537]){
        const u=11+s*1.428
        yield seat(u-.41,u+.41,z-.273,z+.273,0,2.91)
      }
    }
    yield seat(9.053,12.947,42.681,45.861,2.451,4.17)
  }else if(branch.climate===1){
    yield seat(25.422,29.069,44.228,45.326,.569,3.257)
    yield seat(25.514,28.964,44.681,45.496,.009,1.087)
    yield seat(8.871,13.129,44.804,45.976,2.817,4.17)
    for(const x of [9.199,12.801])yield seat(x-.228,x+.228,44.36,45.88,0,3.314)
    yield seat(12.74,19.629,44.303,44.822,1.025,2.93)
  }else{
    yield seat(25.367,29.179,44.239,44.996,.307,3.441)
    yield seat(6.418,19.517,45.229,45.809,2.781,4.17)
    for(const x of [9.027,12.975,16.258,19.318])yield seat(x-.181,x+.181,45.281,45.683,0,3.646)
    for(const x of [14.711,17.61])yield seat(x-1.113,x+1.113,44.303,44.879,.686,1.343)
    for(const x of [14.583,17.851])yield seat(x-.924,x+.924,44.596,44.812,0,1.052)
  }
  yield seat(30.94,31.26,37.23,38.86,hallFloor,4.17)
  yield seat(30.94,31.26,41.64,44,hallFloor,4.17)
  yield seat(30.94,31.26,38.86,41.64,3.086,4.17)
  yield seat(6.11,31.42,36.8,45.766,4.17,5.518)
  // Service fixtures, counter return, bulk sorter and public terminals.
  yield seat(7.04,9.32,37.23,38.43,hallFloor,2.382)
  yield seat(9.576,12.163,37.23,37.986,hallFloor,2.374)
  yield seat(12.96,18.316,37.23,37.897,hallFloor,1.423)
  yield seat(19.27,19.82,41.918,42.92,.207,2.282)
  yield seat(31.26,32.37,38.371,42.129,3.215,4.091)
  yield seat(6.663,8.903,44.31,44.713,.599,2.719)
  for(const a of [6.535,19.965,30.641])yield seat(a-.372,a+.372,44.31,45.027,0,4.17)
  yield seat(12.48,18.74,39.841,40.701,hallFloor,1.174)
  yield seat(18.2,18.74,40.701,41.92,hallFloor,1.122)
  yield seat(19.82,20.08,40.001,44,hallFloor,4.17)
  yield seat(21.12,30.21,37.23,38.24,hallFloor,2.437)
  yield seat(21.55,30.1,42.034,43.691,hallFloor,2.806)
  // Garden centres are raised walks. Only the perimeter seats, the
  // windscreen and the forum's three actual bleachers occupy that plane.
  for(const [a,b,r,kind] of plan.courts){
    const u=.862*r,v=.825*r,cut=.143*r
    yield seat(a-u,a+u,b-v+cut,b+v,0,hallFloor)
    yield seat(a-u+cut,a+u-cut,b-v,b-v+cut,0,hallFloor)
    const rear=b-r*(kind==='forum'?.549:.484)
    const width=Math.min(13.273,r*.864)
    yield seat(a-width*.5,a+width*.5,rear-1.677,rear+2.139,2.57,3.84)
    yield seat(a-width*.392,a+width*.392,rear-1.788,rear+.304,0,2.644)
    if(kind==='forum'){
      const hw=r*.415+1.442
      yield seat(a-hw,a+hw,b-2.821,b-.286,0,1.83)
    }else yield seat(a-width*.289,a+width*.289,rear+.304,rear+1.126,0,1.218)
    const length=Math.min(7.186,r*.557)
    for(const side of [-1,1]){
      const cx=a+side*r*.616,cz=b+r*.038
      yield seat(cx-1.311,cx+1.311,cz-length*.5-.127,cz+length*.5+.127,0,2.478)
    }
  }
  yield seat(-46.68,-45.732,40.008,44.79,0,4.71)
  yield seat(-40.268,-39.32,40.008,44.79,0,4.71)
  yield seat(-47.2,-38.8,40.008,45.16,4.41,5.35)
}
