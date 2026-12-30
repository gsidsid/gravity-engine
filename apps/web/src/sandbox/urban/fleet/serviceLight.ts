import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { halo, lowBeam, rearLamp, surfaceLamp } from '../../citykit/mobility/motor/contactLight'
import { beamSpan } from '../../citykit/mobility/motor/beamSpan'
import { EMBER } from '../../light/embers'
import type { Lamp } from '../../light/lamps'
import { pipelineOf } from '../../light/pipeline'
import { lamps } from './schedule'
import { campLamps } from './bodyworkCampFrame'
import { type Alignment, type Run, cab, orient, pickup, saloon } from './servicePath'

const cabHead = [1.584, 1.981, 10.554, 0] as const
const beam = [0.87, 1.02, 1.19], stop = [3.96, 0.181, 0.042]
// Regional roads use the six primary vehicle bodies, followed by the two
// camp carriers in their own slots 6/7. The regular street variants do
// not run here. Use a visible part of each aperture at every draw level.
function guide(headX:number, headY:number, stopX:number, stopY:number, span:number) {
  // Keep the diffuse red lens out of the <130 mm point-marker mode.
  return { headX, headY, stopX, stopY, radius:Math.max(.131, span / Math.sqrt(6)) }
}
const serviceGuides = [
  guide(.552, .6328, .552, .618, .370),   // Riva
  guide(.653, .626, .653, .626, .093),    // twin service pods
  guide(.677, .688, .690, .681, .371),    // tractor
  guide(.6425, .6875, .679, .739, .422),  // stop shuttle
  guide(.552, .6685, .552, .611, .370),   // estate
  guide(.714, .712, .714, .651, .366),    // reefer
  // The middle 100 mm pane is white or red. The outer one signals.
  ...campLamps.map(([x,y]) => guide(x, y, x, y, .100)),
]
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
  const seat = new Float32Array(16)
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
      const [side,level,front,back]=rail ? cabHead :
        p.model<pickup ? lamps[p.model] : campLamps[p.model-pickup]
      const face=serviceGuides[p.model]
      // Use exactly the submitted instance frame, including the signed
      // axle chord on a crest and the full platen travel inside a shaft.
      orient(seat,0,line,p)
      const fx=seat[8], fy=seat[9], fz=seat[10]
      const ux=seat[4], uy=seat[5], uz=seat[6]
      for(let end=0; end<(rail ? 1 : 2); end++) {
        // Both cabs are double-ended. The tail pair changes to markers
        // in the middle of the station dwell when the service reverses.
        const red=rail ? p.brake===1 : end===1
        const gap=rail ? side : end ? face.stopX : face.headX
        const h=rail ? level : end ? face.stopY : face.headY
        const handX=gap*seat[0], handZ=gap*seat[2]
        const lens=end ? back : front, sign=end ? -1 : 1
        const x=seat[12]+fx*lens+ux*h
        const y=seat[13]+fy*lens+uy*h
        const z=seat[14]+fz*lens+uz*h
        const color=red ? stop : beam
        const power=red ? rearLamp(p.brake,rail?1:dipped) : rail ? 970 : 630*dipped
        const clear=rail ? .085 : sign*(p.model===0 || p.model===4 ? .018 : .012)
        const focus=end ? -Math.sqrt(1-.09*.09) : .962
        const dip=end ? .09 : .117
        // An opaque stop housing emits into the rear hemisphere. The
        // normalized axis removes the old 7% isotropic tail component.
        // The track lamps keep their existing line and world-down aim.
        const aimX=focus*fx-(rail ? 0 : dip*ux)
        const aimY=focus*fy-(rail ? dip : dip*uy)
        const aimZ=focus*fz-(rail ? 0 : dip*uz)
        for(let hand=-1;hand<=1;hand+=2) {
          let j=EMBER*haze.count++
          halo(data,j,world,x+hand*handX+clear*fx,y+clear*fy,z+hand*handZ+clear*fz)
          j+=3
          data[j++]=end ? .794*power : power
          data[j++]=color[0]
          data[j++]=color[1]
          data[j++]=color[2]
          data[j++]=rail ? red ? .113 : .234 : end ? face.radius : .182
          data[j++]=aimX
          data[j++]=aimY
          data[j++]=aimZ
          data[j]=0
        }
        if (surfaces===lights.length || distance>92*92) continue
        const lamp=lights[surfaces++]
        // The surface pair starts 85 mm clear of the lens. Tilt the
        // dipped road axis with the actual body, even on a descent.
        const bx=x+sign*.085*fx, by=y+sign*.085*fy, bz=z+sign*.085*fz
        const sx=sign*fx-(rail ? 0 : .08*ux)
        const sy=sign*fy-.08*uy
        const sz=sign*fz-(rail ? 0 : .08*uz)
        const length=red ? .43 : rail ? 6.1 : 3.56
        // Start the Riva's central line after the paired cones overlap
        // to protect its blind badge. The shader restores both origins.
        const overlap=p.model===0 && !end ? gap : 0
        const run=overlap/Math.sqrt(1+.08*.08)
        surfaceLamp(lamp.from,world,bx+run*sx,by+run*sy,bz+run*sz)
        surfaceLamp(lamp.to,world,bx+length*sx,by+length*sy,bz+length*sz)
        if(rail)lamp.opticalPair![3]=0
        else beamSpan(lamp.opticalPair!,world,handX,0,handZ,red,overlap)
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
