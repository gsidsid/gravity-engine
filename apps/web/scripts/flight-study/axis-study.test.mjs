import { strict as assert } from 'node:assert'
import test from 'node:test'
import { axisCount, cacheComparison, candidates, countAxis, indexOrders, misses, recordAxis } from './axis-study.mjs'
import { tileIndices } from '../../src/sandbox/land/tile.ts'

const tile = [8, -40, 128, -42, 103, 0, 24996]
const plane = [1,0,0,-105]
const planes = [plane, [0,1,0,45], [0,0,-1,95], [0,-1,0,106]]
const full = 26112

test('axis span retains both side skirts, both end skirts and any exact boundary contact', () => {
  assert.equal(axisCount(0,64), full)
  assert.equal(axisCount(0,0), 0)
  // x=104 is a grid line. Retain the touching cell on the other side as well.
  assert.deepEqual(candidates(tile,planes),[6*(66*17+64), full])
  assert.deepEqual(candidates(tile,[plane,[-1,0,0,113]]),[6*(66*7),full])
  assert.deepEqual(candidates(tile,[[0,1,0,-105]]),[0,0])
})

test('strip count agrees with an independent sweep over all projected cell boxes', () => {
  for (let k=0; k<40; k++) {
    const tests = Array.from({length:4},(_,i) => {
      const a = k*.457+i*Math.PI/2
      const u = Math.cos(a), v = .2*Math.sin(a*1.7), w = Math.sin(a)
      return [u,v,w, -u*69-v*6-w*32+10*Math.cos(a*7)]
    })
    const spans = [[],[]]
    for (let i=0; i<64; i++) for (const axis of [0,1]) {
      const x = tile[0], z = tile[1], step = tile[2]/64
      const xs = axis===0 ? [x+i*step, x+(i+1)*step] : [x,x+tile[2]]
      const zs = axis===1 ? [z+i*step, z+(i+1)*step] : [z,z+tile[2]]
      const hit = tests.every(([u,v,w,d]) =>
        xs.some(X => zs.some(Z => [tile[3],tile[4]].some(Y => X*u+Y*v+Z*w+d>=-1))))
      if (hit) spans[axis].push(i)
    }
    assert.deepEqual(candidates(tile,tests), spans.map(rows =>
      6*rows.reduce((n,i)=>n+66+((i===0||i===63)?64:0),0)))
  }
})

test('observed diagonal count wins over a weaker strip and failed pairing is rejected', () => {
  const log = { mode:'zoom', done:true, errors:[], steps:1, frames:[{ms:11},{ms:25}] }
  const data = { version:1, frames:log.frames.map(({ms},index) =>
    ({mode:log.mode,index,ms,planes,grids:[tile,[...tile.slice(0,6),600]],other:42})) }
  const totals=countAxis(data,log)
  assert.equal(totals.x,2)
  assert.equal(totals.savedPerFrame,tile[6]-candidates(tile,planes)[0])
  assert.equal(totals.indicesPerFrame,tile[6]+600+42)
  data.frames[1].ms++
  assert.throws(()=>countAxis(data,log),/Incomplete/)
})

test('a FIFO hit does not promote and a full-grid cache transforms each unique vertex once',()=>{
  assert.equal(misses([1,2,1,3,1],2),4)
  assert.equal(misses([1,2,1,3,1],3),3)
  assert.equal(misses(tileIndices(),4481),4481)
})

test('every cache model uses the same oriented quads and assigns skirts to their adjacent strip',()=>{
  const source=tileIndices(), original=new Map()
  for(let k=0;k<source.length;k+=6) {
    const v=Math.min(source[k],source[k+2])
    original.set(source.subarray(k,k+6).join(),[Math.min(63,v%65), Math.min(63,Math.floor(v/65))])
  }
  assert.equal(original.size,full/6)
  for(const [key,order] of Object.entries(indexOrders(source))){
    const seen=new Set()
    for(let k=0;k<order.length;k+=6) {
      const quad=order.subarray(k,k+6).join(), at=original.get(quad)
      assert.ok(at)
      seen.add(quad)
      if (!/^[xz]/.test(key)) continue
      const width=Number(key[1]), start=width*Math.floor(at[+(key[0]==='z')]/width)
      const offset=start?6*(66*start+64):0
      assert.ok(offset<=k && k<offset+axisCount(start,Math.min(64,start+width)))
    }
    assert.equal(seen.size,original.size)
  }
})

test('reordering full grids alone changes cache reuse without removing triangles',()=>{
  const sample={planes,grids:[[...tile.slice(0,5),0,full]]}
  const a=cacheComparison([sample],tileIndices())
  assert.equal(a.observedOrder.indices,full)
  assert.equal(a.axisOnly.indices,candidates(tile,planes)[0])
  assert.equal(a.fullBandedOnly.indices,full)
  assert.ok(a.fullBandedOnly.misses[1]<a.observedOrder.misses[1])
  assert.ok(a.bothBanded.indices>=a.axisOnly.indices)
})

test('observer pairs only measured main-camera draws before index restoration', t => {
  const scope = { __routeLog:{mode:'timed',ready:1,frames:[],route:{}},
    __afterFlightFrame: f=> { if (f.measured) scope.__routeLog.frames.push({ms:9}) } }
  const obs = () => ({ add(fn){ this.fn=fn } })
  const mesh = { name:'Ground tile',material:{name:'Mountain ecology',fillMode:0},renderingGroupId:0,
    getTotalIndices:()=>full,getTotalVertices:()=>4481,isVertexBufferUpdatable:()=>false,getIndices:()=>[],
    getWorldMatrix:()=>({m:[1,0,0,0,0,1,0,0,0,0,1]}),subMeshes:[{indexStart:0,indexCount:full}],
    getBoundingInfo:()=>({terrainFloor:tile[3],boundingBox:{
      minimumWorld:{x:tile[0],z:tile[1]},maximumWorld:{x:136,z:88,y:tile[4]}}}),
    onAfterRenderObservable:obs() }
  const camera={mode:0}, scene={onBeforeRenderingGroupObservable:obs(),onAfterRenderingGroupObservable:obs(),
    renderingManager:{},getActiveMeshes:()=>({length:1,data:[mesh]}),
    frustumPlanes:[null,null,...planes.map(([x,y,z,d])=>({normal:{x,y,z},d}))]}
  globalThis.window=scope
  globalThis.addEventListener=(_,fn)=>fn()
  t.after(()=>{ delete globalThis.window; delete globalThis.addEventListener })
  recordAxis()
  scope.__afterFlightFrame({scene,camera})
  const before=scene.onBeforeRenderingGroupObservable.fn
  before({camera,renderingManager:scene.renderingManager})
  mesh.subMeshes[0].indexCount=tile[6]
  mesh.onAfterRenderObservable.fn()
  scene.onAfterRenderingGroupObservable.fn()
  mesh.subMeshes[0].indexCount=full
  before({camera,renderingManager:{}})
  mesh.onAfterRenderObservable.fn()
  scope.__afterFlightFrame({scene,camera,measured:true})
  assert.deepEqual(scope.__axisStudy.frames,[{mode:'timed',index:0,ms:9,planes,grids:[tile],other:0}])
})
