/** Narrow phase for a handful of Works prototypes. Oriented triangle pairs,
 * including edge contacts on coplanar caps, are tested only after two AABB
 * rejections. A fully buried part counts as detached for manual inspection. */
import { Works } from '../terrace/load.mjs'
import { capture,select } from '../terrace/check.mjs'
import { pathToFileURL } from 'node:url'
const tol=.00012, sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
function near(a,b){
  return a.low[0]<=b.high[0]+tol && a.low[1]<=b.high[1]+tol && a.low[2]<=b.high[2]+tol &&
    b.low[0]<=a.high[0]+tol && b.low[1]<=a.high[1]+tol && b.low[2]<=a.high[2]+tol
}
export function tri(a,b,c){
  const edges=[sub(b,a),sub(c,b),sub(a,c)]
  return {a,b,c,edges,n:cross(edges[0],edges[1]),low:a.map((x,i)=>Math.min(x,b[i],c[i])),high:a.map((x,i)=>Math.max(x,b[i],c[i]))}
}
function separate(a,b,n){
  const l=dot(n,n)
  if(l<1e-24)return false
  const A=dot(a.a,n), B=dot(a.b,n), C=dot(a.c,n), D=dot(b.a,n), E=dot(b.b,n), F=dot(b.c,n)
  return Math.max(A,B,C)+tol*Math.sqrt(l)<Math.min(D,E,F)||Math.max(D,E,F)+tol*Math.sqrt(l)<Math.min(A,B,C)
}
export function contact(a,b){
  if(!near(a,b)||separate(a,b,a.n)||separate(a,b,b.n))return false
  for(const e of a.edges)for(const f of b.edges)if(separate(a,b,cross(e,f)))return false
  // Edge normals remain valid when the triangles are coplanar.
  for(const e of a.edges)if(separate(a,b,cross(a.n,e)))return false
  for(const e of b.edges)if(separate(a,b,cross(b.n,e)))return false
  return true
}
export function islands(g,parts){
  const vertices=Array.from({length:g.pos.length/3},(_,i)=>g.pos.slice(i*3,i*3+3))
  let k=0
  for(const [i,p] of parts.entries()){p.tris=[];p.root=i}
  for(let j=0;j<g.idx.length;j+=3){
    while(g.idx[j]>=parts[k].end)k++
    parts[k].tris.push(tri(vertices[g.idx[j]],vertices[g.idx[j+1]],vertices[g.idx[j+2]]))
  }
  const root=p=>{while(parts[p.root]!==p)p=parts[p.root];return p}
  const sorted=[...parts].sort((a,b)=>a.low[0]-b.low[0])
  for(let i=0;i<sorted.length;i++) {
    const a=sorted[i]
    for(let j=i+1;j<sorted.length;j++) {
      const b=sorted[j]
      if(b.low[0]>a.high[0]+tol)break
      if(root(a)===root(b)||!near(a,b))continue
      if(a.tris.some(x=>near(x,b)&&b.tris.some(y=>contact(x,y))))root(b).root=root(a).root
    }
  }
  const groups=new Map()
  for(const p of parts){const r=root(p);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(p)}
  return [...groups.values()].sort((a,b)=>b.length-a.length).slice(1).filter(G=>!G.some(p=>p.low[1]<tol))
}
if (import.meta.url === pathToFileURL(process.argv[1]??'').href) {
  const [filter='',theme='',level=''] = process.argv.slice(2)
  const items = await select('infrastructure',filter)
  let draws=0, issues=0
  for(const a of items)for(const t of theme?[theme]:a.themes)for(const fine of level?[level==='near']:[false,true]) {
    const w=new Works(),captureParts=capture(w)
    a.draw(w,t,fine)
    const detached=islands(w.g,captureParts())
    draws++; issues+=detached.length
    if(detached.length)console.log(a.id,t,fine,detached.map(group=>{
      const p=group[0]
      return group.length+' '+p.method+' at '+p.low.map((x,i)=>((x+p.high[i])/2).toFixed(4)).join(',')
    }))
  }
  console.log({draws,issues})
  process.exitCode=issues?1:0
}
