import type { State } from '../../urban/carriageways/timetable'
import type { Route } from '../../urban/motorways/timetable'
import { offset, exchange, type Junction } from './alignment.ts'
import { cruise, type Lane, type Passage, type Section } from './traffic.ts'
import { approach, indicator, reach, stagger, traverse, type Driver, type Journey, type Outside } from './weave.ts'

type Registration = (seed:number,slot:number)=>{id:number,number:number}
type Trip = {
  driver:Driver, slot:number, phase:number, span?:Passage, p?:State, signal?:number, rate?:number
}
type Dispatch = { first:number, step:number }
export type Interchange = {
  host:Map<Outside,(slot:number,time:number,elapsed:number)=>Journey|undefined>
  ring:Map<Lane,(slot:number,time:number,phase:number)=>Trip>
  openings:Map<Junction,Dispatch>
}
type Mouth = {
  gate:Junction, lane:Outside, dispatch:Dispatch, at:number, center:number, station:number, initial:number
}
type Plan = Mouth & NonNullable<ReturnType<typeof approach>> & {
  base:number, ratio:number, fixed:boolean
}
const approachTime=40

function gcd(x:number,y:number):number {
  while(y){const r=x%y;x=y;y=r}
  return x
}

// Lock one lift cycle to an integral number of inside-lane headways.
// A coprime slot count guarantees every orbital car visits this lift
// within 'ratio' laps. This bounds the identity lookup after time skips.
// Keep the other two lanes and all actual lift clocks unchanged.
function cadence(lane:Lane,lap:number,mouths:Mouth[]) {
  let score=Infinity
  let best:{anchor:Mouth,count:number,speed:number,ratio:number}|undefined
  for(const anchor of mouths){
    const period=anchor.lane.period*anchor.dispatch.step
    const target=period*lane.speed/(lane.step*cruise)
    for(let ratio=Math.max(2,Math.floor(target)-1);ratio<=Math.min(128,Math.ceil(target)+1);ratio++){
      const headway=period/ratio
      if(headway<7.5||headway>11.6)continue
      for(let count=lane.count;count>=Math.max(3,lane.count-8);count--){
        if(gcd(ratio,count)!==1)continue
        const speed=cruise*lap/(count*headway)
        // Smoothstep's maximum slope is 1.5. The first car exits
        // early and the second arrives late, so any advance needed
        // for a slot is at most half a headway minus the stagger.
        // Preserve the driving clock's bend and grade speed limits.
        if(speed*(1+1.5*(headway*.5-stagger)/approachTime)>cruise)continue
        const cost=Math.abs(speed-lane.speed)+.26*(lane.count-count)
        if(cost>=score||speed<19.8||speed>25.6)continue
        if(!approach(anchor.lane,anchor.at,anchor.initial*speed/cruise))continue
        score=cost
        best={anchor,count,speed,ratio}
      }
    }
  }
  return best
}

function mouthsOf(paths:Route[],spans:Passage[],claims:Map<Outside,Dispatch[]>) {
  const mouths:Mouth[]=[]
  for(const span of spans){
    const gate=span.a.opening
    if(!gate)continue
    const path=paths[gate.road]
    const lane=path?.lanes.find(l=>l.hand===gate.hand&&l.lane===2)
    // A legacy street with no lift schedule can omit arbitrary departures.
    // Only lease a traffic slot if both machines can guarantee its arrival.
    if(!lane?.clock||Math.abs(span.acceleration)>1e-5)continue
    const d=(path.intervals[gate.station-1]+path.intervals[gate.station])*.5
    const at=(lane.hand>0?d:path.length-d)-lane.berth
    if(Math.abs(span.a.length-exchange)>.01||span.a.y!==gate.y||span.b.y!==gate.y)continue
    let assignments=claims.get(lane)
    if(!assignments)claims.set(lane,assignments=[])
    const dispatch={first:assignments.length,step:1}
    assignments.push(dispatch)
    mouths.push({gate,lane,dispatch,at,center:(span.entry+span.exit)*.5,
      station:span.a.station+span.a.length*.5,initial:span.initial})
  }
  return mouths
}

function ringSlot(g:Plan,slot:number){
  return g.fixed?g.base-slot*g.ratio:Math.round(g.base-slot*g.ratio)
}

// Convert the departure number at this opening to its actual lift slot.
// If the two belts have the same winding they may meet one side of a
// single arterial at opposite ends. In that case take alternate loads.
function liftSlot(g:Plan,s:number){
  return g.dispatch.first+s*g.dispatch.step
}

function locate(spans:Passage[],phase:number){
  let lo=0,hi=spans.length
  while(lo+1<hi){
    const mid=(lo+hi)>>>1
    if(spans[mid].entry<=phase)lo=mid
    else hi=mid
  }
  return spans[lo]
}

function connect(mouths:Mouth[],links:Interchange,lane:Lane,spans:Passage[],length:number,plate:Registration){
  const lap=spans[spans.length-1].exit
  const lock=cadence(lane,lap,mouths)
  if(!lock)return
  const {count,speed}=lock,rate=speed/cruise,step=lap/count,headway=step/rate
  const plans:Plan[]=[]
  for(const mouth of mouths){
    const motion=approach(mouth.lane,mouth.at,mouth.initial*rate)
    if(!motion)continue
    const {period,phase}=mouth.lane
    const base=(mouth.center/rate-motion.midpoint+phase-mouth.dispatch.first*period)/headway
    const fixed=mouth===lock.anchor
    plans.push({...mouth,...motion,fixed,
      base:fixed?Math.round(base):base,ratio:fixed?lock.ratio:period*mouth.dispatch.step/headway})
  }
  if(!plans.length)return
  lane.speed=speed
  lane.step=step
  lane.count=count

  const turn=traverse(offset+lane.offset)
  const station=(g:Plan,n:number)=>g.station-Math.floor(n/count)*length
  const history=plans.length*lock.ratio
  // The longitudinal odometer changes reference from the lift berth
  // to unwrapped orbital chainage at the end of the lane change.
  function arrival(g:Plan,n:number,s:number):Driver{
    return {...plate(g.lane.seed,liftSlot(g,s)),origin:g.at-reach+turn.distance-station(g,n)-reach}
  }

  // Each entry represents the most recent successful exchange before
  // a given gate. Cache a fixed number of slots independent of uptime.
  const prior=new Map<number,Driver>()
  function predecessor(index:number,n:number){
    const key=n*plans.length+index
    const known=prior.get(key)
    if(known)return known
    for(let tries=0;tries<history;tries++){
      if(--index<0){n+=count;index=plans.length-1}
      const g=plans[index]
      const s=Math.round((g.base-n)/g.ratio)
      if(ringSlot(g,s)!==n)continue
      const driver=arrival(g,n,s)
      if(prior.size>=512)prior.clear()
      prior.set(key,driver)
      return driver
    }
    // Only reachable once time is too large to represent integer slots.
    // Keep the query bounded even for a malformed simulation clock.
    const g=plans[index]
    return arrival(g,n,Math.round((g.base-n)/g.ratio))
  }

  // Two cars use one open shoulder, staggered longitudinally. Exchange
  // ownership at one shared instant while both are on their own curves.
  // Neither the number of road departures nor the number of slots rises.
  for(const [i,g] of plans.entries()){
    const {lane,lane:{run,duration},first,last,at,v,midpoint}=g
    const other=links.host.get(lane)
    links.openings.set(g.gate,g.dispatch)
    links.host.set(lane,(slot,time,t)=>{
      const s=(slot-g.dispatch.first)/g.dispatch.step
      if(!Number.isInteger(s))return other?.(slot,time,t)
      const n=ringSlot(g,s)
      const event=slot*lane.period-lane.phase+midpoint
      if(time<event){
        const driver=arrival(g,n,s)
        if(t<first.time){
          const distance=first.travel(t)
          const left=first.time-t
          return {driver,distance,wheel:distance,brake:left<first.trim?1:0,airSpeed:first.airSpeed(t),
            signal:left<2?-indicator(time,driver):0}
        }
        const x=(time-event+stagger)*v
        const {p}=turn.cross(g.gate,time,driver,x,at-reach,true,v)
        return {driver,distance:at+x,wheel:p.wheel,signal:p.signal,brake:0,p}
      }
      const driver=predecessor(i,n)
      const start=station(g,n)+driver.origin-reach
      const remaining=duration-t
      if(remaining<last.time){
        const distance=run-last.travel(remaining)
        return {driver,distance,wheel:start+turn.distance+distance-at-reach,
          brake:remaining<last.pull?1:0,airSpeed:last.airSpeed(remaining),signal:0}
      }
      const x=(time-event-stagger)*v
      const {p}=turn.cross(g.gate,time,driver,x,start,false,v)
      return {driver,distance:at+x,wheel:p.wheel,signal:p.signal,brake:0,p}
    })
  }

  links.ring.set(lane,(slot,time,phase)=>{
    let next=0
    while(next<plans.length&&plans[next].center<=phase)next++
    // The nearest mouth may be across station zero. Incoming slots
    // increase by count when walking backwards through the lap splice.
    const ahead=next===plans.length?0:next
    const behind=next===0?plans.length-1:next-1
    const forward=plans[ahead].center-phase+(next===plans.length?lap:0)
    const back=phase-plans[behind].center+(next===0?lap:0)
    const front=forward<back
    const i=front?ahead:behind,g=plans[i]
    const n=slot+(front?(next===plans.length?-count:0):(next===0?count:0))
    const rel=(front?-forward:back)/rate
    if(Math.abs(rel)<approachTime+12){
      const s=Math.round((g.base-n)/g.ratio)
      if(ringSlot(g,s)===n){
        const event=liftSlot(g,s)*g.lane.period-g.lane.phase+g.midpoint
        const entering=time>=event
        const dt=time-event+(entering?stagger:-stagger)
        const driver=entering?arrival(g,n,s):predecessor(i,n)
        const edge=Math.abs(dt)-reach/g.v
        if(edge<=0){
          const start=entering?g.at-reach:station(g,n)+driver.origin-reach
          const {p}=turn.cross(g.gate,time,driver,dt*g.v,start,entering,g.v)
          return {driver,slot,phase,p}
        }
        // Take up at most half a headway plus the stagger over 40 s.
        // Both ends match position and speed. On a climbing approach
        // sample the actual translated tyre point and triangle normal.
        if(edge<approachTime){
          const u=edge/approachTime
          const adjusted=dt+(rel-dt)*u*u*(3-2*u)
          let clock=g.center+adjusted*rate,k=n
          if(clock<0){clock+=lap;k+=count}
          else if(clock>=lap){clock-=lap;k-=count}
          // Slope of the same smooth clock correction. Both ownership
          // changes retain the speed and thus the same slipstream.
          const rateAt=rate*(1+(rel-dt)*6*u*(1-u)*Math.sign(dt)/approachTime)
          return {driver,slot:k,phase:clock,span:locate(spans,clock),rate:rateAt,
            signal:!entering&&edge<2?indicator(time,driver):0}
        }
      }
    }
    return {driver:predecessor(next===plans.length?0:next,slot-(next===plans.length?count:0)),slot,phase}
  })
}

/** Join the scheduled outside motorway lanes to the inner orbital lanes
 * once per prepared capital. The returned functions are random-access. */
export function interchange(paths:Route[],chunks:Section[],plate:Registration):Interchange{
  const links:Interchange={host:new Map(),ring:new Map(),openings:new Map()}
  const rows=new Map<Lane,Passage[]>()
  for(const chunk of chunks){
    const lane=chunk.lanes[0]
    let spans=rows.get(lane)
    if(!spans)rows.set(lane,spans=[])
    spans.push(...chunk.spans)
  }
  const claims=new Map<Outside,Dispatch[]>()
  const surveys=Array.from(rows,([lane,spans])=>({lane,spans,mouths:mouthsOf(paths,spans,claims)}))
  for(const group of claims.values())for(const slot of group)slot.step=group.length
  for(const {lane,spans,mouths} of surveys){
    const tail=spans[spans.length-1].a
    connect(mouths,links,lane,spans,tail.station+tail.length,plate)
  }
  return links
}
