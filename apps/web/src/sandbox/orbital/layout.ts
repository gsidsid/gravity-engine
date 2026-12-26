import {clamp} from '../simulation/frames.ts'

type Ray={x:number,y:number}
type Bounds={left:number,right:number,top:number,bottom:number}
const pi=Math.PI
const near=(a:number,b:number,period:number)=>a+period*Math.round((b-a)/period)

// Find the least angular adjustment of three *undirected* projected lines.
// Six targets must be reachable even when two of their axes point along the
// same sight line. Prefer moving the foreshortened axis. For each circular
// order the constraints enclose a triangle of relative angles. The optimum
// is the raw angles, a projection onto an edge or one of its three corners.
export function spread(directions:Ray[],radius:number,previous?:number[]){
 const lengths=directions.map(r=>Math.hypot(r.x,r.y))
 const scale=Math.max(...lengths,1e-8)
 const weights=lengths.map(n=>.035+(n/scale)**2)
 const min=Math.min(pi/3,2*Math.asin(Math.min(1,22/radius)))
 const angles=directions.map((v,i)=>lengths[i]<scale*.018?
   previous?.[i]??i*pi/3:Math.atan2(v.y,v.x))
 if(angles.every((a,i)=>angles.slice(i+1).every(b=>Math.abs(Math.sin(a-b))>=Math.sin(min))))return angles
 let best=Infinity,result=angles
 for(const order of [[0,1,2],[0,2,1]]){
   const w=order.map(i=>weights[i])
   const a=order.map(i=>angles[i])
   const W=w[0]+w[1]+w[2]
   for(const k of [-1,0,1])for(const j of [-1,0,1]){
     const base=[a[0],near(a[1],a[0]+pi/3,pi)+k*pi,near(a[2],a[0]+2*pi/3,pi)+j*pi]
     function test(v:number[]){
       if(v[1]-v[0]<min-1e-7||v[2]-v[1]<min-1e-7||v[0]+pi-v[2]<min-1e-7)return
       let cost=0
       for(let m=0;m<3;m++){
         const old=previous?.[order[m]]
         cost+=w[m]*(v[m]-base[m])**2
         if(old!==undefined)cost+=.05*(near(v[m],old,pi)-old)**2
       }
       if(cost>=best)return
       best=cost
       result=order.map((_,m)=>near(v[order.indexOf(m)],angles[m],pi))
     }
     for(let m=0;m<3;m++){
       const n=(m+1)%3,d=m===2?min-pi:min
       const v=base.slice()
       v[m]=(w[m]*base[m]+w[n]*(base[n]-d))/(w[m]+w[n])
       v[n]=v[m]+d
       test(v)
       const gap=pi-2*min
       const shifts=[0,m===0?gap:min,m===2?2*min:gap+min]
       const origin=shifts.reduce((total,offset,index)=>total+w[index]*(base[index]-offset),0)/W
       test(shifts.map(x=>x+origin))
     }
   }
 }
 return result
}

// Move the entire instrument as little as possible when it would hit the
// edge or cover its numeric editor. The true anchor is left marked on the
// orbit and joined to the displaced grip by a fine leader.
export function place(p:Ray,w:number,h:number,panels:Bounds[]){
 const max=clamp(Math.min(w,h)*.101,60,89)
 for(let radius=max;radius>=44;radius=Math.max(43,radius-4)){
   const edge=radius+25
   if(2*edge>Math.min(w,h))continue
   const keep=panels.map(q=>({left:q.left-edge,right:q.right+edge,top:q.top-edge,bottom:q.bottom+edge}))
   const xs=[clamp(p.x,edge,w-edge)],ys=[clamp(p.y,edge,h-edge)]
   for(const r of keep){xs.push(r.left,r.right);ys.push(r.top,r.bottom)}
   let d=Infinity,point:(Ray&{radius:number})|undefined
   for(const x of xs)for(const y of ys){
     if(x<edge||x>w-edge||y<edge||y>h-edge)continue
     if(keep.some(q=>x>q.left&&x<q.right&&y>q.top&&y<q.bottom))continue
     const distance=(x-p.x)**2+(y-p.y)**2
     if(distance<d){d=distance;point={x,y,radius}}
   }
   if(point)return point
 }
}
