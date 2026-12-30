import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { halo, lowBeam, rearLamp, surfaceLamp } from '../../citykit/mobility/motor/contactLight'
import { beamSpan } from '../../citykit/mobility/motor/beamSpan'
import { EMBER } from '../../light/embers'
import type { Lamp } from '../../light/lamps'
import { pipelineOf } from '../../light/pipeline'
import { lamps } from './schedule'
import { campLamps } from './bodyworkCampFrame'
import { type Alignment, type Run, cab, pickup, saloon } from './servicePath'

const cabHead = [1.584, 1.981, 10.554, 0] as const
const beam = [0.87, 1.02, 1.19], stop = [3.96, 0.181, 0.042]
const limit = 8
type Light = { line:Alignment, run:Run, distance:number }

/** Light the track, lift and nearby haze from actual running light mounts.
 * Retain a bounded nearest set even if a dozen routes are in view. */
export function serviceLight(root: TransformNode) {
  const pipe = pipelineOf(root.getScene())
  if (!pipe) return
  const haze = { root, count: 0, data: new Float32Array(limit*4*EMBER) }
  const { data } = haze
  const lights: Lamp[] = Array.from({length:4},()=>({
    from:new Vector3(), to:new Vector3(), color:[0,0,0], radius:0.32, reach:0, opticalPair:new Float32Array(4),
  }))
  const { frame } = pipe
  const nearest: Light[] = []
  pipe.haze.local.add(haze)
  for(const light of lights) pipe.lamps.add(light)
  function submit(line:Alignment, run:Run, distance:number) {
    if(distance>186*186 || (run.model>=saloon && run.model!==cab)) return
    let j=nearest.length
    while(j && nearest[j-1].distance>distance) j--
    if(j===limit) return
    if(nearest.length===limit) nearest.pop()
    nearest.splice(j,0,{line,run,distance})
  }
  function finish() {
    const world=root.getWorldMatrix()
    const dipped=lowBeam(frame.sunward.y,frame.air)
    haze.count=0
    let surfaces=0
    for (const light of lights) light.reach=0
    for(const {line,run:p,distance} of nearest) {
      const rail=p.model===cab
      const [gap,h,front,back]=rail ? cabHead :
        p.model<pickup ? lamps[p.model] : campLamps[p.model-pickup]
      const u=p.facing*line.dx,v=p.facing*line.dz
      const grade=p.facing*p.slope, pitch=1/Math.hypot(1,grade)
      for(let end=0; end<(rail ? 1 : 2); end++) {
        // Both cabs are double-ended. The tail pair changes to markers
        // in the middle of the station dwell when the service reverses.
        const red=rail ? p.brake===1 : end===1
        const offset=end ? back-0.085 : front+0.085
        const along=(offset-h*grade)*pitch
        const x=line.x+line.dx*p.x-line.dz*p.z+along*u
        const y=p.y+(h+offset*grade)*pitch
        const z=line.z+line.dz*p.x+line.dx*p.z+along*v
        const color=red ? stop : beam
        const power=red ? rearLamp(p.brake,rail?1:dipped) : rail ? 970 : 630*dipped
        for(let hand=-1;hand<=1;hand+=2) {
          let j=EMBER*haze.count++
          halo(data,j,world,x+hand*gap*v,y,z-hand*gap*u)
          j+=3
          data[j++]=power
          data[j++]=color[0]
          data[j++]=color[1]
          data[j++]=color[2]
          data[j++]=red ? 0.113 : rail ? 0.234 : 0.182
          const focus=(end ? -0.704 : 0.962)*pitch
          data[j++]=focus*u
          data[j++]=focus*grade-0.117
          data[j++]=focus*v
          data[j]=0
        }
        if (surfaces===lights.length || distance>92*92) continue
        const lamp=lights[surfaces++]
        const length=(red ? 0.43 : rail ? 6.1 : 3.56)*pitch
        const a=end ? -length : length
        surfaceLamp(lamp.from,world,x,y,z)
        surfaceLamp(lamp.to,world,x+a*u,y+a*grade-length*0.08,z+a*v)
        // This pool is reused across buses, work vehicles and metro cabs.
        // Train projectors retain the long line source over the track.
        if(rail)lamp.opticalPair![3]=0
        else beamSpan(lamp.opticalPair!,world,gap*v,0,-gap*u,red)
        lamp.reach=red ? 2.97 : rail ? 12.2 : 7.42
        for(let k=0;k<3;k++) lamp.color[k]=color[k]*power*0.000057
      }
    }
    nearest.length=0
  }
  const dispose=()=>{
    pipe.haze.local.delete(haze)
    for (const light of lights) pipe.lamps.delete(light)
  }
  root.onDisposeObservable.addOnce(dispose)
  return { submit, finish, dispose }
}
