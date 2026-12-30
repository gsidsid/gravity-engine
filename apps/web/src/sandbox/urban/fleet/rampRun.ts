import { turnSpeed, wrap, type Driving, type Ring } from '../../citykit/mobility/rampRing.ts'
import type { Pose } from '../../citykit/mobility/rampTurn'
import type { Ride, Tour } from './rampClock'

export type Driver={id:number,number:number}
export type Emit=(p:Pose,driver:Driver,range:number)=>void
const speedSight=2240,stationSight=3270
const local=[0,4,0,3,4,0],regional=[3,2,5,4,3,5,2]
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
const ease=(t:number)=>{
  const u=clamp(t)
  return u*u*(3-2*u)
}
const blink=(time:number,number:number)=>clamp(.5+2.1*Math.sin(8.2*time+number))

export function identity(route:Tour,j:number):Driver{
  const stripe=route.width>6,models=stripe?regional:local
  const code=Math.imul(j+293,1664525)+1013904223
  return {id:models[wrap(code^(code>>>13),models.length)],number:260+wrap(j,1800)+(stripe?1800:0)}
}

export function roadPose(m:Tour['moves'][number],driver:Driver,j:number,age:number):Pose{
  const {lane,plan}=m,{line}=plan
  const {x,z,dx,dz}=line
  const p=lane.vehicle(j,age,driver.id)
  return {x:x+dx*p.x-dz*p.z,y:p.y,z:z+dz*p.x+dx*p.z,
    dx:dx*p.facing,dz:dz*p.facing,grade:p.slope*p.facing,bank:0,
    bend:0,wheel:m.wheel+p.wheel,yaw:m.yaw,brake:p.brake,signal:0}
}

export function circulation(ring:Ring,clock:Driving,elapsed:number,offset:number):Pose{
  const {d,brake}=clock.travel(elapsed)
  const p=ring.point(d)
  return {...p,y:p.y+.014,signal:0,wheel:ring.odometer(d)+offset,yaw:0,brake}
}

// Solve the two gaps on demand, keyed to an absolute civil departure.
// On either side of the turn smoothly take up the shift, so the centre
// lane resumes its scheduled clock and the vehicle keeps rolling.
export function journey(r:Ride,clock:Driving,period:number){
  const {ring,enter,exit,lap,stagger}=r
  const initial=ring.odometer(enter.q),heading=ring.yaw(enter.q)
  const final=ring.odometer(exit.q+ring.length),tail=ring.yaw(exit.q+ring.length)
  const early=enter.q/turnSpeed+stagger,late=lap+exit.q/turnSpeed-stagger
  const events=new Map<number,{start:number,finish:number}>()
  function shifts(j:number){
    let data=events.get(j)
    if(data)return data
    const t=r.phase+j*period
    const start=enter.transfer!.slip(t+stagger),finish=exit.transfer!.slip(t+lap-stagger)
    if(events.size>=64)events.clear()
    events.set(j,data={start,finish})
    return data
  }
  function locate(time:number,j:number,driver:Driver):Pose{
    const t=time-(r.phase+j*period),near=t<319||t>lap-319
    const {start,finish}=near?shifts(j):{start:0,finish:0}
    if(t<early+start){
      const p=enter.sample(t-enter.joint-stagger,start,blink(time,driver.number))
      p.wheel+=r.wheel
      p.yaw+=r.yaw
      return p
    }
    if(t>=late+finish){
      const p=exit.sample(t-late-finish,finish,blink(time,driver.number))
      p.wheel+=r.wheel+enter.wheel+final-initial
      p.yaw+=r.yaw+enter.heading+tail-heading
      return p
    }
    const since=t-early-start,left=late+finish-t
    const phase=t-(start+stagger)*ease(1-since/288)-(finish-stagger)*ease(1-left/288)
    const {d,brake}=clock.travel(phase)
    const p=ring.point(d)
    const indicator=left<4.2?-Math.sign(exit.heading)*blink(time,driver.number):0
    return {...p,signal:indicator,brake,
      wheel:r.wheel+enter.wheel+ring.odometer(d)-initial,
      yaw:r.yaw+enter.heading+ring.yaw(d)-heading}
  }
  return {r,locate,shifts}
}

// The whole tour uses half-open intervals. At a splice precisely one
// stage owns the car, including when a simulation jump lands on the seam.
export function services(tour:Tour,clocks:Map<Ring,Driving>,period:number){
  const entries=tour.rides.map(r=>journey(r,clocks.get(r.ring)!,period))
  const first=tour.moves[0].first,last=tour.moves[tour.moves.length-1].last
  function sample(time:number,emit:Emit,near:(b:Ring,t:number)=>boolean){
    for(const m of tour.moves){
      const n=Math.ceil((time-m.first)/period)
      for(let j=n;time<m.last+period*j;j--){
        if(time<m.first+period*j)continue
        const driver=identity(tour,j),age=time-(m.start+period*j)
        emit(roadPose(m,driver,j,age),driver,
          age<0||age>m.lane.road.duration?stationSight:speedSight)
      }
    }
    for(const q of entries){
      const {r}=q
      const n=Math.ceil((time-r.first)/period)
      for(let j=n;time<r.last+period*j;j--){
        if(time<r.first+period*j)continue
        const age=time-(r.phase+period*j)
        if(!near(r.ring,age))continue
        const driver=identity(tour,j)
        emit(q.locate(time,j,driver),driver,
          age<44||age>r.lap-44?stationSight:1625)
      }
    }
  }
  return {tour,entries,first,last,sample}
}
