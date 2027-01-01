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

// The named levels are shortcuts, never wheel stops. The camera moves in
// log distance outside the hull. Give each e-fold about 320 CSS pixels of
// travel, with a shorter physical move through the cabin and instruments.
export const lenses={close:1.72,far:3,map:3.2,nearOrbit:3.74,farOrbit:4.64}
const levels=[0,1,lenses.close,2,3,4,lenses.farOrbit]
const pixels=[-1320,-840,-360,0,1560,3720,4560]
const limit=(x:number)=>clamp(x,0,lenses.farOrbit)
function interpolate(value:number,from:number[],to:number[]){
 let i=1
 while(i<from.length-1&&value>from[i])i++
 const t=clamp((value-from[i-1])/(from[i]-from[i-1]))
 return t<1e-12?to[i-1]:t>1-1e-12?to[i]:lerp(to[i-1],to[i],t)
}

// Babylon divides pointer deltas by angularSensibility, then multiplies by
// movement.speed including the entire inertial tail. Express the net turn
// per viewport height in CSS pixels so DPR and render scale have no effect.
export function flightDrag(level:number,height:number,speed:number,planetHeight?:number){
 const radians=lerp(2.45,1.4,smooth(2.35,lenses.map,level))
 // On an explicitly globe-centred map an angle translates the ground by
 // R*angle. At close range match the pointer to the visible terrain.
 const grip=planetHeight===undefined?radians:clamp(.72*planetHeight,.075,radians)
 return Math.max(320,height)*speed/grip
}

export function navigation(initial:number=stops.ship){
 let level=initial,destination=initial,speed=0
 let band:Band=at(level)
 function at(x:number):Band{
   if(x<.105)return 'maneuver'
   if(x<1.48)return 'cockpit'
   return x>=lenses.map?'orbit':'ship'
 }
 function go(value:number,instant=false){
   if(!Number.isFinite(value))return
   destination=limit(value)
   if((destination-level)*speed<=0)speed=0
   if(instant){level=destination;speed=0;band=at(level)}
 }
 function scroll(pixelsMoved:number){
   if(!Number.isFinite(pixelsMoved)||Math.abs(pixelsMoved)<.001)return
   const step=clamp(pixelsMoved,-180,180)
   // Reverse from the frame on screen, including during a key-driven
   // trip or while a cold atlas is holding the old view at its limit.
   const start=step*(destination-level)<0?level:destination
   go(interpolate(interpolate(start,levels,pixels)+step,pixels,levels))
 }
 const reachable=(charted:boolean)=>!charted&&level<=lenses.far?Math.min(lenses.far,destination):destination
 function step(seconds:number,still=false,charted=true){
   // Preserve real time through 10 Hz, then limit any single stalled draw.
   const dt=Number.isFinite(seconds)?clamp(seconds,0,.1):0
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
   return {level,band,destination}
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
     // so a wheel gesture or a key press cannot skip all of its frames.
     const wide=lerp(3.45,1.86,smooth(2.05,2.46,level))
     const cross=lerp(wide,.19,smooth(2.83,2.99,level))
     // Allow more frames where log height changes fastest on the way
     // to the full map. The derivative of smoothstep is 6t(1-t).
     const t=clamp((level-lenses.nearOrbit)/(stops.orbit-lenses.nearOrbit))
     const orbit=lerp(.75,1.85,smooth(3.61,3.8,level))/(1+6*t*(1-t))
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
   if(px&&travel(px*(e.ctrlKey?3.2:1)))e.preventDefault()
 }
 const fingers=(e:TouchEvent)=>{
   if(e.touches.length!==2){pinch=0;return}
   const [a,b]=Array.from(e.touches)
   const d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
   if(d>4&&pinch>4&&travel(-320*Math.log(d/pinch)))e.preventDefault()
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

