import { address, type Capital, type Ward } from '../../urban/chart.ts'
import { reservePiers } from '../../urban/motorways/section.ts'
import { reserves } from '../mobility/survey.ts'
import { plazaPlan } from '../projectors/survey.ts'
import type { V } from '../../vessel/geometry'
import type { CourtEntry } from '../courtyards/parcels'

// Fit the first commercial opening of Fairbank or Concord. Both have
// a 5.42 m half lobby with a 272 mm fire pier. Nothing here extends
// into the public pavement. Counter sockets are points on working faces.
export type Bank='Darley'|'Lorca'
export type BankingHouse=35|37
export const isBranch=(f:number,k:number):f is BankingHouse=>(f===35||f===37)&&k===1
export function bankingRoom(f:BankingHouse){
  const darley=f===35,side=darley?1:-1
  const owner:Bank=darley?'Darley':'Lorca'
  const w=darley?10.716:9.716
  const center=side*(5.692+w/2)
  const front=darley?27:26
  // The counter sits on the outboard side. Keep the door closest to
  // the lobby, so a commuter need not cross the teller queue.
  const entry=center-1.315*side,desk=center+2.692*side
  const gates:CourtEntry[]=[{x:entry,z:front,c:1,s:0,half:1.38,kind:'walk'},
    {x:desk,z:front,c:1,s:0,half:1.01,kind:'door'}]
  const socket=(x:number,y:number,d:number):V=>[x,y,front-2.85+d]
  const sockets={
    entrance:socket(entry,.024,.788),
    welcome:socket(entry,.002,1.883),
    teller:socket(desk,.002,2.351),
    display:socket(desk,1.363,1.386),
    drawer:socket(desk,.911,1.493),
    reader:socket(desk+.412*side,1.127,1.426),
  }
  return {owner,side,w,center,front,entry,desk,gates,sockets}
}
export type Branch={i:number;f:BankingHouse;ward:Ward;point:V;room:ReturnType<typeof bankingRoom>}

const bankBooks=new WeakMap<Capital['wards'],Map<Ward,Branch>>()
// An address can be offered only from the street-facing row. A clear
// approach to BOTH the vestibule and the cash machine is a condition
// of the lease. Use real positions, not the nearest block's centre.
function offers(city:Capital){
  const bids:Branch[]=[]
  const plazas=plazaPlan(city)
  for(const w of city.wards){
    const [X,Z,u,,h,,c,s,first,count,use]=w
    if(use<4||use>=12||plazas.at.has(w))continue
    for(let i=first;i<first+count;i++){
      const f=i<city.houses.length?city.houses[i][5]:city.frontage![i-city.houses.length]>>>21
      if(f!==35&&f!==37)continue
      const [x,z,,v,,,k,t]=address(city,i)
      if(k!==0||t%2||v!==(f===35?27:26))continue
      const sign=t===0?1:-1,edge=-z*sign-v
      const room=bankingRoom(f)
      const a=x+room.center*sign,b=-sign*edge
      if(edge<11||edge>24||Math.abs(a)<20||Math.abs(a)>u-25)continue
      const obstacles:{x:number,z:number,u:number,v:number}[]=[]
      reservePiers(city,w,obstacles)
      const rail=reserves(city,w)
      if(rail)obstacles.push(...rail)
      for(let j=first;j<first+count;j++)if(j!==i){
        const [x,z,u,v,,,,turn]=address(city,j)
        obstacles.push({x,z,u:turn%2?v:u,v:turn%2?u:v})
      }
      if(obstacles.some(r=>Math.abs(r.x-a)<r.u+room.w/2+.2&&
        Math.abs(r.z+sign*(edge+6)/2)<r.v+(edge-6)/2+.01))continue
      bids.push({i,f,ward:w,room,point:[X+a*c+b*s,h,Z-a*s+b*c]})
    }
  }
  return bids
}

// Lease offices in a port catchment first. Subsequent leases favour
// neighbourhoods still a long trip from that owner. No consecutive
// franchise row and no duplicated branch at an interchange.
export function branchPlan(city:Capital){
  const saved=bankBooks.get(city.wards)
  if(saved)return saved
  const branches=new Map<Ward,Branch>()
  const bids=offers(city)
  const [mx,mz]=city.gate??[0,0]
  const span=(a:V,b:V)=>Math.hypot(a[0]-b[0],a[2]-b[2])
  for(let round=0;round<10;round++)for(const f of [35,37]){
    let chosen:Branch|undefined,best=-Infinity
    for(const b of bids){
      if(b.f!==f||branches.has(b.ward))continue
      let same=Infinity,other=Infinity
      for(const q of branches.values()){
        const distance=span(q.point,b.point)
        if(q.f===b.f)same=Math.min(same,distance)
        else other=Math.min(other,distance)
      }
      if(other<910||same<2440)continue
      const station=Math.hypot(b.point[0]-mx,b.point[2]-mz)
      const score=Number.isFinite(same)?same*.72+Math.min(6400,other)*.28:-station
      if(score>best){best=score;chosen=b}
    }
    if(chosen)branches.set(chosen.ward,chosen)
  }
  bankBooks.set(city.wards,branches)
  return branches
}
