// Hosted Node 24 only. node tools/capital/orbits/walkroof.mjs
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
const { commandYard }=await library('fabric/command.ts')
const { canopy }=await library('fabric/concourse.ts')
const { boarding }=await library('../urban/admiralty/apron/boarding.ts')
const { default:boxes }=await library('../urban/admiralty/apron/clearance.json')
const [cx,cz,u,v,height]=boxes[0]
const min=[cx-u,0,cz-v],max=[cx+u,height,cz+v]
const eps=1e-6
const themes=['alpine','ice','badlands']
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const id=p=>p.map(x=>Math.round(x*1e5)).join(',')

// Sample the topmost actual surface in the same fixed aisle rectangle.
// This measures shape read from above without using palette or stock IDs.
function plan(parts){
  const roof=parts.flatMap(p=>p.tris.filter(t=>t.n[1]<-eps&&t.high[1]>12))
  const grid=[]
  for(let x=-33.71;x<34;x+=3.871)for(let z=165.12;z<283.7;z+=3.927){
    let y=-Infinity
    for(const t of roof){
      if(x<t.low[0]||x>t.high[0]||z<t.low[2]||z>t.high[2])continue
      const {a,b,c,n}=t
      const edge=(i,j)=>(j[0]-i[0])*(z-i[2])-(j[2]-i[2])*(x-i[0])
      if(Math.min(edge(a,b),edge(b,c),edge(c,a))< -eps)continue
      y=Math.max(y,a[1]-(n[0]*(x-a[0])+n[2]*(z-a[2]))/n[1])
    }
    assert.ok(y>=12.6-eps,'uncovered roof '+[x,z,y])
    grid.push(y)
  }
  return grid
}
function inspect(theme,lod){
  const w=new Works(),g=w.g,done=capture(w)
  canopy(commandYard(w,theme,lod))
  const parts=done()
  const low=min.map((_,k)=>Math.min(...parts.map(a=>a.low[k])))
  const high=max.map((_,k)=>Math.max(...parts.map(a=>a.high[k])))
  for(const k of [0,1,2])assert.ok(low[k]>=min[k]-eps&&high[k]<=max[k]+eps,'reservation '+[low,high])
  assert.ok(low[1]===0&&high[1]>20,'base or crown')
  let floor=Infinity
  for(const a of parts)if(a.low[0]<25&&a.high[0]>-25)floor=Math.min(floor,a.low[1])
  assert.ok(floor>=10.75,'passenger vault '+floor)
  assert.equal(w.lamps.length,2)
  for(const [i,p] of [[0,[-36.534,17.26458,304.896]],[1,[30.644,17.26458,288.944]]]){
    const lamp=w.lamps[i]
    assert.ok(distance(lamp.at,p)<eps,'moved approach beacon '+lamp.at)
    assert.equal(lamp.color,0xf25235)
    assert.equal(lamp.mode,1)
    assert.equal(lamp.size,1.86)
  }
  const triangles=g.idx.length/3
  assert.ok(triangles<[10000,24000,42000][lod],'budget '+triangles)
  const overlaps=skins(g,parts)
  const detached=islands(g,parts)
  const root=a=>{while(parts[a.root]!==a)a=parts[a.root];return a}
  const grounded=new Set(parts.filter(a=>a.low[1]<eps).map(root))
  const loose=[...new Set(parts.map(root).filter(a=>!grounded.has(a)))]
  let winding=0,open=0,emitterArea=0
  for(const a of parts){
    const edges=new Map()
    let cursor=0
    for(const t of a.tris){
      const area=Math.hypot(...t.n)
      assert.ok(area>1e-9&&Number.isFinite(area),'degenerate '+t.a)
      for(const [v,p] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
        const f=id(v)+' '+id(p),r=id(p)+' '+id(v)
        if(edges.has(r))edges.delete(r)
        else edges.set(f,true)
      }
      // capture() partitions contiguous Shell operations. A loft may
      // use indexed rings, so use the actual indices in emission order.
      cursor++
    }
    assert.ok(cursor,'empty '+a.method)
    // Individual face() calls also form the open backs of vent jambs.
    // Every solid member must close including its hidden end faces.
    if(a.method!=='face'&&edges.size)open++
  }
  let k=0
  for(const a of parts)for(const t of a.tris){
    const area=Math.hypot(...t.n)
    if(g.finish[2*g.idx[k]+1]===70)emitterArea+=area*.5
    for(let j=0;j<3;j++){
      const q=g.idx[k++]*3,N=g.norm.slice(q,q+3)
      assert.ok(Math.abs(Math.hypot(...N)-1)<eps,'normal '+t.a)
      if(!(N[0]*t.n[0]+N[1]*t.n[1]+N[2]*t.n[2]<-area*eps))winding++
    }
  }
  assert.equal(k,g.idx.length)
  const installed=new Works()
  boarding(commandYard(installed,theme,lod))
  assert.deepEqual(installed.g.pos.slice(0,g.pos.length),g.pos)
  assert.deepEqual(installed.g.idx.slice(0,g.idx.length),g.idx)
  // Gate, counters and walkways must fit the free passage under the roof.
  const extra=installed.g.pos
  for(let i=g.pos.length;i<extra.length;i+=3){
    const x=Math.abs(extra[i]),y=extra[i+1]
    assert.ok(x<29.6&&y<(x<24?floor:6.8),'boarding interference '+extra.slice(i,i+3))
  }
  console.log(theme,lod,{triangles,low,high,floor,lamps:w.lamps.length,emitterArea:+emitterArea.toFixed(2),
    winding,open,overlaps:overlaps.length,loose:loose.length,detached:detached.length})
  if(overlaps.length)console.log('overlaps',overlaps.slice(0,20))
  if(loose.length)console.log('loose',loose.slice(0,20).map(a=>[a.method,a.low,a.high]))
  assert.equal(winding+open+overlaps.length+loose.length+detached.length,0)
  return {grid:plan(parts),emitterArea}
}

let failures=0
const climates=[]
for(const theme of themes){
  const shapes=[]
  for(const lod of [0,1,2])try{
    const result=inspect(theme,lod)
    shapes.push(result)
    if(lod===0)climates.push(result.grid)
  }catch(e){console.log(theme,lod,e.stack);failures++}
  if(shapes.length!==3)continue
  const [a,,b]=shapes
  const delta=a.grid.reduce((s,v,i)=>s+Math.abs(v-b.grid[i]),0)/a.grid.length
  console.log(theme,'mean coarse to detailed change in metres',delta)
  assert.ok(delta<1.3,'roof silhouette changes too much')
}
for(const [j,a] of climates.entries())for(const b of climates.slice(j+1)){
  const fraction=a.filter((y,i)=>Math.abs(y-b[i])>1).length/a.length
  console.log('distinct roof area',fraction)
  assert.ok(fraction>.25)
}
assert.equal(failures,0)
