import { clamp } from '../simulation/frames.ts'
import type { Mission } from '../simulation/schema.ts'
import type { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'

export const stops={maneuver:0,cockpit:1,ship:2,distant:3,orbit:4}
export type Band='maneuver'|'cockpit'|'ship'|'orbit'
export type Camera='track'|'chase'|'station'|'range'|'pilot'

// The dolly can take several frames to cross into the cabin. A second
// press during that trip must advance past the already requested view.
export function cycleCamera(current:Camera,target:Band,mission:Mission):Camera{
 if(target==='cockpit'||target==='maneuver')return 'chase'
 if(current==='track'||current==='pilot')return 'pilot'
 if(current==='chase'&&mission==='landing')return 'range'
 if(current==='chase'&&mission==='station')return 'station'
 return 'track'
}

/** The lens needs this frame's drag before it chooses the view. Return true
 * if we consumed the update that scene.render would normally perform. */
export function updateFlightCamera(camera:ArcRotateCamera){
 const scene=camera.getScene()
 if(scene.activeCamera!==camera||scene.activeCameras?.length||camera.cameraRigMode)return false
 camera.update()
 return true
}
export function smooth(a:number,b:number,x:number){
 const t=clamp((x-a)/(b-a))
 return t*t*(3-2*t)
}
export const lerp=(a:number,b:number,k:number)=>a+(b-a)*k
export const logLerp=(a:number,b:number,k:number)=>a*Math.pow(b/a,k)
export function wheelPixels(delta:number,unit:number,page:number){
 if(!Number.isFinite(delta))return 0
 return delta*(unit===1?20:unit===2?page:1)
}

// Separate useful optical ranges from deliberate changes of camera. A
// single high-resolution trackpad impulse can never skip a view. At an end
// stop keep a short, signed overtravel budget. It expires without moving
// the camera if the gesture ends, and is cancelled by any reversal.
export const lenses={close:1.72,far:3,nearOrbit:3.74,farOrbit:4.64}
const detent=610
const speedScale={ship:2190,orbit:3200,cockpit:1,maneuver:1}
const limit=(x:number)=>clamp(x,0,lenses.farOrbit)
export function navigation(initial:number=stops.ship){
 let level=initial,destination=initial,speed=0,idle=0,pressure=0,latch=false
 let band:Band=at(level)
 function at(x:number):Band{
   if(x<.105)return 'maneuver'
   if(x<1.48)return 'cockpit'
   return x>=3.54?'orbit':'ship'
 }
 function go(value:number,instant=false){
   if(!Number.isFinite(value))return
   destination=limit(value);idle=pressure=0;latch=false
   // A reversal just short of a boundary must not coast into that view.
   if((destination-level)*speed<=0)speed=0
   if(instant){level=destination;speed=0;band=at(level)}
 }
 function scroll(pixels:number){
   if(!Number.isFinite(pixels)||Math.abs(pixels)<.001)return
   const kind=at(destination)
   const q=clamp(pixels,-174,174)
   // A detent blocks repeated impulses in the same direction. The
   // opposite gesture can always leave a pending or moving map.
   if((kind==='orbit'&&band==='ship'||kind==='ship'&&band==='orbit')&&
      (destination-level)*q<0&&Math.abs(q)>2.5){
     speed=0
     if(kind==='orbit')go(level>=lenses.far?lenses.far:clamp(level+q/speedScale.ship,lenses.close,lenses.far))
     else go(level<=lenses.nearOrbit?lenses.nearOrbit:clamp(level+q/speedScale.orbit,lenses.nearOrbit,lenses.farOrbit))
     return
   }
   if(latch&&idle>0||kind!==band)return
   const min=kind==='ship'?lenses.close:kind==='orbit'?lenses.nearOrbit:stops[kind]
   const max=kind==='ship'?lenses.far:kind==='orbit'?lenses.farOrbit:stops[kind]
   if(q*pressure<0)pressure=0
   if((destination-level)*q<0&&Math.abs(q)>2.5&&level>=min&&level<=max){
     destination=level
     speed*=.16
   }
   const k=speedScale[kind]
   const z=clamp(destination+q/k,min,max)
   const extra=q-(z-destination)*k
   destination=z
   idle=.39
   if(Math.abs(extra)<1e-5||z===0&&extra<0||z===lenses.farOrbit&&extra>0){
      pressure=0
      return
   }
   pressure+=extra
   if(Math.abs(pressure)<detent)return
   const out=pressure>0
   destination=kind==='ship'?(out?stops.orbit:stops.cockpit):
     kind==='cockpit'?(out?stops.ship:stops.maneuver):
     kind==='orbit'?stops.distant:stops.cockpit
   pressure=0
   latch=true
   idle=.21
 }
 const reachable=(charted:boolean)=>!charted&&level<=lenses.far?Math.min(lenses.far,destination):destination
 function step(seconds:number,still=false,charted=true){
   // Preserve real time through 10 Hz, then limit any single stalled draw.
   const dt=Number.isFinite(seconds)?clamp(seconds,0,.1):0
   idle=Math.max(0,idle-dt)
   if(idle===0){pressure=0;latch=false}
   // Keep the last exterior view on a cold first map. The request is
   // still live, so its survey can run and a reversal takes effect now.
   const next=reachable(charted)
   if(still){level=next;speed=0}
   else if(level!==next){
     const result=advance(level,speed,next,dt)
     level=result.level
     speed=result.speed
   }
   band=at(level)
   return {level,band,destination,pressure:pressure/detent}
 }
 // Project the real spring without changing where this frame draws. Stop
 // at the same boundary as the camera while the globe is still loading.
 function forecast(charted=true){
   const next=reachable(charted)
   if(next===level)return
   let state={level,speed},elapsed=0
   const path=[]
   for(const seconds of [.15,.3,.5,.75]){
     state=advance(state.level,state.speed,next,seconds-elapsed)
     elapsed=seconds
     path.push({seconds,level:state.level})
     if(state.level===next)break
   }
   return path
 }
 return {go,scroll,step,forecast,get level(){return level},get band(){return band},get destination(){return destination},
   get targetBand(){return at(destination)},
   get wantsMap(){return destination>lenses.far||level>lenses.far}}
}

function advance(level:number,speed:number,next:number,dt:number){
   const pieces=Math.ceil(dt*120)
   const h=dt/pieces
   for(let i=0;i<pieces;i++){
     const k=level>3.7?21:level>3.02?15.8:level>=2&&next===stops.ship?14.8:11.5
     const gap=next-level
     const accel=k*k*gap-2*k*speed
     // The first tenth of the map transition spans the entire change
     // from local terrain to the globe. Pace the lens in that interval
     // so a wheel detent or a key press cannot skip all of its frames.
     const wide=lerp(3.45,1.68,smooth(2.05,2.46,level))
     const cross=lerp(wide,.19,smooth(2.70,2.99,level))
     // Allow more frames where log height changes fastest on the way
     // to the full map. The derivative of smoothstep is 6t(1-t).
     const t=clamp((level-lenses.nearOrbit)/(stops.orbit-lenses.nearOrbit))
     const orbit=lerp(.9,1.85,smooth(3.56,3.8,level))/(1+6*t*(1-t))
     const max=lerp(cross,orbit,smooth(3.125,3.305,level))
     speed=clamp(speed+accel*h,-max,max)
     const delta=speed*h
     if(delta*gap>=gap*gap||Math.abs(gap)<.00025&&Math.abs(speed)<.004){level=next;speed=0;break}
     level=limit(level+delta)
   }
   return {level,speed}
}

export type Navigation=ReturnType<typeof navigation>

// Input attaches to the flight surface, including the console itself. Native
// touch zoom and a regular wheel therefore travel on the very same axis.
export function bindNavigation(root:HTMLElement,travel:(delta:number)=>boolean) {
 let pinch=0
 const zoom=(e:WheelEvent)=>{
   if(e.defaultPrevented||e.altKey||e.metaKey)return
   // A panel with more than it can show keeps the wheel for itself.
   const panel=(e.target as Element).closest?.('.scrolls')
   if(panel&&panel.scrollHeight>panel.clientHeight+1)return
   const px=wheelPixels(e.deltaY,e.deltaMode,Math.max(490,root.clientHeight))
   if(px&&travel(px*(e.ctrlKey?5:1)))e.preventDefault()
 }
 const fingers=(e:TouchEvent)=>{
   if(e.touches.length!==2){pinch=0;return}
   const [a,b]=Array.from(e.touches)
   const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
   if(d>4&&pinch>4&&travel(-640*Math.log(d/pinch)))e.preventDefault()
   pinch=d
 }
 root.addEventListener('wheel',zoom,{passive:false})
 root.addEventListener('touchstart',fingers,{passive:false})
 root.addEventListener('touchmove',fingers,{passive:false})
 root.addEventListener('touchend',fingers)
 root.addEventListener('touchcancel',fingers)
 return ()=>{
   root.removeEventListener('wheel',zoom)
   root.removeEventListener('touchstart',fingers)
   root.removeEventListener('touchmove',fingers)
   root.removeEventListener('touchend',fingers)
   root.removeEventListener('touchcancel',fingers)
 }
}

