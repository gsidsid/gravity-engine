import type { Capital } from '../chart'
import type { Streets } from '../batches'
import type { Passing } from '../carriageways/dispatch'
import type { Eye } from '../../metropolis/intercity'
import type { Interchange } from '../../citykit/orbits/interchange'
import type { Section } from '../../citykit/orbits/traffic'
import { airport } from '../../citykit/mobility/arterial.ts'
import { ring, wrap, type Ring, type Driving } from '../../citykit/mobility/rampRing.ts'
import { timetable } from './servicePath'
import { cadence, itinerary, openings, routes } from './rampClock'
import { circulation, services, type Emit } from './rampRun'
import { register, type Lane } from './rampSeats'

function departures(belt:Ring,clock:Driving,period:number,slots:number[]){
  const {length,chunks,gate}=belt
  const {lap,groups}=clock
  const zones=chunks.map(q=>{
    const first=q.spans[0].a,tail=q.spans[q.spans.length-1].a
    const start=wrap(first.station-gate.station,length)
    const finish=start+tail.station+tail.length-first.station
    const a=clock.at(start),b=clock.at(finish)
    return {q,parts:b>lap?[[a,lap],[0,b-lap]]:[[a,b]]}
  })
  const metres=belt.odometer(length)-belt.odometer(0)
  const visible:number[][]=[]
  let junction=false
  function view(eye:Eye){
    visible.length=0
    junction=(eye.x-gate.x)**2+(eye.z-gate.z)**2+(eye.y-gate.y)**2<4590**2
    for(const {q,parts} of zones){
      if((eye.x-q.x)**2+(eye.y-q.y)**2+(eye.z-q.z)**2>(q.radius+1820)**2)continue
      visible.push(...parts)
    }
  }
  function near(t:number){
    if(t<44||t>lap-44)return junction
    return visible.some(([a,b])=>t>=a-16&&t<b+16)
  }
  function passing(time:number,emit:Emit){
    for(const [a,b] of visible)for(let i=0;i<slots.length;i++){
      const base=time-slots[i],start=Math.ceil((base-a)/period)
      for(let n=start;base-n*period<b;n--){
        const t=base-n*period
        if(t<a)continue
        const code=(wrap(n,groups)*slots.length+i)*1031+29
        const id=code%7===0?4:code%5===1?3:0
        emit(circulation(belt,clock,t,Math.floor(n/groups)*metres+code*.31),
          {id,number:1+(code*47)%230},1625)
      }
    }
  }
  return {belt,clock,slots,view,near,passing}
}

/** Prepare the A1 slots after the existing motorway exchange has fixed
 * its cadence. A survey without both gates keeps its former schedule. */
export function program(city:Capital,chunks:Section[],links:Interchange){
  const {roads,gates}=airport(city)
  if(roads.length!==2||gates.length!==2||gates[0].arms.length!==2)return
  const runs=Array.from(new Set(chunks.map(c=>c.lanes)))
  if(runs.length!==2)return
  const rings=gates.map(gate=>ring(gate,chunks.filter(c=>c.lanes===runs[gate.loop]),links))
  const plans=roads.map(timetable)
  const lines=routes(rings,plans)
  const {period,offset,clear}=cadence(lines)
  const clocks=new Map(rings.map(belt=>[belt,belt.fit(period)]))
  const tours=lines.map((line,i)=>itinerary(line,31+i*offset,clocks))
  const belts=rings.map(belt=>{
    const clock=clocks.get(belt)!
    return departures(belt,clock,period,openings(belt,clock,period,tours))
  })
  const ready=clear>23&&tours.every(t=>t.rides.every(q=>
    q.enter.transfer&&q.exit.transfer&&!q.enter.outside&&!q.exit.outside))
  return {plans,period,clear,tours,belts,clocks,ready}
}

export function ramps(city:Capital,chunks:Section[],links:Interchange){
  const service=program(city,chunks,links)
  if(!service?.ready)return
  const {plans,period,clear,tours,belts,clocks}=service
  const starts=new Map<Lane,number>()
  for(const t of tours)for(const m of t.moves)starts.set(m.lane,m.start)
  for(const plan of plans)register(plan,period,starts)
  const dispatch=tours.map(p=>services(p,clocks,period))
  const through=chunks.map(q=>({...q,lanes:[q.lanes[0],q.lanes[2]]}))
  const near=(belt:Ring,t:number)=>belts[belt.gate.loop].near(t)
  function update(time:number,eye:Eye,streets:Pick<Streets,'visible'>,cars:Passing[]){
    if(!Number.isFinite(time+eye.x+eye.y+eye.z)||Math.abs(time)>Number.MAX_SAFE_INTEGER)return
    const emit:Emit=(p,driver,limit)=>{
      const range=(p.x-eye.x)**2+(p.y+1-eye.y)**2+(p.z-eye.z)**2
      if(range>limit*limit||(range>108**2&&!streets.visible(p.x,p.y+1,p.z,6)))return
      cars.push({...driver,range,p})
    }
    for(const b of belts){
      b.view(eye)
      b.passing(time,emit)
    }
    for(const route of dispatch)route.sample(time,emit,near)
  }
  return {through,period,clear,dispatch,belts,update}
}
