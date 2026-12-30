import type { Route } from '../../citykit/mobility/lines'
import type { timetable } from './servicePath'

export type Schedule=ReturnType<typeof timetable>
export type Lane=Schedule['lanes'][number]

/** A1 vehicles go in the ordinary city traffic stream, so a turn keeps
 * the same body, steering, lights and shadows. The regional renderer
 * retains the four powered lift platforms on the survey's shared clock. */
export const liftSchedule=new WeakMap<Route,Schedule>()

export function register(plan:Schedule,period:number,times:Map<Lane,number>){
  const lanes=plan.lanes.map(lane=>({
    ...lane,mix:[],
    sample(time,first,last,emit){
      const at=times.get(lane)!
      if(first<0)emit(lane.platform(0,time,period,at))
      if(last>plan.line.length)emit(lane.platform(1,time,period,at))
    }
  } satisfies Lane))
  liftSchedule.set(plan.line,{...plan,lanes})
}
