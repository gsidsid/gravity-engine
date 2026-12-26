import {clamp} from '../simulation/frames.ts'
import {spread} from '../orbital/layout.ts'
export type Point={x:number,y:number,z:number}
export type Axis={x:number,y:number}
export const axisColors=['#c1f79a','#65dcfa','#e3acfa']
export type Handles={
 axis(i:number):Axis,
 delayAt(x:number,y:number,force?:boolean):number|undefined
 beginTime?(x:number,y:number):(x:number,y:number)=>number|undefined
}

// Return a continuous position on the picked segment, independent of the
// drawing resolution. Steady pointer travel should produce steady node time.
export function nearestSegment(points:Point[],x:number,y:number,force=false){
 let best=force?Infinity:25*25,hit=-1,u=0
 for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   if(a.z>=1||b.z>=1)continue
   const dx=b.x-a.x,dy=b.y-a.y
   const f=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(1e-12,dx*dx+dy*dy))
   const d=(a.x+f*dx-x)**2+(a.y+f*dy-y)**2
   if(d<best){best=d;hit=i-1;u=f}
 }
 if(hit>=0)return {i:hit,u}
}

export function fitCanvas(canvas:HTMLCanvasElement,limit=2){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(limit,devicePixelRatio)
 if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
   canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
 }
 const c=canvas.getContext('2d')!
 c.setTransform(d,0,0,d,0,0)
 c.clearRect(0,0,w,h)
 return {c,w,h}
}

export function gizmo(anchor:HTMLElement){
 let axes:Axis[]=[],previous:number[]|undefined
 let focus:Axis|undefined
 function display(point:Axis,angles:number[],radius:number){
   focus=point
   anchor.hidden=false
   anchor.style.transform=`translate3d(${point.x}px,${point.y}px,0)`
   axes=angles.map(a=>({x:Math.cos(a),y:Math.sin(a)}))
   for(const el of anchor.querySelectorAll<HTMLElement>('[data-arm]')){
     const i=Number(el.dataset.arm)
     const a=angles[Math.abs(i)-1]+(i<0?Math.PI:0)
     el.style.setProperty('--angle',a+'rad')
     el.style.setProperty('--length',radius+'px')
   }
 }
 return {
   axis:(i:number)=>axes[i]??{x:1,y:0},
   hide(){anchor.hidden=true;previous=undefined;focus=undefined},
   orbital(point:Axis,directions:Axis[],radius:number){
     // Freeze vector pulls under the pointer while zoom or camera inertia
     // settles. The central time control follows the burn along the orbit.
     if(!focus||!anchor.dataset.pulling||anchor.dataset.pulling==='0'){
       previous=spread(directions,radius,previous)
       display(point,previous,radius)
     }
     return focus??point
   },
   draw(p:Point,tips:Point[],w:number,h:number,offset:Axis={x:0,y:0}){
     if(p.z>=1||!Number.isFinite(p.x+p.y)){anchor.hidden=true;return}
     // Retain the actual projected axes. Only spread converging handles
     // when they would overlap in an edge-on view.
     const angles=tips.map(a=>Math.atan2(a.y-p.y,a.x-p.x))
     const sign=Math.sin(angles[1]-angles[0])<0?-1:1
     if(angles.some((a,i)=>angles.slice(i+1).some(b=>Math.abs(Math.sin(a-b))<.465))){
       const side=angles[0]+Math.PI/3*sign,third=angles[0]+Math.PI*2/3*sign
       angles[1]=side
       angles[2]=third+(Math.cos(angles[2]-third)<0?Math.PI:0)
     }
     const radius=clamp(Math.min(w,h)*.099,48,89)
     display({x:p.x+offset.x,y:p.y+offset.y},angles,radius)
   }
 }
}
