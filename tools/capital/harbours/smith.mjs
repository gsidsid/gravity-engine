// Node 24, isolated geometry on the remote runner. Optional JSON path
// exports the same six-tuples used for the worker's collision survey.
import { writeFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'

const { commandYard }=await library('fabric/command.ts')
const {range:alpine}=await library('../urban/admiralty/range.ts')
const { glassWall }=await library('../port/fenestration.ts')
const [mode='citadel',site='alpine']=process.argv.slice(2)
const list=mode==='citadel'?[{name:mode,solid:[[0,0,236,125,0,930]],draw:alpine}]:
 (await library('harbours/index.ts')).harbours(site).filter(r=>r.name!=='halls')
const {union}=await library('harbours/plan.ts')
let errors=0
for(const {name,solid:boxes,draw}of list){
const [mx,mz,u,v,slab,hi]=union(boxes)
const zones=boxes.map(([x,z,u,v,a,b])=>[x-u,x+u,a,b,z-v,z+v])
const cuts=site==='ice'?(await library('summits/glacierPlan.ts')).lanes.map(({x,u,head,stop})=>
    [x-u+25,x+u-25,-173.42,head,stop+38,-832]):site==='alpine'?[
    [-1160,-820,134.6,335,-1055,-251]]:[]
const bounds=[mx-u,mx+u,slab,hi,mz-v,mz+v]
console.log(name,boxes.length,'bounds',bounds)
const eps=.00001
const label=p=>p.method+' '+p.low.map((v,i)=>((v+p.high[i])/2).toFixed(3)).join(',')
const val=x=>+x.toFixed(4)

function fail(...args){
  if(errors++<500)console.log(...args)
  process.exitCode=1
}
function meets(a,b){
  return a[0]<b[1]-eps&&a[1]>b[0]+eps&&a[2]<b[3]-eps&&a[3]>b[2]+eps&&a[4]<b[5]-eps&&a[5]>b[4]+eps
}
function covers(a,b) {
  return a[0]<=b[0]+eps&&a[1]>=b[1]-eps&&a[2]<=b[2]+eps&&a[3]>=b[3]-eps&&a[4]<=b[4]+eps&&a[5]>=b[5]-eps
}
function range(p){
  const b=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity]
  for(const a of p)for(let i=0;i<3;i++){
    b[2*i]=Math.min(b[2*i],a[i])
    b[2*i+1]=Math.max(b[2*i+1],a[i])
  }
  return b
}
function clip(q,j,t,s) {
  if(!q.length)return q
  const v=[]
  let a=q.at(-1),u=(a[j]-t)*s
  for(const b of q){
    const w=(b[j]-t)*s
    if((w>=0)!==(u>=0))v.push(a.map((x,i)=>x+(b[i]-x)*(u/(u-w))))
    if(w>=0)v.push(b)
    a=b;u=w
  }
  return v
}
const planes=[0,1,2,3,4,5].map(i=>[i>>1,i%2?-1:1])
function inside(p,b){
  for(let i=0;i<6&&p.length;i++){
    const [k,s]=planes[i]
    p=clip(p,k,b[i]+eps*s,s)
  }
  return !!p.length
}
// Cover the entire polygon, including the 45 degree mitre that straddles
// the side-wall and overhead reservations. Vertex checks alone miss cuts.
function survey(p,box,regions) {
  if(regions.some(a=>covers(a,box)))return true
  const others=[]
  for(const a of regions){
    if(a.some((x,i)=>i%2?x<box[i-1]-eps:x>box[i+1]+eps))continue
    others.push(a)
  }
  if(!others.length)return false
  const b=others.pop()
  for(let i=0;i<6&&p.length;i++){
    const [k,s]=planes[i],v=b[i]-s*eps
    const outer=clip(p,k,v,-s)
    if(outer.length&&!survey(outer,range(outer),others))return false
    p=clip(p,k,v,s)
  }
  return true
}
for(const a of zones) {
  if(!a.every(Number.isFinite)||a[0]>=a[1]||a[2]>=a[3]||a[4]>=a[5]||!covers(bounds,a))fail('survey envelope',a)
  if(cuts.some(b=>meets(a,b)))fail('collision wall in open passage',a)
}
let schedule
for(const lod of [0,1,2]) {
  const w=new Works(),g=w.g,done=capture(w)
  draw(commandYard(w,site,lod))
  const parts=done(),hits=skins(g,parts)
  // contact.mjs expects a support datum of zero. Translate its input
  // consistently so elements above the negative shelf are still checked.
  const lift=(v,i)=>i%3===1?v-slab:v
  const groups=islands({pos:g.pos.map(lift),idx:g.idx},parts.map(a=>({...a,low:a.low.map(lift),high:a.high.map(lift)})))
  // Thin paint and face letters are deliberately depth biased off a
  // solid wall. Validate their supporting projection independently.
  const printed=a=>a.method==='face'&&a.low[1]===a.high[1]&&parts.some(b=>
    b!==a&&b.high[1]>b.low[1]&&b.high[1]-slab<=a.low[1]&&a.low[1]+slab-b.high[1]<=.41&&
    [0,2].every(k=>a.low[k]>=b.low[k]&&a.high[k]<=b.high[k]))
  const loose=groups.filter(row=>!row.every(printed))
  if(hits.length)fail(lod,'overlap',hits.length,hits.slice(0,135))
  if(loose.length)fail(lod,'detached',loose.length,loose.slice(0,50).map(group=>[group.length,label(group[0])]))
  const {pos:p,norm:n,idx,uv}=g,points=[],defects=new Set()
  for(let i=0;i<p.length/3;i++){
    const a=p.slice(3*i,3*i+3)
    if(!a.every(Number.isFinite)||!Number.isFinite(uv[i*2])||!Number.isFinite(uv[i*2+1])||
       !(Math.abs(Math.hypot(...n.slice(3*i,3*i+3))-1)<eps))fail(lod,'vertex',i,a)
    points.push(a)
  }
  const envelope=range(points)
  if(!covers(bounds,envelope))fail(lod,'bounds',envelope)
  let at=0,winding=0,open=0,outside=0
  for(let i=0;i<idx.length;i+=3) {
    while(idx[i]>=parts[at].end)at++
    const tri=[points[idx[i]],points[idx[i+1]],points[idx[i+2]]]
    const [a,b,c]=tri,box=range(tri)
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const l=c[0]-a[0],m=c[1]-a[1],h=c[2]-a[2]
    const x=v*h-w*m,y=w*l-u*h,z=u*m-v*l,k=Math.hypot(x,y,z)
    // Natural broken facets only share a normal across a shallow fold.
    // Curved rotors and pipe bends carry radial normals.
    const method=parts[at].method
    // Five- to eighteen-sided round stock shades using radial rather than
    // facet normals. cos(pi/5) = .809 for a five-sided cage rod.
    // band() calls turn() with a closed bore. The smallest draw has
    // 24 radial steps. Its vertex normals turn half a sector at each edge.
    // A closed machined radius shares the same radial normals as
    // turned stock. With two steps per quadrant, the sector half-angle
    // is pi/8. Preserve the strict test on every flat swept face.
    const rounded = method==='sweep' && idx.slice(i+1,i+3).some(j=>
      [0,1,2].some(a=>Math.abs(n[3*j+a]-n[3*idx[i]+a])>1e-5))
    const min=rounded?Math.cos(Math.PI/8)-1e-6:method==='band'?Math.cos(Math.PI/24)-1e-6:
      method==='face'?.894:method==='turn'||method==='pipe'?.805:.9999
    if(!(k>1e-8)||idx.slice(i,i+3).some(j=>(x*n[3*j]+y*n[3*j+1]+z*n[3*j+2])/k>-min)){
      winding++;defects.add('winding '+label(parts[at]))
    }
    if(cuts.some(b=>meets(box,b)&&inside(tri,b))){
      open++;defects.add('blocked '+label(parts[at]))
    }
    if(!survey(tri,box,zones)){
      outside++;defects.add('outside survey '+label(parts[at]))
    }
  }
  if(defects.size)fail(lod,'geometry',defects.size,[...defects].slice(0,96))
  const panes=w.faces.filter(f=>glassWall(f.id))
  if(!lod)schedule=JSON.stringify(panes.map(f=>f.p))
  if(schedule!==JSON.stringify(panes.map(f=>f.p)))console.log(lod,'glazing schedule',panes.length)
  for(const {p,normal} of panes)if(Math.abs(normal[1])+Math.abs(p[1][1]-p[0][1])+Math.abs(p[2][1]-p[3][1])>eps)
    fail(lod,'lean',p)
  console.log(JSON.stringify({lod,triangles:idx.length/3,parts:parts.length,panes:panes.length,extent:envelope.map(val),
    winding,outside,open,overlap:hits.length,loose:loose.length}))
}
}
console.log({errors})
