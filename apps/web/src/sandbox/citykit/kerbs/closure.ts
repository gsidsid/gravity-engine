import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import type { Piece } from '../../urban/fittings'
import type { Ward } from '../../urban/chart'
import { way } from '../../urban/pavement/surface'
import { yard } from '../../urban/admiralty/works'
import { drawCityPlacement } from '../index.ts'
import type { CityTransform } from '../manifest'
import { fence } from './sleeves'
import { cutting, distantTools } from './cutting'

const tool=(id:string,x:number,z:number,yaw:number):CityTransform&{id:string}=>
  ({id:'construction-'+id,at:[x,0,z],yaw:yaw*Math.PI*.5})
const teams={
  drain:[tool('sump-pump',-3.145,-.434,1),tool('generator-set',2.948,-.414,2)],
  mains:[tool('injection-pump',-3.177,-.42,1),tool('cutting-cart',3.187,-.43,-1)],
  feeder:[tool('conduit-bender',-3.296,-.416,2),tool('cable-payout',2.979,-.44,0)],
  paving:[tool('impact-tamper',-3.245,-.453,1),tool('diamond-jointer',3.256,-.495,-1)],
  rail:[tool('toe-jack',-3.044,-.437,1),tool('steering-skate',3.046,-.418,-1)],
}
export type WorkOrder=keyof typeof teams

// Local +Z faces the traffic. The cone taper uses the dead strip
// outside the driving band. Machinery and the open side of the rail
// stay on the walk, clear of both the gutter and accessibility route.
export function repairStock(theme:PortTheme,entries:Map<string,Piece>){
  const jobs:WorkOrder[]=theme==='ice'?['mains','rail','feeder']:
    theme==='badlands'?['feeder','paving','rail']:['drain','paving','mains']
  const work:Piece[]=[]
  for(const task of jobs){
    const shifts=teams[task]
    if(!shifts.every(q=>entries.has(q.id)))continue
    const draw=(g:Works,lod:number)=>{
      const d=yard(g,theme,lod)
      fence(d)
      cutting(d,task)
      if(!lod)distantTools(d,task)
      else for(const q of shifts)drawCityPlacement(g,q,theme,lod===2)
    }
    const site:Piece={
      id:'kerb repair '+task,width:16.246,depth:3.89,height:2.59,
      clear:[1.45,.462,.224,.538],floor:true,inspect:true,
      stock:shifts.map(q=>q.id),radius:307,far:g=>draw(g,0),
      build:(g,close)=>draw(g,close?2:1)
    }
    work.push(site)
    entries.set(site.id,site)
  }
  return work
}

type Ground=(p:Piece,x:number,z:number,turn:number)=>boolean
// A work permit is considered only after stations, lights, shelters,
// crossing buttons and all pre-existing rights of way have been booked.
// Seat it on the kerb with the drivers' arrow facing oncoming traffic.
export function bookRepair(w:Ward,street:number,jobs:Piece[],ground:Ground){
  const [,,u,,,,,,,,use,packed]=w
  if(use<4||use>7||u<88||!jobs.length)return
  const seed=packed>>>2
  const a=Math.imul(seed^(seed>>>15),0x21f0aaad)
  const b=Math.imul(a^(a>>>12),0x735a2d97)
  const key=(b^(b>>>15))>>>0
  // Freight and transfer districts see more overnight maintenance.
  if(key%100>=[9,13,17,23][use-4])return
  const z=way+.714,site=jobs[(key>>>9)%jobs.length]
  if(street<z+site.depth*.5+site.clear[1]+2.11)return
  const last=u-44
  if(last<36.4)return
  const aim=36.4+((key>>>15)/131072)*(last-36.4)
  for(let j=0;j<6;j++){
    const x=36.4+(aim-36.4+17.64*j)%(last-36.4+.0001)
    for(let i=0;i<4;i++){
      const pick=(i+(key>>>5))&3
      const sx=pick&1?-1:1,bank=pick&2?-1:1
      if(ground(site,sx*x,bank*z,bank<0?0:2))return
    }
  }
}
