// Node 24, hosted only. Check the public cross aisle, each stand route
// and its wider portal from both the actual triangles and the survey.
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
const {harbours}=await library('harbours/index.ts')
const {commandYard}=await library('fabric/command.ts')
const {localAir,localPads}=await library('harbours/localair/index.ts')
const {threshold}=await library('harbours/localair/bearings.ts')
const eps=1e-6,walk=.18,head=4.55
const fmt=p=>p.map(x=>+x.toFixed(5)).join(',')
const vertex=(v,i)=>v.slice(3*i,3*i+3)
const side=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0])
function area(p){
  let twice=0
  for(let i=2;i<p.length;i++)twice+=side(p[0],p[i-1],p[i])
  return twice*.5
}
function clip(poly,delta){
  if(!poly.length)return poly
  let a=poly.at(-1),d=delta(a)
  const out=[]
  for(const b of poly){
    const e=delta(b)
    if(d*e<0)out.push(a.map((v,i)=>v+(b[i]-v)*d/(d-e)))
    if(e>=0)out.push(b)
    a=b;d=e
  }
  return out
}
function rect(l,r,a,b){
  return [[l,0,a],[r,0,a],[r,0,b],[l,0,b]]
}
function trim(poly,{l,r,a,b}){
  let p=clip(poly,v=>v[0]-l)
  p=clip(p,v=>r-v[0])
  p=clip(p,v=>v[2]-a)
  return clip(p,v=>b-v[2])
}

// Start with one hole, the complete walking rectangle. Subtract convex
// pieces of the load-bearing surfaces until nothing remains. A painted
// warning line can never fill a void between two pieces of steel.
function covered({l,r,a,b},surfaces){
  let holes=[rect(l,r,a,b)]
  const bigFirst=surfaces.map(p=>({p,s:area(p)})).filter(q=>Math.abs(q.s)>1e-9)
    .sort((x,y)=>Math.abs(y.s)-Math.abs(x.s))
  for(const {p,s} of bigFirst){
    if(!holes.length)break
    const sign=Math.sign(s),next=[]
    for(let h of holes){
      for(let k=0;k<p.length&&h.length;k++){
        const u=p[k],v=p[(k+1)%p.length]
        if(Math.hypot(u[0]-v[0],u[2]-v[2])<1e-9)continue
        const outside=clip(h,q=>-sign*side(u,v,q))
        if(Math.abs(area(outside))>1e-9)next.push(outside)
        h=clip(h,q=>sign*side(u,v,q))
      }
    }
    holes=next
  }
  const gap=holes.reduce((sum,p)=>sum+Math.abs(area(p)),0)
  return {gap,where:holes.length?fmt(holes[0][0]):''}
}
function portal(id,l,r,a,b){
  if(!(r>l&&b>a))throw Error('invalid route '+id)
  return {id,l,r,a,b,visible:[],survey:[],ceiling:Infinity,clear:Infinity,
    marks:0,problems:new Set(),triangles:0}
}
function hits({l,r,a,b},x,z,u,v){
  return x+u>l+eps&&x-u<r-eps&&z+v>a+eps&&z-v<b-eps
}
function bounds([x,z,u,v,bot,top],name,route,y,own){
  if(!hits(route,x,z,u,v))return
  if(top>y+walk+eps&&bot<y+head-eps)
    route.problems.add('survey contact '+name+' '+fmt([x,z,u,v,bot-y,top-y]))
  if(bot>=y+walk-eps)route.clear=Math.min(route.clear,bot-y)
  if(own&&bot<=y+walk&&top>=y-eps&&top<=y+walk+eps)
    route.survey.push(trim(rect(x-u,x+u,z-v,z+v),route))
}

function draw({name,draw},theme,lod,routes,y,own){
  const work=new Works(),parts=capture(work)
  draw(commandYard(work,theme,lod))
  const {idx,pos}=work.g,list=parts()
  let piece=0
  for(let j=0;j<idx.length;j+=3){
    while(piece+1<list.length&&idx[j]>=list[piece].end)piece++
    const p=list[piece]
    const i=3*idx[j],k=3*idx[j+1],m=3*idx[j+2]
    const hi=Math.max(pos[i+1],pos[k+1],pos[m+1])-y
    const lo=Math.min(pos[i+1],pos[k+1],pos[m+1])-y
    if(hi< -eps||lo>12)continue
    const left=Math.min(pos[i],pos[k],pos[m]),right=Math.max(pos[i],pos[k],pos[m])
    const back=Math.min(pos[i+2],pos[k+2],pos[m+2]),front=Math.max(pos[i+2],pos[k+2],pos[m+2])
    for(const r of routes){
      if(right<r.l-eps||left>r.r+eps||front<r.a-eps||back>r.b+eps)continue
      const faces=[idx[j],idx[j+1],idx[j+2]].map(n=>vertex(pos,n))
      const inside=trim(faces,r)
      if(!inside.length)continue
      r.triangles++
      const low=Math.min(...inside.map(a=>a[1]-y)),high=Math.max(...inside.map(a=>a[1]-y))
      if(high>walk+eps&&low<head-eps){
        const q=clip(clip(inside,v=>v[1]-y-walk-eps),v=>y+head-eps-v[1])
        if(q.length)r.problems.add('mesh contact '+name+' '+p.method+' '+fmt(p.low)+' at '+fmt(q[0]))
      }
      if(low>walk+eps)r.ceiling=Math.min(r.ceiling,low)
      if(!own||low>walk+eps||high< -eps||side(...faces)<1e-9)continue
      if(p.high[1]-p.low[1]<.008){r.marks++;continue}
      const floor=clip(clip(inside,p=>p[1]-y+eps),p=>y+walk+eps-p[1])
      if(floor.length>=3)r.visible.push(floor)
    }
  }
}

let draws=0,failed=0
for(const theme of process.argv.length>2?process.argv.slice(2):Object.keys(threshold)){
  const pads=localPads(theme),edge=threshold[theme],y=pads[1].y
  const rows=harbours(theme)
  if(!rows.some(r=>r.name==='local air departures'))
    localAir((name,solid,draw)=>rows.push({name,solid,draw}),theme)
  for(let lod=0;lod<=2;lod++){
    const aisles=[portal('concourse',pads[0].x,pads[2].x,edge-32.5,edge-29.5)]
    for(const {x,z,id} of pads){
      aisles.push(portal(id,x-1.5,x+1.5,edge-42.5,z-23))
      aisles.push(portal(id+' doorway',x-2.5,x+2.5,edge-10,z-54))
    }
    for(const {x,id} of pads)for(const hand of [-1,1])for(const machine of [-1,0,1]){
      const q=x+hand*29.6+machine*4.778
      aisles.push(portal(id+' desk '+hand+'/'+machine,q-.92,q+.92,edge-42.662,edge-31.24))
    }
    for(const row of rows){
      const own=row.name.startsWith('local air ')
      let near=own
      for(const v of row.solid)for(const r of aisles){
        bounds(v,row.name,r,y,own)
        if(v[5]>=y-.25&&v[4]<=y+12&&hits(r,v[0],v[1],v[2]+2,v[3]+2))near=true
      }
      if(near)draw(row,theme,lod,aisles,y,own)
    }
    for(const r of aisles){
      const rendered=covered(r,r.visible),survey=covered(r,r.survey)
      if(!(rendered.gap<1e-6))r.problems.add('unsupported '+rendered.gap+' m2 at '+rendered.where)
      if(!(survey.gap<1e-6))r.problems.add('unsurveyed '+survey.gap+' m2 at '+survey.where)
      const tag=theme+'/'+lod+'/'+r.id
      console.log(tag,'tested',r.triangles,'deck triangles',r.visible.length,'markings',r.marks,
        'clear Y',+r.ceiling.toFixed(5),'survey Y',+r.clear.toFixed(5),'faults',r.problems.size)
      for(const issue of [...r.problems].slice(0,7))console.log(tag,issue)
      draws++
      if(r.problems.size)failed++
    }
  }
}
console.log({draws,failed})
if(!draws||failed&&process.env.STRICT!=='0')process.exitCode=1
