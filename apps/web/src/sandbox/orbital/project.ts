import {RADIUS,type Triple,type Flight} from '../simulation/schema.ts'
import {add, clamp, dot, mag, scale, sub, unit} from '../simulation/frames.ts'
import {secondsTo} from './elements.ts'
import type {Point} from '../view/gizmo.ts'

export type Project=(v:Triple)=>Point
type Vertex=Point&{world:Triple,depth:number}
export type Arc=Vertex[][]

// The dolly gives the eye in units of R/8. Convert once to metres before
// testing the finite sight ray against the reference spheroid.
export function occulted(eye:Triple,p:Triple) {
 const ray=sub(p,eye),length=dot(ray,ray)
 if(!length)return false
 const t=clamp(-dot(ray,eye)/length)
 return mag(add(eye,scale(ray,t)))<RADIUS-.01
}
export function inFront(p:Point) {
 return p.z>=0&&p.z<1&&Number.isFinite(p.x+p.y)
}

// Depth follows the actual optical axis. A ship-centred orbit camera can
// look nearly tangent to the body even when the eye is high above it.
export function projectArc(path:Triple[],project:Project,eye:Triple,back=unit(eye)):Arc {
 const arcs:Arc=[]
 function vertex(p:Triple):Vertex {
   // Babylon's Vector3 exposes x/y/z through accessors, not own fields.
   const {x,y,z}=project(p)
   return {x,y,z,world:p,depth:dot(sub(eye,p),back)}
 }
 const visible=(v:Vertex)=>inFront(v)&&!occulted(eye,v.world)
 let previous:Vertex|undefined,run:Vertex[]=[]
 // The terminal sample may be on the other side of the limb. Subdivide only
 // at the crossing so no selectable segment passes through the planet.
 function boundary(yes:Vertex,no:Vertex){
   for(let n=0;n<10;n++){
     const mid=vertex(scale(add(yes.world,no.world),.5))
     if(visible(mid))yes=mid
     else no=mid
   }
   return yes
 }
 for(const p of path){
   const v=vertex(p)
   if(visible(v)){
     if(!run.length){
       arcs.push(run)
       if(previous)run.push(boundary(v,previous))
     }
     run.push(v)
   }else if(run.length){
     run.push(boundary(previous!,v))
     run=[]
   }
   previous=v
 }
 return arcs
}

// Screen fraction is not distance fraction for an inclined orbit. Restore
// perspective depth before evaluating Kepler time of flight. The caller can
// retain a snapshot of the arcs for the entire duration of a drag.
export function pick(arcs:Arc,flight:Flight,x:number,y:number,anywhere=false) {
 let best=anywhere?Infinity:18**2,hit:Triple|undefined,at
 for(const points of arcs){
   for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i]
     const dx=b.x-a.x,dy=b.y-a.y
     const s=clamp(((x-a.x)*dx+(y-a.y)*dy)/Math.max(1e-10,dx*dx+dy*dy))
     const X=a.x+s*dx,Y=a.y+s*dy
     const d=(X-x)**2+(Y-y)**2
     if(d>=best)continue
     const k=s*a.depth+(1-s)*b.depth
     const f=k>0?clamp(s*a.depth/k):s
     hit=add(scale(a.world,1-f),scale(b.world,f))
     best=d;at={x:X,y:Y}
   }
 }
 if(hit&&at){
   const delay=secondsTo(flight,hit)
   if(delay!==undefined)return {...at,delay}
 }
}
