import type { Capital } from '../../urban/chart'
import { inventory, furnish } from '../../urban/fittings.ts'
import { streetPlan } from '../projectors/plan.ts'
import { railway } from './metro.ts'
import { blockPlan, type Block, type Landing } from './doorways.ts'
import { acrossCourt, crossLink, returnWalk, duration, type Leg } from './footsteps.ts'
import { ridePlanner, type Access, type Boarding } from './serviceRoute.ts'
import { Queue, location } from './interchanges.ts'
import { roofTaxi, type RoofTaxi } from './roofTaxi.ts'
import { airJourney, boardingHall } from './boardingHall.ts'

export type { Leg } from './footsteps'
export type Destination=number|'port'
export type Journey={
  from:Destination,to:Destination,legs:Leg[],seconds:number,metres:number,
  walk:number,changes:number,lines:string[],reserved:boolean
}
type Label=Access & { block:Block,at:Landing,via?:number }
const climates=['alpine','badlands','ice'] as const

function describe(from:Destination,to:Destination,legs:Leg[]):Journey{
  let walk=0,metres=0,reserved=false
  const lines:string[]=[]
  for(const q of legs){
    if(q.geometry==='reservation')reserved=true
    metres+=q.metres
    if(q.mode==='bridge'||q.mode==='walk')walk+=q.metres
    if(q.line&&q.line!==lines[lines.length-1])lines.push(q.line)
  }
  return {from,to,legs,seconds:duration(legs),metres,walk,
    changes:Math.max(0,lines.length-1),lines,reserved}
}

/** Build on demand, outside the drawing loop. Numbers are chart address
 * indices, including packed continuations. 'port' is the P1 arrivals
 * platform. A superseded lease or disconnected entrance has no journey. */
export function commuter(raw:Capital){
  const city=streetPlan(raw)
  const rail=railway(city),ride=ridePlanner(city,rail)
  const kit=inventory(climates[city.gate![6]])
  const owner=new Int32Array(city.houses.length+(city.frontage?.length??0)).fill(-1)
  for(let i=0;i<city.wards.length;i++){
    const w=city.wards[i]
    owner.fill(i,w[8],w[8]+w[9])
  }
  const cache=new Map<number,Block>()
  function block(id:number){
    let q=cache.get(id)
    if(q)cache.delete(id)
    else q=blockPlan(city,id,furnish(city.wards[id],city,kit))
    cache.set(id,q)
    if(cache.size>64)cache.delete(cache.keys().next().value!)
    return q
  }
  function door(address:number){
    const ward=owner[address]
    if(ward===undefined||ward<0)return
    const b=block(ward),at=b.doors.get(address)
    if(at&&at.room>=0)return {block:b,at}
  }
  function approach(from:Destination,dest?:number,out=false){
    const choices:Boarding=new Map()
    let direct:Access|undefined
    if(from==='port'){
      choices.set(0,{cost:0,legs:[]})
      return {choices,direct}
    }
    const home=door(from)
    if(!home)return {choices,direct}
    const queue=new Queue(),labels:Label[]=[]
    const best=new Map<string,number>()
    // Keep a label per entrance, not just per ward. There may be
    // hundreds of metres between the two sides of the same court.
    function enter(item:Label){
      const k=item.block.ward+':'+item.via
      if((best.get(k)??Infinity)<=item.cost)return
      best.set(k,item.cost)
      queue.add(item.cost,labels.length)
      labels.push(item)
    }
    enter({...home,cost:0,legs:[]})
    let nearest=Infinity
    while(queue.list.length){
      const [cost,i]=queue.pop(),q=labels[i]
      // Search a six-minute extra walk for a better line, alongside
      // the best reachable lift. Direct trips cover this whole window.
      if(cost>nearest+360||cost>=(direct?.cost??Infinity))break
      const w=q.block
      if(cost!==best.get(w.ward+':'+q.via))continue
      const finish=(at:Landing)=>{
        const walk=acrossCourt(w,q.at,at)
        if(walk)return {cost:cost+walk.seconds,legs:[...q.legs,walk]}
      }
      if(dest!==undefined){
        const at=w.doors.get(dest)
        const route=at&&finish(at)
        if(route&&route.cost<(direct?.cost??Infinity))direct=route
      }
      const k=rail.board[w.ward]
      if(w.entry&&k>=0){
        const trip=finish(w.entry)
        if(trip&&trip.cost<(choices.get(k)?.cost??Infinity)){
          if(out)trip.legs=returnWalk(trip.legs)
          choices.set(k,trip)
          nearest=Math.min(nearest,trip.cost)
        }
      }
      for(const link of rail.walks.links[w.ward]){
        if(link.walk===q.via)continue
        const sill=w.sills.get(link.walk)
        const path=sill&&finish(sill)
        if(!path||path.cost>nearest+360||path.cost>=(direct?.cost??Infinity))continue
        const next=block(link.to),at=next.sills.get(link.walk)
        const span=at&&crossLink(city,w,next,link)
        if(at&&span)enter({block:next,via:link.walk,at,cost:path.cost+duration(span),legs:path.legs.concat(span)})
      }
    }
    return {choices,direct}
  }
  function journey(from:Destination,to:Destination='port'):Journey|undefined{
    if(from===to)return from==='port'||door(from)?describe(from,to,[]):undefined
    const {choices,direct}=approach(from,to==='port'?undefined:to)
    if(direct&&direct.cost<=36)return describe(from,to,direct.legs)
    const exits=approach(to,undefined,true).choices
    const legs=(choices.size&&exits.size?ride(choices,exits,direct?.cost):undefined)??direct?.legs
    if(legs)return describe(from,to,legs)
  }
  // Keep the relief index lazy. Ordinary commuters do not pay for
  // surveying every roof or checking aircraft approach corridors.
  function charter(address:number):(Journey & {taxi:RoofTaxi})|undefined{
    const taxi=roofTaxi(city,address)
    if(!taxi)return
    const origin=door(address)
    if(!origin)return
    const here=location(origin.block.w,...origin.at.point)
    const legs=airJourney(city,rail.stops[0].at,here,taxi)
    if(legs)return {...describe(address,'port',legs),taxi}
  }
  function stand(id:string,outbound=false){
    return boardingHall(city,rail.stops[0].at,id,outbound)
  }
  return {city,rail,block,door,journey,charter,stand}
}
export type Commuter=ReturnType<typeof commuter>
