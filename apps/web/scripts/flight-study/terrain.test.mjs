import { test } from 'node:test'
import assert from 'node:assert/strict'
import { quads, spacing, gridTile } from '../../src/sandbox/land/tile.ts'
import { screen, compare, topology } from './terrain-screen.mjs'
import { handoff } from './terrain.mjs'

function field(level=0,x=0,z=0) {
  const n=(quads+1)**2, packet=new Uint8Array(12+36*n)
  new DataView(packet.buffer).setUint32(0,n,true)
  const key={level,x,z}
  return {...key,...gridTile(packet,key,()=>0)}
}
const eye={x:256,y:30,z:-590,pitch:0,sign:1,fov:.82}
test('flat ground is front-facing, repeatable and monotonic under a visible ridge',()=>{
  const tile=field(), a=screen([tile],eye)
  const stats=compare(a,screen([tile],eye))
  assert.equal(stats.edgeMax,0)
  assert.equal(stats.mask,0)
  assert.equal(stats.depthP95m,0)
  assert.equal(a.work.backVisible,0)
  assert.ok(a.work.footprint && a.work.fragments>=a.work.writes && a.work.writes>=a.work.footprint)
  for(let i=0;i<=quads;i++)tile.heights[33*(quads+1)+i]=32
  const b=screen([tile],eye), c=screen([tile],eye,true)
  assert.ok(compare(a,b).edgeMax>10)
  assert.ok(compare(b,c).edgeP95>10)
  assert.ok(b.work.fragments>b.work.footprint)
  assert.ok(topology.thin<topology.full)
})
test('actual handoff distinguishes a missed child knot from a broken shared edge',()=>{
  const parent=field(), children=[0,1,2,3].map(i=>field(-1,i&1,i>>1))
  const flat=handoff(parent,children)
  assert.equal(flat.siblingMismatches,0)
  assert.equal(flat.coincidentMaxM,0)
  children[0].heights[quads+2]=spacing(-1)
  const bump=handoff(parent,children)
  assert.ok(bump.heightMaxM>=4 && bump.rawBoundaryMaxM<.001)
  children[0].heights[quads]=1
  const split=handoff(parent,children)
  assert.ok(split.siblingMismatches && split.rawBoundaryMaxM>=1 && split.coincidentMaxM>=1)
})
