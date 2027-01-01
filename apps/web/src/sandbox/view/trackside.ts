import { Matrix, Vector3 as V } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import { pitch, type Motion } from '../port/fabrication'
import { pipelineOf } from '../light/pipelineRegistry.ts'
import { trackCourse } from '../renderer/motionDetail.ts'
import { assignedRole, assignedSite, serviceCircuits, streetOccupied } from '../port/traffic'
import { districts, footprints, transferQuays, type Footprint } from '../port/layout'
import { arcticBounds } from '../port/arcticPlan'
import { quayStations } from '../port/logistics'
import type { Terminal } from '../motorpool/index'
import type { dolly, Lens } from './dolly'
import { smooth,lerp } from './navigation'
import { RADIUS } from '../simulation/schema'
import { clamp } from '../simulation/frames'

import type {Flying} from './airTraffic'
type Site={routes:Motion[],base:number,flights?:Flying[]}
function flying(track:Motion):track is Flying{return 'lane' in track}
function service(track:Motion){
   return flying(track)?track.lane.fleet:assignedRole(track)
}
function aim(track:Motion){return flying(track)?0:focusHeight}
type Look=ReturnType<typeof dolly>
const focusHeight=1.61,carrierRange=20

// The long ground-level taxi lanes run north/south. Their sightlines can
// pass through a quay even when the eye itself is well beyond the wall.
// Keep a small set of flanking solids in port metres. Use the fabricated
// quay setbacks here: the broader flight envelopes include part of the road.
const taxiEdge=Math.max(...districts.taxi.map(([x,,w])=>Math.abs(x)+w))
const shoulders:Record<Terminal,Footprint[]>={
 range:[...transferQuays,...footprints.filter(p=>
   Math.abs(p[0])-p[2]<taxiEdge+carrierRange&&!districts.taxi.includes(p)&&!districts.approach.includes(p))],
 frost:arcticBounds.filter(([,,w,d])=>w<=4&&d<=4),
 // Dispatch floodlight rows from copper/transit.ts. The mast heads
 // overhang slightly inward above their 77 m centres.
 copper:[[-77,0,2,272,13],[77,0,2,272,13]]
}

// The elevated collectors have lift platforms just off the painted lane.
// Resolve their placement once from the same cargo manifest as the scene.
let platforms:Footprint[]|undefined
function nearbyLifts(){
 if(platforms)return platforms
 const roads=serviceCircuits()
 platforms=[]
 for(const [kind,x,y,z] of quayStations()){
   if(kind==='lift'&&streetOccupied(roads,x,y,z,carrierRange,carrierRange,6))
     platforms.push([x,z,1.9,3.1,y+6])
 }
 return platforms
}

function clearShoulder(track:Motion,x:number,y:number,z:number,range:number,back:V){
 const site=assignedSite(track)
 if(!site)return
 const walls=site==='range'&&y>1?nearbyLifts():shoulders[site]
 const side=Math.sign(back.x)
 let limit=range+3
 for(const [u,v,w,d,height] of walls){
   const gap=(u-x)*side-w
   if(gap<0||gap>=limit+1||height<=y+.5)continue
   // Rise and forward travel grow together as the boom swings sideways.
   // Beyond this run even a deflected ray has cleared a short obstacle.
   // Keep a full arm length in reserve when looking level or down.
   const rise=Math.max(0,height-y-focusHeight+.45)
   const run=clamp(Math.sign(v-z)*back.z*rise/Math.max(.04,back.y),0,range)
   const reach=lerp(range,run,smooth(.04,.2,back.y))
   const off=Math.abs(v-z)-d-reach
   // A spatial taper anticipates the wall before the next bend. No
   // per-frame damping state survives a seek or reversal of time.
   const taper=y>1?18:30
   if(off>taper)continue
   limit=Math.min(limit,lerp(Math.max(.75,gap-.6),range+3,smooth(0,taper,off)))
 }
 const requested=Math.abs(back.x),cap=limit/range
 if(requested<cap-.08)return
 // Swing along the wall on the same sphere around the original target.
 // Pre-lift only very low grazing input. This leaves a unique up direction
 // even when the pilot turns directly toward a wall from level flight.
 back.y+=Math.max(0,.22-back.y)*smooth(-.08,0,requested-cap)
 back.normalize()
 const normal=Math.abs(back.x),width=.025
 const edge=Math.min(normal,cap)-Math.max(0,width-Math.abs(normal-cap))**2/(4*width)
 if(edge>=normal)return
 const scale=Math.sqrt((1-edge*edge)/(back.y*back.y+back.z*back.z))
 back.set(side*edge,back.y*scale,back.z*scale)
}

// This camera reads the same simulation clock and Motion functions as the
// fleet. Looking at a carrier neither pauses the pilot nor flies the ship.
export function trackside(scene:Scene,camera:Camera,canvas:HTMLCanvasElement){
 let request=new URLSearchParams(location.search).get('follow')
 const placement=new Float32Array(16)
 let fleet:Site|undefined,subject:Motion|undefined
 let canPick=false,clock=0,startYaw=0,startTilt=0,weight=0,locked=false
 const origin=V.Zero(),identity=Matrix.Identity()
 const host=canvas.parentElement!
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 function acquire(track:Motion,az:number,beta:number){
    subject=track;startYaw=az;startTilt=beta;locked=true
 }
 function abandon(immediate=false){
   request=null
   locked=false
   if(immediate){
     if(subject)pipelineOf(scene)?.motion.leave()
     subject=undefined;weight=0;delete host.dataset.follow
   }
 }
 const manual=(event:KeyboardEvent)=>{
   if(event.altKey||event.metaKey||event.isComposing)return
   if(event.code==='Escape'&&subject&& !host.classList.contains('overlay')){
      event.stopImmediatePropagation()
      abandon(true)
      return
   }
   if(/^(Escape|Space|Enter|Key[QEWASDZXCFTMRV]|ShiftLeft|ShiftRight|ControlLeft|ControlRight|Digit[1-4])$/.test(event.code))abandon(true)
 }
 function locate(t:Motion){
   const [x,y,z]=t(clock)
   return origin.add(new V(x,y+aim(t),z))
 }
 function doubleClick(e:MouseEvent){
    if(!canPick||!fleet||e.button!==0)return
    if(locked){abandon();return}
    const bounds=canvas.getBoundingClientRect()
    const viewport=camera.viewport.toGlobal(bounds.width,bounds.height)
    let winner:Motion|undefined,best=Infinity
    for(const track of fleet.flights?fleet.routes.concat(fleet.flights):fleet.routes){
      if(!service(track))continue
      const q=locate(track)
      const p=V.Project(q,identity,scene.getTransformMatrix(),viewport)
      if(p.z<0||p.z>=1)continue
      const distance=V.Distance(camera.globalPosition,q)
      const tolerance=clamp((flying(track)?track.scale*6.4:2.6)*bounds.height/(camera.fov*Math.max(1,distance)),7,46)
      const score=Math.hypot(p.x+bounds.left-e.clientX,p.y+bounds.top-e.clientY)
      if(score<tolerance&&score<best){winner=track;best=score}
    }
    if(winner)acquire(winner,yaw,tilt)
 }
 let yaw=0,tilt=0
 canvas.addEventListener('dblclick',doubleClick)
 window.addEventListener('keydown',manual,true)
 return {
    apply(lens:Look,exterior:Lens,site:Site|undefined,offset:readonly number[]|undefined,
          altitude:number,time:number,dt:number,level:number,enabled:boolean){
      yaw=exterior.alpha;tilt=exterior.beta;clock=time
      canPick=enabled&&!!offset&&Math.abs(level-2)<.015&&lens.height<7500
      if(fleet&&fleet.routes!==site?.routes)abandon(true)
      fleet=enabled&&level>1.55&&level<2.54?site:undefined
      if(!fleet||!offset){if(subject)abandon(true);return}
      origin.set(-offset[0],fleet.base-altitude,-offset[1])
      if(request){
        const [role,serial]=request.split('.')
        const tracks=(fleet.flights?fleet.routes.concat(fleet.flights):fleet.routes).filter(t=>service(t)===role)
        // Pick an approachable route near the flight line. Preserve it
        // through bends and seeks rather than continually picking anew.
        tracks.sort((a,b)=>locate(a).lengthSquared()-locate(b).lengthSquared())
        const pick=tracks[Number(serial??0)]
        request=null
        if(pick){acquire(pick,yaw,tilt);weight=1}
      }
      if(!subject)return
      if(Math.abs(level-2)>.08)locked=false
      weight=reduced.matches?Number(locked):clamp(weight+(locked?1:-1)*dt*(locked?1.55:3.25))
      if(weight===0){abandon(true);return}
      const k=smooth(0,1,weight)*smooth(1.55,2,level)*(1-smooth(2,2.54,level))
      const role=service(subject)
      if(k>.5&&role){if(host.dataset.follow!==role)host.dataset.follow=role}
      else if(host.dataset.follow)delete host.dataset.follow
      const pose=subject(clock)
      const [x,y,z,turn=0]=pose
      const motion=pipelineOf(scene)?.motion
      if(motion){
        if(flying(subject))motion.leave()
        else{pitch(pose,placement,0);motion.follow(subject,placement)}
      }
      const facing=turn*Math.PI*.5
      const az=facing+(flying(subject)?.878:1.064)-(yaw-startYaw)
      const el=clamp((flying(subject)?.313:.262)+startTilt-tilt,flying(subject)?-.43:-.053,1.45)
      const back=new V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el))
      const at=origin.add(new V(x,y+aim(subject),z))
      const range=flying(subject)?32.5*subject.scale:role==='carrier'?carrierRange:role==='tug'?12.8:15.7
      if(!flying(subject))clearShoulder(subject,x,y,z,range,back)
      const close=at.add(back.scale(range))
      const view=lens.view
      const target=view.eye.add(view.nose.scale(lens.range))
      const next=V.Lerp(view.eye,close,k)
      // Lift over working space on a free camera transfer.
      next.y+=Math.min(180,V.Distance(view.eye,close)*.22)*4*k*(1-k)
      const look=V.Lerp(target,at,k).subtract(next)
      lens.range=look.length()
      look.normalize()
      const right=V.Cross(look,V.Up())
      if(right.lengthSquared()>.00001)view.roof=V.Cross(right,look).normalize()
      lens.center.subtractInPlace(next.subtract(view.eye).scale(1/RADIUS))
      lens.height=(lens.center.length()-1)*RADIUS
      view.eye=next;view.nose=look
      lens.fov=lerp(lens.fov,.713,k)
      return trackCourse(subject,clock,[x,y,z],k)
    },
    abandon,
    dispose(){
      abandon(true)
      window.removeEventListener('keydown',manual,true)
      canvas.removeEventListener('dblclick',doubleClick)
    }
 }
}

