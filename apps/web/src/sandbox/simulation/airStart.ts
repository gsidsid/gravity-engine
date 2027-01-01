import { launch_roofs } from '../../pkg/gravity.js'
import { landingGeometry } from '../undercarriage/layout.ts'
import { local, rotate } from './frames.ts'
import type { Airframe } from './airframe.ts'
import type { Pose, Triple } from './schema.ts'
import type { WorldKey } from './worlds.ts'

/** A stationary low launch can straddle two roofs. The requested AGL
 * stays relative to the centre. Only raise it if another solid would
 * actually meet the wings, pressure hull or deployed wheels. */
export function clearAirStart(world:WorldKey, east:number, south:number, requested:number,
  position:Triple, pose:Pose, gear:boolean, frame:Airframe, reach:number) {
  const key=JSON.stringify(world)
  const peak=launch_roofs(key,new Float64Array([east,south,reach,reach,requested+reach]))[0]
  if(peak < requested-reach)return requested

  const horizon=local(position)
  const project=(p:Triple)=>horizon.project(rotate(pose.attitude_xyzw,p))
  const rows:number[]=[], floors:number[]=[]
  // Split each convex piece into narrow chart strips. Extrema on either
  // edge lie on a segment between two vertices. The whole wing's bounding
  // box would include buildings forward of its swept leading edge.
  function include(points:Triple[]) {
    const local=points.map(project)
    const min=Math.min(...local.map(p=>p[0])),max=Math.max(...local.map(p=>p[0]))
    const count=Math.max(1,Math.ceil((max-min)/.45))
    for(let i=0;i<count;i++){
      const left=min+(max-min)*i/count, right=min+(max-min)*(i+1)/count
      let low=Infinity, high=-Infinity, north=Infinity, southmost=-Infinity
      const take=(y:number,z:number)=>{
        low=Math.min(low,y);high=Math.max(high,y)
        north=Math.min(north,z);southmost=Math.max(southmost,z)
      }
      for(const a of local){
        if(a[0]>=left&&a[0]<=right)take(a[1],a[2])
        for(const b of local){
          if(b[0]<=a[0]||a[0]>=right||b[0]<=left)continue
          const edge=(x:number)=>{
            const t=(x-a[0])/(b[0]-a[0])
            take(a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]))
          }
          if(a[0]<left)edge(left)
          if(b[0]>right)edge(right)
        }
      }
      rows.push(east+(left+right)*.5,south+(north+southmost)*.5,(right-left)*.5,(southmost-north)*.5,high)
      floors.push(low)
    }
  }
  for(const part of frame.parts)include(part.points_m)
  const [u,v]=landingGeometry.padHalf
  for(const [x,y,z] of gear?landingGeometry.feet:landingGeometry.motors)
    include([[x-u,y,z-v],[x+u,y,z-v],[x-u,y,z+v],[x+u,y,z+v]])

  const spans=Float64Array.from(rows)
  let at=requested
  // A lift over one parapet can meet a higher bridge. Recheck the
  // underside with the new crown before accepting the stationary pose.
  for(let step=0;step<12;step++){
    for(let i=4;i<rows.length;i+=5)spans[i]=at+rows[i]+.3
    const roofs=launch_roofs(key,spans)
    let next=at
    for(let i=0;i<roofs.length;i++)next=Math.max(next,roofs[i]-floors[i]+.3)
    if(next===at)return at
    at=next
  }
  throw Error('No clear air start above this structure. Choose a higher start.')
}
