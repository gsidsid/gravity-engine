import type { Gate } from '../../citykit/mobility/interlock'
import { allowance, wrap, type Driving, type Ring } from '../../citykit/mobility/rampRing.ts'
import { pavement } from '../../citykit/mobility/rampSurface.ts'
import { turn, type Turn } from '../../citykit/mobility/rampTurn.ts'
import { mouthSpeed, streetMouth } from './servicePath'
import type { Lane, Schedule } from './rampSeats'

export type Crossing={ring:Ring,enter:Turn,exit:Turn,stagger:number}
type Travel={lane:Lane,plan:Schedule}
type Line={legs:Travel[],transfers:Crossing[],width:number}
const space=(a:number,b:number,m:number)=>Math.abs(a-b-m*Math.round((a-b)/m))

export function routes(rings:Ring[],plans:Schedule[]):Line[]{
  const surfaces=new Map<Gate['arms'][number],ReturnType<typeof pavement>>()
  return [4.5,9.9].map(width=>{
    const road=(i:number,hand:number)=>{
      const plan=plans[i]
      return {plan,lane:plan.lanes.find(l=>l.side===hand*width)!}
    }
    const legs=[road(0,1),road(1,1),road(1,-1),road(0,-1)]
    function bridge(i:number,from:number,to:number){
      const ring=rings[i]
      function path(s:number,enter:boolean){
        const arm=ring.gate.arms.find(a=>a.s===s)!
        let bed=surfaces.get(arm)
        if(!bed)surfaces.set(arm,bed=pavement(ring,arm))
        return turn(ring,arm,bed,width,enter,128+streetMouth,mouthSpeed)
      }
      // At a four-way crossing these paths use opposite sides of the
      // road. A return to the same mouth crosses the same adjacent
      // lane twice. Reserve two distinct gaps, with the exit first.
      const enter=path(from,true),exit=path(to,false)
      // A sharp skew can also bring opposite corner arcs to within
      // one vehicle width. Separate their clocks before assigning slots.
      const stagger=from===to?9.15:enter.q-exit.q<16.5?7.37:0
      return {ring,enter,exit,stagger}
    }
    return {legs,transfers:[bridge(0,-1,1),bridge(1,-1,-1),bridge(0,1,-1)],width}
  })
}

// Follow one plate out of the covered garage, through both rings and
// back to the opposite loading aisle. Station time zero of each road is
// when the vehicle pulls away on the upper deck. Four lower landings,
// including their settling dwell, remain part of the road timetable.
export function itinerary(line:Line,offset:number,clocks?:Map<Ring,Driving>){
  let time=offset,wheel=0,yaw=0
  const moves:({start:number,first:number,last:number,wheel:number,yaw:number}&Travel)[]=[]
  const rides:({phase:number,lap:number,first:number,last:number,wheel:number,yaw:number}&Crossing)[]=[]
  for(const [i,{lane,plan}] of line.legs.entries()){
    const first=i?rides[i-1].last:time-lane.before,last=time+lane.road.duration+lane.after
    moves.push({start:time,first,last,wheel,yaw,lane,plan})
    wheel+=plan.grade.extent-2*streetMouth
    const link=line.transfers[i]
    if(!link)continue
    const {ring,enter,exit,stagger}=link,phase=last-enter.joint-stagger
    const lap=clocks?.get(ring)?.lap??0
    const end=phase+lap+exit.joint-stagger
    rides.push({...link,first:last,last:end,phase,lap,wheel,yaw})
    wheel+=enter.wheel+ring.odometer(exit.q+ring.length)-ring.odometer(enter.q)+exit.wheel
    yaw+=enter.heading+ring.yaw(exit.q+ring.length)-ring.yaw(enter.q)+exit.heading
    time=end+line.legs[i+1].lane.before
  }
  return {moves,rides,width:line.width}
}
export type Tour=ReturnType<typeof itinerary>
export type Ride=Tour['rides'][number]

// Each belt traversal is an integral number of launch intervals. Zero
// laps therefore give the same relative arrival times modulo the cycle.
// Select the shortest cadence that clears all lifts and separates the
// conflicting turn pairs, including a full early or late gap adjustment.
export function cadence(lines:Line[]){
  const min=Math.max(148,Math.ceil(Math.max(...lines.flatMap(p=>p.legs.map(l=>l.lane.cycle))))+1)
  const [a,b]=lines.map(p=>itinerary(p,0).rides.map(q=>q.phase))
  let best={period:min,offset:0,clear:0}
  for(let p=min;p<=min+245;p++){
    const local=Math.min(space(a[0],a[2],p),space(b[0],b[2],p))
    if(local<best.clear)continue
    for(let i=0;i<p;i++){
      const clear=Math.min(local,space(a[0],b[0]+i,p),space(a[2],b[0]+i,p),
        space(a[0],b[2]+i,p),space(a[2],b[2]+i,p),space(a[1],b[1]+i,p)-11)
      if(clear>best.clear)best={period:p,offset:i,clear}
    }
    if(best.clear>=30)return best
  }
  return best
}

// Ordinary traffic continues between the reserved turns. Allocate the
// existing number of through cars proportionally to the free time in
// each interval. At the slowest point even 3.4 s is a 15 m spacing.
export function openings(ring:Ring,clock:Driving,period:number,plans:Tour[]){
  const wave=plans.flatMap(plan=>plan.rides.filter(q=>q.ring===ring).map(q=>({
    time:wrap(q.phase,period),guard:allowance+3.85+q.stagger
  }))).sort((a,b)=>a.time-b.time)
  const slots=wave.map(({time,guard},i)=>{
    const next=wave[(i+1)%wave.length],first=time+guard
    const gap=next.time+(i+1===wave.length?period:0)-next.guard-first
    return {first,gap,size:0}
  })
  const count=Math.ceil(ring.lanes[1].count/clock.groups)
  for(let i=0;i<count;i++){
    let candidate=slots[0],max=0
    for(const p of slots){
      const room=p.gap<0?0:p.size?p.gap/p.size:Infinity
      if(room>max){max=room;candidate=p}
    }
    if(max<3.4)break
    candidate.size++
  }
  return slots.flatMap(({first,gap,size})=>Array.from({length:size},(_,i)=>
    wrap(first+(size===1?gap*.5:i*gap/(size-1)),period))).sort((a,b)=>a-b)
}
