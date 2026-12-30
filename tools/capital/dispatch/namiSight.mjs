// Hosted visibility study. Trace in the submitted cabin, including
// washer, sensor, steering rim, both belts, seals and the far door.
// A clear ray means physical access, not a simulated mirror reflection.
import { Works, library } from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {sub,dot,cross}=await library('../vessel/geometry.ts')
const {lens}=await library('mobility/motor/die.ts')
const {min,max,abs}=Math
const flags=new Set()
const check=(ok,...why)=>{if(!ok&&flags.size<50)flags.add(why.join(' '))}
const mm=a=>a?.map(x=>Math.round(x*1000)).join(',')??'-'
const lookup=(p,i)=>p.slice(3*i,3*i+3)
function survey(g){
  const panels=[]
  for(let k=0;k<g.idx.length;k+=3){
    const [i,j,l]=g.idx.slice(k,k+3)
    const a=lookup(g.pos,i),b=lookup(g.pos,j),c=lookup(g.pos,l)
    const bound=f=>a.map((x,h)=>f(x,b[h],c[h]))
    const hi=bound(max),lo=bound(min)
    if(hi[1]<.729)continue
    const tag=Math.floor((-4-g.uv[2*i+1])*.5)
    panels.push({a,u:sub(b,a),v:sub(c,a),hi,lo,tag,stock:g.finish[2*i+1],i})
  }
  return (from,to)=>{
    const dir=sub(to,from)
    const lo=from.map((x,k)=>min(x,to[k])-.0001),hi=from.map((x,k)=>max(x,to[k])+.0001)
    let first=Infinity,pane=Infinity,solid
    for(const t of panels){
      if(t.hi[0]<lo[0]||t.hi[1]<lo[1]||t.hi[2]<lo[2]||
        t.lo[0]>hi[0]||t.lo[1]>hi[1]||t.lo[2]>hi[2])continue
      const n=cross(dir,t.v),det=dot(t.u,n)
      if(abs(det)<1e-11)continue
      const delta=sub(from,t.a),x=dot(delta,n)/det
      if(x< -1e-7||x>1.0000001)continue
      const q=cross(delta,t.u),y=dot(dir,q)/det
      if(y< -1e-7||x+y>1.0000001)continue
      const d=dot(t.v,q)/det
      if(d<1e-5||d>1.0001)continue
      if(t.tag===3)pane=min(pane,d)
      else if(d<first){first=d;solid=t}
    }
    return {through:pane<first,solid:solid?.stock,part:solid?.i,point:solid&&from.map((x,k)=>x+dir[k]*first)}
  }
}

// Eye line 12-18 cm ahead of the pad face, +/- 30 mm about 1.305 m,
// permitting slight turn toward either side. All points remain behind
// the wheel and below the top of the head restraint.
const eyes=[[-.359,1.275,.112],[-.337,1.305,.144],[-.315,1.335,.171]]
for(const theme of (process.env.THEMES??'alpine,badlands,ice').split(','))for(const d of [0,1,2]){
  const key=theme+'/'+d,kit=new Works()
  fleet(kit,theme,11,d)
  const ray=survey(kit.g)
  let lanes=0,mirrors=0,rear=0
  for(const eye of eyes){
    // Horizon, 12 m and 18 m road targets for this lane, then the
    // adjacent edges. Require actual windscreen glass in every case.
    for(const dx of [-1.18,0,1.18])for(const [z,y] of [[12,0],[18,0],[16,eye[1]]]){
      const aim=[eye[0]+dx,y,z],look=ray(eye,aim)
      const clear=look.through&&look.point===undefined
      check(clear,key,'road',mm(eye),mm(aim),look.part,mm(look.point))
      if(clear)lanes++
    }
    for(const s of [-1,1]){
      let seen=0
      for(const dx of [-.034,0,.034])for(const dy of [-.014,0,.014]){
        const p=[s*(.889+dx),1.043+dy,1.04]
        const hit=ray(eye,p)
        const valid=hit.solid===lens[2]&&hit.through&&abs(hit.point[2]-p[2])<.0001
        if(valid){seen++;mirrors++}
        if(!dx&&!dy)check(valid,key,'mirror centre',s,mm(eye),hit.part,mm(hit.point))
      }
      check(seen>=6,key,'mirror coverage',s,mm(eye),seen+'/9')
    }
  }
  // Independent clear paths from both lenses back to each adjacent
  // lane, including the mount side of the lip and the outer housing.
  for(const s of [-1,1])for(const x of [2.6,3.4,4.2])for(const y of [.74,1.35]){
    const exit=ray([s*.889,1.043,1.039],[s*x,y,-9.3])
    check(!exit.point,key,'rear access',s,x,y,exit.part,mm(exit.point))
    if(!exit.point)rear++
  }
  console.log(key,{lanes,mirrors,rear})
}
console.log({errors:[...flags]})
if(flags.size)process.exitCode=1
