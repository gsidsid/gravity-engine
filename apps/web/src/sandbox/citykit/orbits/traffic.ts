import type { Eye } from '../../metropolis/intercity'
import type { Passing } from '../../urban/carriageways/dispatch'
import type { Streets } from '../../urban/batches'
import type { Orbit, Span } from './survey'
import type { Interchange } from './interchange'
import { elevation, grade, slope, type Grade } from './grade.ts'

export type Section = {
  spans:Passage[], x:number, y:number, z:number, radius:number,
  start:number, end:number, lanes:Lane[], length:number
}
export type Lane = { speed:number, step:number, count:number, offset:number, index:number }
export type Passage = Span & { entry:number, exit:number, initial:number, acceleration:number, road:Grade }
export const cruise=28.12

// Integrate a driving clock over physical distance. Limit the outside
// lane to 2.24 m/s² in bends and ease the speed down on steep ramps.
// Forward and backward passes wrap the origin to keep both the braking
// and pull-away profiles continuous over the closing joint.
function timetable(loop:Orbit) {
  const n=loop.spans.length
  const square=new Float64Array(n).fill(cruise*cruise)
  for(let i=0;i<n;i++) {
    const {a,b}=loop.spans[i]
    const change=b.tangent-a.tangent
    const bend=Math.abs(Math.atan2(Math.sin(change),Math.cos(change)))/a.length
    const limit=Math.min((cruise-47*Math.abs(b.y-a.y)/a.length)**2,2.24/Math.max(1e-7,bend))
    square[i]=Math.min(square[i],limit)
    square[(i+1)%n]=Math.min(square[(i+1)%n],limit)
  }
  for(let k=0;k<2*n;k++){
    const i=k%n,j=(i+1)%n
    square[j]=Math.min(square[j],square[i]+2*1.37*loop.spans[i].a.length)
  }
  for(let k=2*n-1;k>=0;k--){
    const i=k%n,j=(i+1)%n
    square[i]=Math.min(square[i],square[j]+2*1.81*loop.spans[i].a.length)
  }
  let time=0
  return loop.spans.map(({a,b,web},i):Passage=>{
    const j=(i+1)%n,entry=time
    const initial=Math.sqrt(square[i]),end=Math.sqrt(square[j])
    const duration=2*a.length/(initial+end)
    time+=duration
    return {a,b,web,entry,exit:time,initial,acceleration:(end-initial)/duration,road:grade(a,b)}
  })
}

export function sections(loops:Orbit[]) {
  const slices:Section[]=[]
  for(const loop of loops){
    const lanes:Lane[]=[]
    const {length}=loop
    const schedule=timetable(loop)
    const seconds=schedule[schedule.length-1].exit
    for(let i=0;i<3;i++){
      const count=Math.max(2,Math.round(length/(192+i*22)))
      lanes.push({speed:23.2+i*2.46,count,step:seconds/count,offset:(i-1)*3.76,index:i})
    }
    let begin=0
    while(begin<loop.spans.length){
      let end=begin+1
      const a=loop.spans[begin].a
      while(end<loop.spans.length&&loop.spans[end].a.station-a.station<2560)end++
      const spans=schedule.slice(begin,end)
      const b=spans[spans.length-1].b
      const finish=spans[spans.length-1].exit
      const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,z=(a.z+b.z)*.5
      let radius=Math.hypot(b.x-x,b.y-y,b.z-z)
      for(const {a:p} of spans)radius=Math.max(radius,Math.hypot(p.x-x,p.y-y,p.z-z))
      slices.push({spans,x,y,z,radius:radius+21,start:spans[0].entry,end:finish,lanes,length})
      begin=end
    }
  }
  return slices
}

/** Query only those departure slots inside a visible section. Closing
 * distance is an integral number of headways so a car crossing the last
 * splice continues on the first one with the same plate and wheel phase. */
export function circulate(chunks:Section[],streets:Pick<Streets,'visible'>,time:number,eye:Eye,traffic:Passing[],links?:Interchange) {
  if(!Number.isFinite(time+eye.x+eye.y+eye.z))return
  for(const q of chunks){
    const paired=links?.ring.get(q.lanes[0])
    // A synchronized slot may be up to 6.84 s ahead of its usual
    // section. Only expand the broad phase for the participating lane.
    const radius=q.radius+(paired?1810:1630)
    const far=(eye.x-q.x)**2+(eye.z-q.z)**2+(eye.y-q.y)**2
    if(far>radius*radius)continue
    for(const lane of q.lanes){
      const {speed,step,count,offset,index}=lane
      const transfer=index===0?paired:undefined
      if(!transfer&&far>(q.radius+1630)**2)continue
      const start=(time*speed+index*67)/cruise
      // A quotient just above an integer must not duplicate the same
      // car at station zero and at the end of the last section.
      const first=Math.ceil((q.start-start)/step-1e-9),last=Math.ceil((q.end-start)/step-1e-9)
      let i=0
      for(let slot=first;slot<last;slot++){
        const t0=start+slot*step
        while(i<q.spans.length-1&&q.spans[i+1].entry<=t0)i++
        const trip=transfer?.(slot,time,t0)
        if(trip?.p){
          const {p,driver}=trip
          const range=(eye.x-p.x)**2+(eye.z-p.z)**2+(eye.y-p.y)**2
          if(range<=1625**2&&(range<=75**2||streets.visible(p.x,p.y+1,p.z,6))){
            traffic.push({id:driver.id,number:driver.number,range,p})
          }
          continue
        }
        const {a,b,initial,acceleration,entry,road}=trip?.span??q.spans[i]
        const seconds=(trip?.phase??t0)-entry
        const u=Math.max(0,Math.min(1,seconds*(initial+.5*acceleration*seconds)/a.length))
        const x0=a.x-Math.sin(a.tangent)*offset,z0=a.z+Math.cos(a.tangent)*offset
        const x1=b.x-Math.sin(b.tangent)*offset,z1=b.z+Math.cos(b.tangent)*offset
        const x=x0+(x1-x0)*u,z=z0+(z1-z0)*u
        const plane=slope(road,x,z),y=elevation(road,x,z,plane)+.014
        const range=(eye.x-x)**2+(eye.z-z)**2+(eye.y-y)**2
        if(range>1625**2||(range>75**2&&!streets.visible(x,y+1,z,6)))continue
        const angle=Math.atan2(Math.sin(b.tangent-a.tangent),Math.cos(b.tangent-a.tangent))
        const t=a.tangent+angle*u,dx=Math.cos(t),dz=Math.sin(t)
        const code=((slot%count+count)%count)*1031+index*29
        const id=index===0?[2,4,0,3,5][code%5]:code%7===0?4:index===1&&code%5===1?3:0
        const wheel=a.station+u*a.length-Math.floor((trip?.slot??slot)/count)*q.length+(trip?.driver.origin??code*.31)
        const brake=Math.max(0,Math.min(1,(-acceleration-.21)*.74))
        traffic.push({
          id:trip?.driver.id??id,number:trip?.driver.number??1+(code*47)%230,range,
          p:{x,y,z,dx,dz,bend:-angle/a.length,yaw:0,
            airSpeed:(initial+acceleration*seconds)*(trip?.rate??speed/cruise),
            grade:plane.dx*dx+plane.dz*dz,signal:trip?.signal??0,brake,wheel},
        })
      }
    }
  }
}
