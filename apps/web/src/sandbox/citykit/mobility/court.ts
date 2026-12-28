import type { Footprint } from '../../urban/pavement/survey'
import { Queue } from './interchanges.ts'

export type Point=[x:number,z:number]
export type Barrier=[left:number,right:number,back:number,front:number]
type Passage={next:number,low:number,high:number,z:number}
type Cell={left:number,right:number,back:number,front:number,room:number,through:Passage[]}
const eps=1e-6
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const cost=([x,z]:Point,[a,b]:Point)=>Math.abs(a-x)+Math.abs(b-z)

/** Horizontal slices through the *inflated* building and fixture plan.
 * Store maximal free intervals, not a raster. Even a very large court
 * keeps centimetre-scale door clearances and uses only a few rows for
 * an unoccupied square. Only the two wards of interest need full paths. */
export function court(u:number,v:number,blocks:readonly Footprint[],half:number){
  const width=u-half,depth=v-half
  const barriers:Barrier[]=[]
  const heights=new Set<number>([-depth,depth])
  for(const q of blocks){
    const left=Math.max(-width,q.x-q.u-half),right=Math.min(width,q.x+q.u+half)
    const back=Math.max(-depth,q.z-q.v-half),front=Math.min(depth,q.z+q.v+half)
    if(left+eps>=right||back+eps>=front)continue
    barriers.push([left,right,back,front])
    heights.add(back);heights.add(front)
  }
  const planes=Array.from(heights).sort((a,b)=>a-b).filter((t,k,a)=>!k||t-a[k-1]>eps)
  const rows:number[][]=[],cells:Cell[]=[]
  barriers.sort((a,b)=>a[0]-b[0])
  for(let i=1;i<planes.length;i++){
    const back=planes[i-1],front=planes[i]
    const row:number[]=[]
    rows.push(row)
    let left=-width
    function add(right:number){
      if(right-left<=eps||front-back<=eps)return
      const id=cells.length
      row.push(id)
      cells.push({left,right,back,front,through:[],room:-1})
    }
    for(const [a,b,c,d] of barriers){
      if(c>=front-eps||d<=back+eps)continue
      add(a)
      left=Math.max(left,b)
    }
    add(width)
    if(i===1)continue
    const before=rows[i-2]
    let first=0
    for(const next of row){
      const q=cells[next]
      while(first<before.length&&cells[before[first]].right<=q.left)first++
      for(let k=first;k<before.length;k++){
        const other=before[k],p=cells[other]
        if(p.left>=q.right)break
        const low=Math.max(p.left,q.left),high=Math.min(p.right,q.right)
        if(high-low<=eps)continue
        p.through.push({next,low,high,z:back})
        q.through.push({next:other,low,high,z:back})
      }
    }
  }
  const sizes:number[]=[]
  for(let i=0;i<cells.length;i++){
    if(cells[i].room>=0)continue
    const room=sizes.length,stack=[i]
    let area=0
    cells[i].room=room
    while(stack.length){
      const q=cells[stack.pop()!]
      area+=(q.right-q.left)*(q.front-q.back)
      for(const {next} of q.through)if(cells[next].room<0){
        cells[next].room=room
        stack.push(next)
      }
    }
    sizes.push(area)
  }
  function find([x,z]:Point){
    if(Math.abs(x)>width+eps||Math.abs(z)>depth+eps)return -1
    let a=0,b=planes.length-1
    while(b>a+1){
      const j=(a+b)>>1
      if(planes[j]<=z)a=j
      else b=j
    }
    for(let i=Math.max(0,a-1);i<=Math.min(a+1,rows.length-1);i++){
      if(z<planes[i]-eps||z>planes[i+1]+eps)continue
      for(const id of rows[i])if(x>=cells[id].left-eps&&x<=cells[id].right+eps)return id
    }
    return -1
  }
  const room=(point:Point)=>cells[find(point)]?.room??-1
  // All corners are rectilinear. A straight, unobstructed walk can
  // replace several cell portals but never cut diagonally through a lot.
  function clear(a:Point,b:Point){
    if(Math.abs(a[0]-b[0])>eps&&Math.abs(a[1]-b[1])>eps)return false
    const left=Math.min(a[0],b[0])+eps,right=Math.max(a[0],b[0])-eps
    const back=Math.min(a[1],b[1])+eps,front=Math.max(a[1],b[1])-eps
    for(const [x,r,z,f] of barriers){
      if(x>=right)break
      if(r>left&&z<front&&f>back)return false
    }
    return true
  }
  function path(from:Point,to:Point):Point[]|undefined {
    const start=find(from),end=find(to)
    if(start<0||end<0||cells[start].room!==cells[end].room)return
    const points:Point[]=[from]
    if(start!==end){
      const g=new Float64Array(cells.length).fill(Infinity)
      const previous=new Int32Array(cells.length).fill(-1)
      const step:Point[]=[]
      const todo=new Queue()
      step[start]=from;g[start]=0
      todo.add(cost(from,to),start)
      while(todo.list.length){
        const [estimate,i]=todo.pop()
        if(estimate>g[i]+cost(step[i],to)+eps)continue
        if(i===end)break
        for(const {next,low,high,z} of cells[i].through){
          const p:Point=[clamp(step[i][0],low,high),z]
          const arrival=g[i]+cost(step[i],p)
          if(arrival>=g[next])continue
          step[next]=p;g[next]=arrival;previous[next]=i
          todo.add(arrival+cost(p,to),next)
        }
      }
      const route:Point[]=[]
      for(let i=end;i!==start;i=previous[i]){
        if(i<0)return
        route.push(step[i])
      }
      points.push(...route.reverse())
    }
    points.push(to)
    const out=[from]
    let j=0
    while(j+1<points.length){
      const a=points[j]
      let k=points.length-1
      for(;k>j;k--){
        const b=points[k]
        const p:Point=[a[0],b[1]],q:Point=[b[0],a[1]]
        const bend=clear(a,p)&&clear(p,b)?p:clear(a,q)&&clear(q,b)?q:undefined
        if(!bend)continue
        if(cost(a,bend)>eps&&cost(bend,b)>eps)out.push(bend)
        if(cost(a,b)>eps)out.push(b)
        break
      }
      if(k===j)return
      j=k
    }
    return out
  }
  return {barriers,sizes,room,path,clear,half}
}

export type Court=ReturnType<typeof court>
