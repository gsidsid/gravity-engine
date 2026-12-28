import {Works,library} from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const {plugDoor}=await library('fabric/plugDoor.ts')
const {Rig}=await library('../motorpool/shop.ts')
const {sub,cross,dot}=await library('../vessel/geometry.ts')
const vertex=(a,i)=>a.slice(3*i,3*i+3)
const key=p=>p.map(x=>Math.round(x*1e6)).join(',')
let jobs=0,triangles=0
for(const detail of ['near','road'])for(const side of [-1,1])for(const centre of [-9.182,-.612,.612,9.182]){
 const w=new Works(),r=new Rig(w,'carrier',{site:'range',detail})
 plugDoor(r,side,centre,0x405657,0x253e42)
 const {pos,idx,norm}=w.g
 const edges=new Map(),tris=new Set()
 let sight=0,outer=0,opaque=0
 for(let j=0;j<idx.length;j+=3){
  const ids=idx.slice(j,j+3),points=ids.map(i=>vertex(pos,i))
  const [a,b,c]=points,n=cross(sub(b,a),sub(c,a))
  assert(n.every(Number.isFinite)&&Math.hypot(...n)>1e-10)
  for(const i of ids)assert(dot(n,vertex(norm,i))<0)
  const k=points.map(key).sort().join('/')
  assert(!tris.has(k),'repeats '+k)
  tris.add(k)
  for(let i=0;i<3;i++){
    const [a,b]=[points[i],points[(i+1)%3]].map(key).sort()
    const k=a+' '+b
    edges.set(k,(edges.get(k)||0)+1)
  }
  const glass=points.every(p=>Math.abs(p[0]-side*2.506)<1e-7)
  const dz=a[2]-centre
  if(glass)sight+=Math.abs(n[0])/2
  else if(points.every(p=>Math.abs(p[0]-side*2.489)<1e-7))outer+=Math.abs(n[0])/2
  for(const [u,y] of [[-.284,2.378],[-.197,3.038],[.242,2.312],[.319,3.413],[.072,2.707]]){
   const d=points.map((p,i)=>{
    const q=points[(i+1)%3]
    return (q[1]-p[1])*(centre+u-p[2])-(q[2]-p[2])*(y-p[1])
   })
   if(!glass&&(d.every(x=>x>=0)||d.every(x=>x<=0)))opaque++
  }
 }
 assert(!opaque,'solid under glass')
 assert(sight>1.01&&sight<1.12,'unintended aperture '+sight)
 assert(outer>1.49&&outer<1.85,'unexpected frame '+outer)
 for(const [k,v] of edges){
  if(v===2)continue
  if(detail==='near'&&v===3&&k.split(' ').every(p=>Math.abs(+p.split(',')[0])===2489000))continue
  if(detail==='road'&&v===1&&k.split(' ').every(p=>Math.abs(+p.split(',')[0])===2431000))continue
  assert.fail('unregistered seam '+k+' '+v)
 }
 jobs++;triangles+=idx.length/3
}
console.log({jobs,triangles})
