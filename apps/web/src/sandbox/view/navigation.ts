import { clamp } from '../simulation/frames.ts'

export const stops={maneuver:0,cockpit:1,ship:2,distant:3,orbit:4}
export type Band='maneuver'|'cockpit'|'ship'|'orbit'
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

// Input sets a continuous destination. The view follows on real frame time,
// even while physics is paused, accelerated or waiting on a worker. Capping
// speed and integrating in short steps keeps the canopy and orbital passes
// visible on a mouse flick or a direct activation of either endpoint.
export function navigation(initial=stops.ship){
 let level=initial,destination=initial,speed=0,idle=0
 let band:Band=at(level),start=initial
 function at(x:number):Band{
   if(x<.105)return 'maneuver'
   if(x<1.48)return 'cockpit'
   return x>=3.83?'orbit':'ship'
 }
 const limit=(x:number)=>clamp(x,0,4.36)
 function go(value:number,instant=false){
   if(!Number.isFinite(value))return
   destination=limit(value);idle=0
   if(instant){level=destination;speed=0;band=at(level)}
 }
 function scroll(pixels:number){
   if(!Number.isFinite(pixels)||Math.abs(pixels)<.001)return
   // A reversal should stop an inertial zoom promptly, even when a large
   // touchpad delta placed the preceding destination several stops away.
   if(!idle)start=destination
   if((destination-level)*pixels<0&&Math.abs(pixels)>3){
     start=level
     destination=level
     speed*=.35
   }
   destination=limit(destination+clamp(pixels/490,-4.36,4.36))
   idle=.17
 }
 // With still set, the view is at its destination at once, with no travel between.
 function step(seconds:number,still=false){
   const dt=Number.isFinite(seconds)?clamp(seconds,0,.075):0
   if(idle>0){
     idle-=dt
     if(idle<=0){
       const rounded=Math.round(destination)
       // Magnetize the instrument, seat, hull and first whole-orbit view.
       // The long exterior dolly remains continuously adjustable.
       const from=Math.round(start),distance=destination-start
       idle=0
       if(Math.abs(start-from)<.015&&from<=2&&Math.abs(distance)>=.175&&Math.abs(distance)<.5&&(from<2||distance<0))destination=limit(from+Math.sign(distance))
       else if(destination<1.59||Math.abs(destination-rounded)<.13)destination=rounded
       else if(destination<1.72)destination=1.72
     }
   }
   if(still){level=destination;speed=0}
   const pieces=Math.ceil(dt*120)
   const h=dt/pieces
   for(let i=0;i<pieces;i++){
     const k=level>3.02?8.8:11.5
     const gap=destination-level
     const accel=k*k*gap-2*k*speed
     const max=lerp(3.45,1.4,smooth(2.96,3.48,level))
     speed=clamp(speed+accel*h,-max,max)
     const delta=speed*h
     if(delta*gap>=gap*gap||Math.abs(gap)<.00025&&Math.abs(speed)<.004){level=destination;speed=0;break}
     level=limit(level+delta)
   }
   band=at(level)
   return {level,band,destination}
 }
 return {go,scroll,step,get level(){return level},get band(){return band},get destination(){return destination}}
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

