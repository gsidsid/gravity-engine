import type { ramps } from '../../urban/fleet/ramp'
import type { Arm, Gate } from './interlock'
import { shoulder } from './interlock.ts'
import { coursePoint, courses } from './interlockDeck.ts'
import { axis } from './rampSurface.ts'

export type Timetable=NonNullable<ReturnType<typeof ramps>>
export const animated=new WeakSet<Gate>()
export const line=5.128,pitch=.928
export const stop=0,caution=1,clear=2

// The registration, cut and compass are common to the fixed bracket
// and its three removable coloured inserts. Forward always faces the
// driver. The arrow follows the winding of the survey's one-way belt.
export function signals(gate:Gate,arm:Arm){
  const joint=courses(arm)[4]
  return [true,false].map(radial=>{
    const side=arm.s*(radial?-1:1)
    const base=coursePoint(arm,joint,side*shoulder,0,.928)
    const u=radial?arm.s:-gate.tx,v=radial?0:-gate.tz
    const [dx,dz]=axis(gate,u,v),[x,z]=axis(gate,base[0],base[2])
    const arrow=radial?-arm.s*Math.sign(gate.tz):0
    return {base,u,v,dx,dz,x:gate.x+x,y:gate.y+base[1]+line,z:gate.z+z,arrow}
  })
}

export function controls(service:Timetable){
  const {dispatch,period}=service
  return service.belts.flatMap(({belt:{gate}})=>gate.arms.map(arm=>{
    const heads=signals(gate,arm)
    const row=courses(arm)[6]
    const approaches=dispatch.flatMap(route=>route.entries.flatMap(({r,shifts})=>{
      return [r.enter,r.exit].filter(path=>path.arm===arm).map(path=>{
        const phase=r.phase+(path.enter?r.stagger:r.lap-r.stagger)
        const crossing=phase+path.transfer!.time
        const bar=coursePoint(arm,row,-arm.s*path.width)[0]
        return {path,phase,crossing,shifts,bar}
      })
    }))
    // The shoulder light governs the one conflicting lane. Reserve
    // that lane only while a car is actually passing across it. The
    // independent through clocks resume between the two turns at a T.
    function at(time:number){
      let inbound=stop,flank=clear
      for(const {path,phase,crossing,shifts,bar} of approaches){
        const j=Math.round((time-crossing)/period)
        if(Math.abs(time-crossing-j*period)>32)continue
        const t=time-j*period
        const event=shifts(j),slip=path.enter?event.start:event.finish
        const delta=t-crossing-slip
        if(Math.abs(delta)<=1.69)flank=stop
        else if(delta<0&&delta>=-3.78)flank=Math.min(flank,caution)
        if(!path.enter||delta>3.04)continue
        if(delta>1.84){inbound=Math.max(inbound,caution);continue}
        // Measure the release against the painted stop bar while the
        // approaching car is still on its own receiving apron.
        if(delta>=-3.86){inbound=clear;continue}
        const elapsed=t-phase-path.joint
        if(elapsed<0)continue
        const p=path.sample(elapsed,slip,0)
        const distance=arm.s*((p.x-gate.x)*gate.dx+(p.z-gate.z)*gate.dz-bar)
        if(distance<=17.4)inbound=clear
      }
      return [inbound,flank] as const
    }
    return {gate,arm,heads,approaches,at}
  }))
}
