import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { pack } from '../../src/sandbox/genesis/far.ts'
import { woodStrips } from '../../src/sandbox/genesis/woodStrips.ts'
import { tile } from '../../src/sandbox/genesis/farview.ts'
import { recordWood, woodSummary } from './wood-capture.mjs'
import { cache, replay, reserve } from './wood-replay.mjs'

const world=4101
const make=(id,species=0)=>({id,tree:{species,x:id*8,z:-15,height:7+id,seed:id*.031}})
const row=(t,b,l)=>[t.id,t.tree.species,t.tree.x,t.tree.z,t.tree.height,t.tree.seed,pack(t.tree,world).count,b,l]
const batch=(worker,start,rows)=>({world,worker,start:['zoom',1,false],end:['zoom',2,false],
  issued:start,received:start+1,rows,ms:1,bytes:rows.length*3848})
const trace=(...batches)=>({version:1,batches,errors:[]})

test('the probe accounts for every grouped slot including a skipped middle item',()=>{
  class GL {texSubImage2D(){}}
  class Worker {postMessage(){}}
  const window={__routeLog:{mode:'zoom',frames:[{}]}}
  runInNewContext('('+recordWood.toString()+')()',{window,Worker,WebGL2RenderingContext:GL})
  const gl=new GL(),worker=new Worker(),trees=[make(1),make(2),make(3),make(4)]
  const write=(data,x,y,w,h)=>gl.texSubImage2D(0,0,x,y,w,h,0,0,data)
  const strips=woodStrips(24,tile,write,write)
  worker.onmessage=({data})=>{
    strips.begin()
    strips.body.set([1,2,-1,3])
    strips.limb.set([2,3,-1,4])
    strips.write(data.grown)
  }
  worker.postMessage({world,measured:true,trees:[]})
  worker.postMessage({world,trees})
  const grown=trees.map(t=>pack(t.tree,world))
  worker.onmessage({data:{ids:trees.map(t=>t.id),grown,ms:10}})
  const log=JSON.parse(JSON.stringify(window.__woodEvidence))
  assert.deepEqual(log.errors,[])
  assert.deepEqual(log.batches[0].rows.map(r=>r.slice(-2)),[[1,2],[2,3],[-1,-1],[3,4]])
  assert.equal(woodSummary(log).zoom.uploads,4)
  assert.equal(woodSummary(log).zoom.atlas,3*(900+3072))
})

test('far worker probe counts only real writes made by the current far reply',()=>{
  class GL {texSubImage2D(){}}
  class Worker {postMessage(){}}
  const window={__routeLog:{mode:'zoom',frames:[{}]}}
  runInNewContext('('+recordWood.toString()+')()',{window,Worker,WebGL2RenderingContext:GL})
  const gl=new GL(),worker=new Worker(),other=new Worker()
  const trees=[make(1),make(2),make(3)]
  worker.onmessage=({data})=>{
    if(data.habits)return
    const first=data.grown[0]
    gl.texSubImage2D(0,0,18,25,18,25,0,0,new Uint8Array(900))
    gl.texSubImage2D(0,0,0,12,192,1,0,0,first.table)
    const second=data.grown[1]
    gl.texSubImage2D(0,0,0,16,192,1,0,0,second.table)
    void data.grown[2]
  }
  worker.postMessage({world,measured:false,trees:[]})
  worker.onmessage({data:{habits:new Uint8Array(2)}})
  other.postMessage({world,trees})
  worker.postMessage({world,trees})
  const grown=trees.map(t=>pack(t.tree,world))
  const data={ms:1,ids:[1,2,3],grown}
  worker.onmessage({data})
  assert.equal(data.grown,grown)
  gl.texSubImage2D(0,0,0,0,192,1,0,0,grown[0].table)
  const log=JSON.parse(JSON.stringify(window.__woodEvidence))
  assert.deepEqual(log.errors,[])
  assert.equal(log.batches.length,1)
  assert.deepEqual(log.batches[0].rows.map(r=>r.slice(-2)),[[57,12],[-1,16],[-1,-1]])
  const observed=woodSummary(log).zoom
  assert.equal(observed.neither,1)
  assert.equal(observed.limbOnly,1)
  assert.equal(observed.atlas,900+2*3072)
})

test('same ID requires exact full identity and budget, with fresh reuse on eviction',()=>{
  const r=row(make(1),0,0),other=row(make(2),1,1)
  const c=cache(Math.max(776+16*r[6],776+16*other[6]))
  c.store(world,r,'original')
  assert.equal(c.get(world,r).packet,'original')
  assert.equal(c.get(world+1,r),undefined)
  for(let i=0;i<=5;i++){
    const changed=r.slice()
    changed[i]+=.001
    assert.equal(c.get(world,changed),undefined)
  }
  const pinned=c.get(world,r)
  c.store(world,other,'new')
  assert.equal(c.get(world,r),undefined)
  assert.equal(pinned.packet,'original')
})

test('cached acknowledgments preserve exact identity, use no packet bytes and can upload live prefixes',()=>{
  class GL {texSubImage2D(){}}
  class Worker {postMessage(){}}
  const window={__routeLog:{mode:'zoom',frames:[{}]}}
  runInNewContext('('+recordWood.toString()+')()',{window,Worker,WebGL2RenderingContext:GL})
  const gl=new GL(),worker=new Worker(),t=make(1)
  const g=pack(t.tree,world)
  g.table=g.table.slice(0,4*g.count)
  worker.onmessage=({data})=>{
    const packet=data.grown[0]
    if(packet)gl.texSubImage2D(0,0,0,0,18,25,0,0,new Uint8Array(900))
    else gl.texSubImage2D(0,0,0,0,g.count,1,0,0,g.table)
  }
  worker.postMessage({world,measured:true,trees:[]})
  worker.postMessage({world,trees:[t]})
  worker.onmessage({data:{ids:[1],grown:[g],ms:1}})
  worker.postMessage({world,trees:[{...t,cached:true}]})
  worker.onmessage({data:{ids:[1],grown:[null],ms:0}})
  const log=JSON.parse(JSON.stringify(window.__woodEvidence))
  assert.deepEqual(log.errors,[])
  const stats=woodSummary(log).zoom
  assert.equal(stats.hits,1)
  assert.equal(stats.atlas,900+16*g.count)
  assert.equal(stats.transfer,776+16*g.count)
  assert.equal(replay(log,1,true).totals.zoom.clientTransfer,stats.transfer)
})

test('replay preserves both tree forms, transfer ownership, worker lifetime and contiguous atlas rows',()=>{
  const first=batch(1,1,[row(make(1),54,0),row(make(2,15),55,1),row(make(3),56,2)])
  const second=batch(1,3,[row(make(2,15),-1,0)])
  const third=batch(2,5,[row(make(2,15),-1,1)])
  const data=trace(first,second,third)
  const r=replay(data,1,true)
  assert.equal(r.verify.checked,5)
  assert.equal(r.totals.zoom.clientHits,1)
  assert.equal(r.totals.zoom.workerHits,1)
  assert.equal(r.totals.zoom.allHitBatches,1)
  assert.equal(r.totals.zoom.strips,5)
  assert.equal(r.totals.zoom.writes,8)
  assert.equal(r.totals.zoom.clientTransfer,r.totals.zoom.workerTransfer-776-16*second.rows[0][6])
  assert.equal(replay(data,0).totals.zoom.clientHits,0)
  second.rows[0][6]--
  assert.throws(()=>replay(data,1,true))
})

test('duplicate pending IDs and wrong packet bytes fail the study',()=>{
  const a=batch(1,1,[row(make(1),-1,1)])
  const b=batch(1,2,[row(make(1),-1,1)])
  a.received=4
  assert.throws(()=>replay(trace(a,b),1),/in-flight/)
  b.bytes--
  assert.throws(()=>replay(trace(b),1))
})

test('replay accepts the final dense row but rejects an overflow',()=>{
  const a=row(make(1),-1,2047)
  assert.equal(replay(trace(batch(1,1,[a])),1).totals.zoom.writes,1)
  a[8]=2048
  assert.throws(()=>replay(trace(batch(1,1,[a])),1))
})

test('only previously evicted matching slots can reuse dormant GPU payloads',()=>{
  const a=row(make(1),0,0),b=row(make(2),0,-1)
  const c=row(make(3),-1,0)
  const data=trace(...[a,b,c,a].map((r,i)=>batch(1,2*i+1,[r])))
  assert.equal(reserve(data,0,0).totals.zoom.bodyHits,0)
  assert.equal(reserve(data,1,0).totals.zoom.avoidedPrefixBytes,900)
  assert.equal(reserve(data,0,1).totals.zoom.avoidedPrefixBytes,16*a[6])
  assert.throws(()=>reserve(trace(batch(1,1,[a]),batch(1,3,[a])),1,1),/already resident/)
})
