// Build a terminal's actual fixture prototypes once, then check that the
// instancer sends metre-scale kit geometry to the correct world sockets.
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { Works, library } from '../terrace/load.mjs'
const {boardingFixtures,threshold,localPads,roomOffset}=await library('harbours/localair/locations.ts')
const {furnishings, inventory}=await library('../urban/fittings.ts')
const {streetPlan}=await library('projectors/plan.ts')
for(const file of process.argv.slice(2)){
 const city=streetPlan(JSON.parse(readFileSync(file)).capital)
 const [x,z,y,,c,s,role]=city.gate
 const theme=['alpine','badlands','ice'][role], rows=boardingFixtures(theme)
 const origin=localPads(theme)[1], h=threshold[theme]
 const ready=inventory(theme), limits=[], placed=[], meshes=new Map()
 assert.equal(rows.length,6)
 const map=r=>[x+c*r.x+s*r.z,y+r.y,z-s*r.x+c*r.z]
 const streets={
  part(key,make){
   if(!meshes.has(key))meshes.set(key,{key,make})
   return meshes.get(key)
  },
  visible(){return true},
  request(p){
   if(!p.mesh){
    const w=new Works()
    p.make(w)
    const low=[Infinity,Infinity,Infinity],high=low.map(()=>-Infinity)
    const {pos,idx}=w.g
    assert.ok(idx.length>0&&idx.length%3===0)
    for(let i=0;i<pos.length;i++){
     const k=i%3
     low[k]=Math.min(low[k],pos[i])
     high[k]=Math.max(high[k],pos[i])
    }
    assert.ok([...low,...high].every(Number.isFinite))
    const model=ready.entries.get(p.key.split(' ')[1])
    assert(model)
    const {width:a,height:b,depth:d,clear:[side,back,front,top]}=model
    assert.ok(low[0]>=-a*.5-side-.001&&high[0]<=a*.5+side+.001)
    assert.ok(low[2]>=-d*.5-back-.001&&high[2]<=d*.5+front+.001)
    assert.ok(low[1]>=-.085&&low[1]<=.016&&high[1]<=b+top+.001,JSON.stringify([p.key,low,high]))
    const triangles=idx.length/3
    console.log(theme,p.key,triangles,low.concat(high).map(a=>+a.toFixed(3)).join())
    p.mesh={getTotalIndices(){return triangles*3}}
   }
   return true
  },
  stand(p,a,b,h,u,v){
   placed.push({id:p.key.split(' ')[1],p,a,b,h,u,v})
  }
 }
 const life=furnishings(streets,city,theme)
 const radius=new Set()
 for(const r of rows){
  const piece=ready.entries.get(r.id)
  const {width:a,height:b,depth:d,clear:[side,back,front,top]}=piece
  const l=r.x-a/2-side,w=r.x+a/2+side
  const e=r.z-d/2-back,f=r.z+d/2+front
  assert.ok(limits.every(q=>q.w<=l||q.l>=w||q.f<=e||q.e>=f))
  limits.push({l,w,e,f})
  // Back wall, swept concourse, ceiling, grate and nearest counter.
  assert.ok(e>=h-47.72&&f<h-39&&b+top+.085<4.93,JSON.stringify([r,e,f,b,top]))
  assert.ok(Math.abs(r.z-h+roomOffset)+d*.5<1.8995)
  assert.ok(Math.abs(r.x-origin.x)>41+side+a/2)
  const [u,v,m]=map(r)
  placed.length=0
  life.begin()
  life.draw({x:u,y:v+1.7,z:m+2.8})
  const hit=placed.find(p=>Math.hypot(p.a-u,p.b-v,p.h-m)<.0001)
  assert.equal(hit?.id,r.id)
  assert.equal(hit.u,c)
  assert.equal(hit.v,s)
  assert.ok(hit.p.key.startsWith('fixture ')||hit.p.key.startsWith('hardware '),hit.p.key)
  radius.add(hit.id)
 }
 assert.equal(radius.size,3)
 placed.length=0
 life.begin()
 life.draw({x,y,z})
 assert.equal(placed.length,0)
 console.log(theme,file,'verified',rows.length,'seats, anchored at',origin.id,'available only on approach')
}
