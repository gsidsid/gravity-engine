import assert from 'node:assert/strict'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {library,root} from '../terrace/load.mjs'
const {pressing}=await library('../berths/pressing.ts')
const {apronGrid,pitch}=await library('apronGrid.ts')
const {pavementBounds}=await library('../port/layout.ts')
function range(){
 const source=readFileSync(new URL('port/paving.ts',root),'utf8')
 const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)))
 return new Function('pavementBounds',stripTypeScriptTypes(
 part('type Rect =','type Point =').replace('export ','')+
 'const list=landingSurface();const wholeDeck=()=>true;'+part('  const positions: number[]','  const mesh = new Mesh('))+
 'return {p:positions,idx:indices,n:normals,uv,weather:uv2}')(pavementBounds)
}
function analyze(p,idx,uv,w,width,expect){
 const x=i=>Math.fround(p[3*i]),z=i=>Math.fround(p[3*i+2])
 let area=0,reach=0,warp=0,paint=0,taper=0,worked=0,tri=0
 const pairs=new Set()
 for(let j=0;j<idx.length;j+=3){
  const a=idx[j],b=idx[j+1],c=idx[j+2]
  const q=.5*((x(b)-x(a))*(z(c)-z(a))-(x(c)-x(a))*(z(b)-z(a)))
  assert(q>0)
  const k=[a,b,c].map(i=>x(i)+','+z(i)).sort().join(':')
  assert(!pairs.has(k));pairs.add(k)
  tri++
  area+=q
  for(const i of [a,b,c]){
    paint+=(uv[i*2]+uv[i*2+1])*q/3
    taper+=w[i*width]*q/3
  }
  if (q<.000001)continue
  for(const [i,k]of[[a,b],[b,c],[a,c]]){
    reach=Math.max(reach,Math.abs(x(k)-x(i)),Math.abs(z(k)-z(i)))
    warp=Math.max(warp,((x(i)-x(k))**2+(z(i)-z(k))**2)/8e6)
  }
  worked++
 }
 if(expect){assert(reach<=pitch+.0005);assert(warp<=.000577)}
 return {tri,area,paint,taper,reach,warp,worked}
}
function query(p,idx,x,z){
 const samples=[]
 for(let k=0;k<idx.length;k+=3){
  const [a,b,c]=[idx[k],idx[k+1],idx[k+2]].map(i=>[Math.fround(p[3*i])-x,Math.fround(p[3*i+2])-z])
  const cr=(a,b)=>a[0]*b[1]-a[1]*b[0]
  const f=[cr(b,c),cr(c,a),cr(a,b)]
  if(Math.min(...f)<0)continue
  const total=f[0]+f[1]+f[2]
  samples.push([a,b,c].reduce((n,v,i)=>n+f[i]/total*(v[0]**2+v[1]**2),0)/2e6)
 }
 return samples
}
for(const site of ['alpine','ice','badlands']){
 const {p,n,idx,uv,weather}=site==='alpine'?range():pressing(site,site==='ice'?.012:.029)
 const width=site==='alpine'?2:3
 const start=performance.now(),faces=apronGrid(p,idx,[n,3],[uv,2],[weather,width])
 const cost=performance.now()-start
 for(const [a,w]of[[n,3],[uv,2],[weather,width],[p,3]]){assert.equal(a.length/w,p.length/3);assert(a.every(Number.isFinite))}
 assert(n.every((v,i)=>Math.abs(v-(i%3===1?1:0))<1e-6))
 const before=analyze(p,idx,uv,weather,width,false)
 const after=analyze(p,faces,uv,weather,width,true)
 console.log(site,'milliseconds',cost,'before',before,'after',after)
 const delta=Math.abs(before.area-after.area)
 assert(delta/before.area<.000002)
 assert(Math.abs(before.paint-after.paint)/before.area<.000002)
 assert(Math.abs(before.taper-after.taper)/before.area<.000004)
 // The viewer reads curvature relative to the ship. Interpolation error
 // relative to a tyre at the same XZ is the central second moment of the face.
 if(site==='badlands'){
  let worst=0,rays=0
  for (let along=-5;along<5;along+=.2) for(let side of [-1.5,0,1.5]){
    const x=278.0772705078125+along,z=1549+side
    const hit=query(p,faces,x,z); assert.equal(hit.length,1)
    worst=Math.max(...hit,worst);rays++
  }
  const old=query(p,idx,278.0772705078125,1549)
  const now=query(p,faces,278.0772705078125,1549)
  console.log({old,now,rays,worst})
  assert(old[0]>.9 && now[0]<.00058 && worst<.00058)
 }
}
