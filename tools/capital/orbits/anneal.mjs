// Node 24. The terminal's nine floor charts, without a scene or a map.
import assert from 'node:assert/strict'
import {Works,library} from '../terrace/load.mjs'
const {commandYard}=await library('fabric/command.ts')
const {terminalFloor}=await library('fabric/surfaces.ts')
const {surface}=await library('../urban/admiralty/apron/surface.ts')
const {finish}=await library('../frontage/stock.ts')
const themes=['alpine','ice','badlands']
for(const [index,theme] of themes.entries())for(const lod of [0,1,2]){
  const w=new Works(), d=commandYard(w,theme,lod)
  const {pos,idx,norm,finish:material,uv}=w.g
  terminalFloor(w,theme,()=>surface(d))
  const n=pos.length/3, k=idx.length
  // A deliberately wrong outward hint still has the correct sign. Its
  // projected width would be wrong if the winding hint were used for UVs.
  const a=[1,2,3],b=[5,2,6],c=[5,11,6],e=[1,11,3]
  d.t.face([a,b,c,e],d.hull,[0,0,1])
  d.t.face([[0,-1,0],[0,-1,30],[40,-1,30],[40,-1,0]],d.service,[0,-1,0])
  assert.equal(pos.length/3,n+8)
  for(let i=n;i<n+8;i++){
    assert.equal(Math.floor(uv[2*i+1]),4+index)
    assert.ok(uv[2*i]<-.5)
  }
  const offset=i=>uv[2*i]+.5-Math.floor(uv[2*i]+.5)
  assert.ok(Math.abs(Math.abs(offset(n)-offset(n+1))-.8)<1e-7)
  assert.ok(Math.abs(uv[2*n+5]-uv[2*n+3]-.8)<1e-7)
  // Mirror upload.ts. In particular, its articulated masks no longer
  // exist by the time the original stock backfill is invoked.
  const chart=new Float32Array(4*(n+8))
  const groups=w.uniforms.slice()
  const treatments=new Map()
  for(const [lo,hi,kind] of groups){
    assert.ok(lo>=0&&hi<=n)
    treatments.set(kind,(treatments.get(kind)??0)+(hi-lo))
  }
  w.uniforms.length=0
  for(let i=0;i<n+8;i++){
    if(material[2*i+1]>=64){
      chart[i*4+2]=material[2*i+1]
      chart[i*4+3]=material[2*i]
    }
  }
  for(const [lo,hi] of w.heated??[])for(let i=lo;i<hi;i++)if(norm[3*i+1]>.7)chart[4*i]=-1
  const before=chart.slice()
  w.chartStock(pos,chart)
  let area=0,hot=0
  for(let i=0;i<k;i+=3){
    const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
    const signed=(pos[b]-pos[a])*(pos[c+2]-pos[a+2])-(pos[b+2]-pos[a+2])*(pos[c]-pos[a])
    assert.ok(signed>0,'floor winding or degenerate partition')
    area+=signed/2
  }
  assert.ok(Math.abs(area-672*378)<.005,'touchdown coverage '+area)
  for(let i=0;i<n;i++){
    const j=i*4
    assert.equal(pos[3*i+1],0)
    assert.ok(Math.abs(norm[3*i+1]-1)<1e-8)
    assert.equal(chart[j],before[j])
    assert.equal(chart[j+1],-8-index)
    assert.ok(chart[j+2]>=64&&chart[j+2]<=74&&chart[j+3]>0&&chart[j+3]<=1)
    if(before[j+2])assert.equal(chart[j+2],before[j+2])
    if(chart[j]===-1)hot++
  }
  for(const [lo,hi,kind] of groups){
    if(kind===finish.optic||kind===finish.signal||kind===finish.paint){
      for(let i=lo;i<hi;i++)assert.equal(chart[4*i+2],kind===finish.optic?70:kind===finish.signal?64:72)
    }
  }
  assert.equal(hot>0,theme==='ice')
  assert.ok(treatments.has(finish.signal)&&treatments.has(finish.optic))
  assert.deepEqual(chart.slice(4*n),before.slice(4*n))
  console.log(theme,lod,{m2:+area.toFixed(3),vertices:n,treatments:treatments.size,heatedVertices:hot})
}
