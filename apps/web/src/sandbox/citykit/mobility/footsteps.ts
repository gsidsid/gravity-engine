import type { Capital } from '../../urban/chart'
import { centre, head, line } from '../../urban/viaducts/cableway.ts'
import { connections } from '../connectors/survey.ts'
import { location, type Link, type Position } from './interchanges.ts'
import { mouth, type Block, type Landing } from './doorways.ts'
import { galleryPath, seam } from './passage.ts'
import type { Mode } from './metro'

/** The coordinate frame is the same one as capitalBoxes, in metres
 * above sea level. A reservation is a pair of stops, never a tube mesh
 * or a traversable line through the structures between them. */
export type Leg = {
  mode:'walk'|'bridge'|'lift'|'rack'|'tram'|'transfer'|'liftcraft'|Mode
  path:Position[]
  geometry:'apron'|'structure'|'reservation'|'flight'
  seconds:number
  metres:number
  ward?:number
  crossing?:number
  line?:string
  stops?:number[]
  wait?:number
}
export const walkSpeed=1.4
export function length(path:readonly Position[]){
  let distance=0
  for(let k=1;k<path.length;k++){
    const p=path[k-1],q=path[k]
    distance+=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
  }
  return distance
}
export function duration(legs:readonly Leg[]){
  return legs.reduce((n,q)=>n+q.seconds,0)
}
export function returnWalk(legs:readonly Leg[]):Leg[]{
  return legs.slice().reverse().map(q=>({...q,path:q.path.slice().reverse()}))
}

export function acrossCourt(block:Block,a:Landing,b:Landing):Leg|undefined{
  if(a.room<0||a.room!==b.room)return
  const points=block.area.path(a.point,b.point)
  if(!points)return
  const path=points.map(p=>location(block.w,...p))
  const metres=length(path)
  // Hold at the signal exactly once, even if the route changes
  // pavement direction in the middle of the painted ladder.
  let wait=0
  const use=block.w[10]
  if(use>=4&&use<=7)for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],next=points[i][1]
    if(Math.abs(x)<5.22&&(z<0)!==(next<0))wait+=12
  }
  return {mode:'walk',geometry:'apron',ward:block.ward,path,metres,wait,seconds:metres/walkSpeed+wait}
}

/** Keep the far-side bank on the same physical side when reversing.
 * A lift has two level approaches and one vertical movement. */
export function crossLink(city:Capital,from:Block,to:Block,link:Link):Leg[]|undefined{
  const k=link.walk
  const leave=from.sills.get(k),arrive=to.sills.get(k)
  if(!leave||!arrive||leave.room<0||arrive.room<0)return
  const start=location(from.w,...leave.point),end=location(to.w,...arrive.point)
  const a=mouth(city,from.ward,link),b=mouth(city,to.ward,link)
  const legs:Leg[]=[]
  function add(mode:Leg['mode'],path:Position[],speed=walkSpeed,wait=0){
    const metres=length(path)
    if(metres>.00001)legs.push({mode,geometry:'structure',path,crossing:k,metres,wait,seconds:metres/speed+wait})
  }
  function elevator(x:number,z:number,speed:number){
    const low:Position=[x,a[1],z],high:Position=[x,b[1],z]
    add('bridge',[start,a,low])
    add('lift',[low,high],speed,16)
    add('bridge',[high,b,end])
  }
  if(k<0){
    const q=connections(city).get(-k-1)!
    elevator(q.x+q.post*q.s,q.z+q.post*q.c,3.2)
  }else{
    const row=city.walks[k]
    const [x,y,z,u,h,v,,mode]=row
    const backwards=Math.hypot(a[0]-x,a[2]-z)>Math.hypot(a[0]-u,a[2]-v)
    if(mode===0){
      const mid=seam([x,y,z],[u,h,v],backwards?b:a,backwards?a:b,1)
      add('bridge',[start,a,mid,b,end])
    }else if(mode===1){
      add('bridge',[start,...galleryPath(from.w,to.w,a,b,row[6]),end])
    }else if(mode===2){
      // Change lanes on the level promenade behind the track ends.
      // The inclined part remains a ride on the outbound rack, with
      // the 205 mm boarding step taken during the station dwell.
      const [first,mid,last]=galleryPath(from.w,to.w,a,b,row[6],true)
      const near:Position=[first[0],a[1],first[2]]
      const far:Position=[last[0],b[1],last[2]]
      add('walk',[start,[start[0]+near[0]-a[0],start[1],start[2]+near[2]-a[2]],near])
      add('rack',[near,first,mid,last,far],3.2,18)
      add('walk',[far,[end[0]+far[0]-b[0],end[1],end[2]+far[2]-b[2]],end])
    }else if(mode===3){
      const run=Math.hypot(u-x,v-z)
      const f=Math.abs(y-h)>280?Math.min(.5,10/run):.5
      const t=y<h?f:1-f
      elevator(x+(u-x)*t,z+(v-z)*t,2.35)
    }else if(mode===4){
      const q=line(row)
      const point=(s:number,height=q.rope(s)-6.2):Position=>[x+q.s*s,height,z+q.c*s]
      const span=[point(centre)]
      for(let i=0;i<=16;i++)span.push(point(head+i*q.length/16))
      span.push(point(q.run-centre))
      if(backwards)span.reverse()
      const l=point(backwards?q.run-centre:centre,a[1])
      const r=point(backwards?centre:q.run-centre,b[1])
      add('bridge',[start,a,l])
      add('lift',[l,span[0]],3.2,16)
      add('tram',span,9,26)
      add('lift',[span[span.length-1],r],3.2,16)
      add('bridge',[r,b,end])
    }else return
  }
  return legs
}
