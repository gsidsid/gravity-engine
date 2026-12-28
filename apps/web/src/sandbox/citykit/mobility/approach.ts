import type { MotorLink } from './arterial'
import type { Route } from './lines'
import { sections, type Section } from './survey.ts'
import type { StationBox } from '../../simulation/sites'

export type Control='toll'|'security'
export type Bay=Section & {at:number, index:number, control?:Control, works:number, wearing:number}
export type Equipped=Bay & {control:Control}
type Plan={course:Bay[],checks:Equipped[]}
const plans=new WeakMap<Route,Plan>()
const bearing=(line:Route,q:Section)=>(q.x-line.x)*line.dx+(q.z-line.z)*line.dz
const hash=(a:number)=>{
  let i=Math.imul(a^0x7b1fa,0x349871)
  i=Math.imul(i^(i>>>11),0x7feb352d)
  return (i^(i>>>16))>>>0
}

/**
 * Commercial control is outside the port security boundary. Both decks
 * are load bearing seats over a surveyed pier, with a different approach
 * chord for reduced speed paint. The inbound lanes run towards decreasing
 * chainage. A single map drives dressing, survey, lights and occupancy.
 */
export function approachPlan(line:Route):Plan {
  const cached=plans.get(line)
  if(cached)return cached
  const seed=hash(Math.round(line.x*3+line.z*7))
  const course:Bay[]=sections(line).map((p,index)=>{
    const at=bearing(line,p),r=hash(index+seed)
    const occasional=r%29,nearEnd=at<96||line.length-at<96
    // Alternating cuts, utility patches, transverse joints, a few local
    // braking scars. Leave the majority of the running bands untouched.
    const wearing=nearEnd?5:occasional<4?1:occasional<7?2:occasional===7?3:
      occasional===8?4:occasional<13?6:0
    return {...p,index,at,works:0,wearing}
  })
  const checks:Equipped[]=[]
  if((line as MotorLink).atrium&&line.mode===1){
    const feet=line.feet.map(([i])=>i*line.length/(line.profile.length-1))
    const seats=course.filter(q=>Math.abs(q.rise)<.001&&q.length>=44&&q.at>143&&
      line.length-q.at>360&&feet.some(a=>Math.abs(q.at-a)<q.length*.5-14))
    const choose=(type:Control,desired:number)=>{
      const rated=seats.filter(q=>q.at>(checks.at(-1)?.at??-400)+261)
      const q=rated.sort((a,b)=>Math.abs(a.at-desired)-Math.abs(b.at-desired))[0]
      if(!q)return
      q.control=type
      q.wearing=type==='security'?8:9
      checks.push(q as Equipped)
      course[q.index+1].wearing=7
      course[q.index-1].wearing=5
    }
    choose('security',281)
    if(checks.length)choose('toll',checks[0].at+536)
  }
  let next=(line.from<0&&checks.length?checks[1]?.at??checks[0].at:0)+319+seed%425
  for(const q of course){
    if(q.at<next||q.length<51||line.length-q.at<431||q.control||line.mode===3)continue
    const h=hash(seed-q.index)
    q.works=h%2?1:-1
    q.wearing=q.works>0?1:2
    next=q.at+1019+h%1881
  }
  const result={course,checks}
  plans.set(line,result)
  return result
}

// Separate volumes on each side of each live lane. The solid roof
// starts above the vehicle envelope, and ends before the mast at the
// far side of this chord. The thin posts seat on the outside shoulder.
export function* controlBoxes(line:Route,q:Equipped):Generator<{box:StationBox}>{
  const {dx,dz}=line
  function cell(x0:number,x1:number,z0:number,z1:number,lo:number,hi:number):{box:StationBox}{
    const a=(x0+x1)*.5,b=(z0+z1)*.5
    return {box:[q.x+dx*a-dz*b,q.z+dz*a+dx*b,(x1-x0)*.5,(z1-z0)*.5,
      q.y+lo,hi-lo,dx,-dz]}
  }
  const check=q.control==='security',w=check?20.32:15.25
  for(const s of [-1,1]){
    yield cell(-w,w,s*17.69-5.31,s*17.69+5.31,-7.35,check?24.45:19.2)
    yield cell(-w,w,7.2*s-.563,7.2*s+.563,-.22,11.51)
  }
  yield cell(-w,w,-1.441,1.441,-.22,14.35)
  yield cell(-w,w,-14.89,14.89,6.27,check?21.8:16.71)
  yield cell(-w,w,-17.48,17.48,-9.83,-1.46)
}
