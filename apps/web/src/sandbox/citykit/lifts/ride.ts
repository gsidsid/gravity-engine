import { type Bank, stroke, supply } from './survey.ts'

// A jerk-free start and stop. The cubic speed ramp integrates to half
// its peak distance. Both travel times allow the cars to clear completely
// before the carrier returns. The state is a pure function of city time.
const maxSpeed=12.5
const ramp=6.72
const loading=5.493
const seat=1.46
const unload=4.82
function hoist(rise:number){
  const peak=Math.min(maxSpeed,Math.sqrt(rise*maxSpeed/ramp))
  const start=ramp*peak/maxSpeed
  const seconds=rise/peak+start
  return {peak,start,seconds,rise}
}
type Hoist=ReturnType<typeof hoist>
export function cycle(bank:Bank) {
  const first=hoist(bank[0].rise),last=hoist(bank[1].rise)
  const period=Math.max(first.seconds,last.seconds)*2+seat+loading+unload+1.62
  return { first,last,period }
}
function motion(lift:Hoist,t:number) {
  const {seconds,start,peak,rise}=lift
  if(t<=0)return 0
  if(t>=seconds)return rise
  const mirrored=t>seconds*.5
  const a=mirrored?seconds-t:t, u=a/start
  const z=peak*(a>=start ? a-start*.5 : a*u*u*(1-u*.5))
  return mirrored?rise-z:z
}

export type Carry=(x:number,z:number,c:number,s:number,height:number)=>void
export type Cycle=ReturnType<typeof cycle>
// Subtracting a route duration and a dispatch offset in opposite
// orders can disagree by a few ulps at the exact handover. Let the
// road own the shared instant and return the same slot on either side.
export const handover = 1e-7
export function stop(clock:Cycle,atStart:boolean,time:number){
  const {period}=clock
  const lift=atStart?clock.first:clock.last
  const {rise,seconds}=lift
  const a=time-period*Math.floor(time/period)
  const next=period-a
  // An incoming trip is the time reverse of an outgoing one. Positive
  // phase starts the moment the wheels begin rolling on the carrier.
  const drop=a<unload+seconds ? motion(lift,a-unload) : motion(lift,next-seat)
  const loaded=next>handover && next<seconds+seat+loading
  const f=Math.min(1,Math.max(0,(next-seconds-seat)/loading))
  const retreat=(supply-stroke)*f*f*(3-2*f)
  const airSpeed=Math.abs(supply-stroke)*6*f*(1-f)/loading
  return {drop:Math.min(rise,drop),loaded,retreat,airSpeed}
}
