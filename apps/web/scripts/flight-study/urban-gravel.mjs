// node scripts/flight-study/urban-gravel.mjs runs/q-dune/queues.json
// Replay the issued requests and reply order. Time serial generation
// separately from comparison. The game can skip positions under load.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { initSync, ground_gravel } from '../../src/pkg/gravity.js'
import { gravelMaps } from '../../src/sandbox/view/gravelMaps.ts'
import { goTo } from '../../src/sandbox/simulation/body.ts'

initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
for(const file of process.argv.slice(2)){
  const {worlds,jobs}=JSON.parse(readFileSync(file,'utf8'))
  const rows=jobs.filter(j=>j.kind==='gravel')
  assert(rows.length && rows.every(j=>j.end>=j.start && j.world===rows[0].world),
    'Expected complete deliveries on one chart')
  const world=worlds[rows[0].world], key=JSON.stringify(world)
  assert(!world.port && !world.town,'Use a wilderness flight without a paving recipe')
  goTo(world)
  const generate=job=>ground_gravel(key,job.x,job.z)
  const requests=rows.map(({address:[x,z],to})=>({kind:'gravel',world,x,z,to}))
  const warm=()=>ground_gravel(key,requests[0].x>=0?-6160:6160,0)
  warm()
  const start=performance.now()
  const reference=requests.map(generate)
  const allMs=performance.now()-start
  warm()
  const events=rows.flatMap((row,i)=>[{at:row.start,i},{at:row.end,i,done:true}]).sort((a,b)=>a.at-b.at)
  const pending=new Map(),received=[],waiting=new Map(),times=[]
  const name=({x,z,to})=>[x,z,to].join('/')
  const maps=gravelMaps(reply=>{
    const i=waiting.get(name(reply))
    assert.notEqual(i,undefined,'Unexpected target')
    waiting.delete(name(reply))
    received[i]=reply.pixels
  })
  let posts=0
  for(const {i,done} of events){
    const q=requests[i]
    const before=performance.now()
    if(!done){
      assert(!waiting.has(name(q)),'Ambiguous consumer')
      waiting.set(name(q),i)
      if(!maps.reuse(q)){
        posts++
        pending.set(q,generate(q))
      }
    }else if(pending.has(q)){
      const {kind,x,z,to}=q
      maps.complete(q,{kind,x,z,to,pixels:pending.get(q)})
      pending.delete(q)
    }
    await Promise.resolve()
    times.push(performance.now()-before)
  }
  maps.dispose()
  assert.equal(waiting.size,0)
  assert.equal(pending.size,0)
  for(const [i,answer] of reference.entries()){
    assert.equal(rows[i].bytes,answer.byteLength)
    assert.deepEqual(received[i],answer,'Map '+i)
  }
  console.log(JSON.stringify({file,jobs:rows.length,posts,matched:reference.length,allMs,
    retainedMs:times.reduce((a,b)=>a+b,0),
    limits:'Warmed JS and WASM. Fixed trace order, all misses in the baseline. No disk, browser transfer, texture upload or frame timing.'}))
}
