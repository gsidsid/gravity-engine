/** The line clock is the sole owner of stop and reversal times. These
 * fields are a structural subset of the tram and P1 timetable entries. */
type Dwell = { s:number, offset:number, cycle:number, duration:number, wait:number }

export const sillHeight=1.35
export const sillEdge=2.7225
export const sillFlat=2.685
export const aisleEdge=2.301
export const aisleHeight=1.39
export const doorStation=5.324
export const plugLift=.017
export const plugStroke=1.038

/** Signed by the boarding side in the line frame. A train changes ends,
 * never sides. Only the far P1 platform is an island. At each reversal
 * leave 1.1 s at both ends of the dwell to apply and prove the locks. */
export function doorDemand(train:Dwell,time:number,shuttle:boolean) {
  const {s,wait,duration,cycle,offset}=train
  const elapsed=time-offset
  const phase=elapsed-cycle*Math.floor(elapsed/cycle)
  const city=Math.abs(phase-duration)
  const port=Math.min(phase,cycle-phase)
  const release=wait*.5-Math.min(city,port)-1.1
  if(release<=0)return 0
  return (shuttle&&city<port?-s:s)*Math.min(1,release/2.12)
}
