import assert from 'node:assert/strict'
import test from 'node:test'
import { emptySeat, seating } from '../src/sandbox/simulation/survey.ts'
import { mapTexels } from '../src/sandbox/land/gravel.ts'
import { crew } from '../src/sandbox/view/crew.ts'
import { gravelMaps } from '../src/sandbox/view/gravelMaps.ts'

const world = { theme:'dune', seed:2026, port:false, place:[17152500,-102158100], globe:true }
const ask = (x,to=0,w=world) => ({kind:'gravel',world:w,x,z:32,to})
const map = (job,value) => ({kind:'gravel',x:job.x,z:job.z,to:job.to,
  pixels:new Uint8Array(4*mapTexels**2).fill(value)})

function workers(t,opening=false){
  const before=globalThis.Worker,jobs=[],out=[]
  globalThis.Worker=class {
    postMessage(q){
      if(q.kind==='retire')this.retired=true
      else jobs.push([this,q])
    }
    terminate(){}
  }
  const team=crew(world,r=>{if(r.kind==='gravel')out.push(r)},assert.fail)
  team.departure(opening)
  t.after(()=>{team.dispose();globalThis.Worker=before})
  while(jobs.length){
    const [worker,q]=jobs.shift()
    const data=q.kind==='terrain'?{kind:q.kind,part:q.part,data:{
      east:new Float64Array(),vertices:new Float32Array(),biomes:new Float32Array(),soils:new Uint8Array(),
    }}:q.kind==='seat'?{kind:q.kind,from:q.from,strip:q.strip,
      ...emptySeat((q.end-q.from)*(q.strip?.[1]??seating.rows))}:
      {kind:q.kind,tile:q.tile,to:q.to,geometry:{},paint:{}}
    worker.onmessage({data})
  }
  return {team,jobs,out}
}

test('survey workers share exact maps while busy and after a zoom reversal',async t=>{
  const {team,jobs,out}=workers(t)
  team.ask(ask(-272))
  team.ask(ask(-272,1))
  team.ask(ask(-272,1))
  team.ask(ask(-272,2,{...world,seed:7}))
  assert.equal(jobs.length,2)
  for(const [worker,q] of jobs.splice(0).reverse())worker.onmessage({data:map(q,q.to===2?92:41)})
  assert.deepEqual(out.map(r=>r.to).sort(),[0,1,2])
  for(const row of out){
    assert.deepEqual(row,map(row,row.to===2?92:41))
    structuredClone(row,{transfer:[row.pixels.buffer]})
  }
  team.ask(ask(-272,3,{...world}))
  assert.equal(out.length,3)
  await Promise.resolve()
  assert.deepEqual(out[3],map(ask(-272,3),41))
  assert.equal(jobs.length,0)
  team.ask(ask(-272,4))
  team.dispose()
  await Promise.resolve()
  assert.equal(out.length,4)
})

test('a retiring survey worker resolves its own subscribers before leaving',async t=>{
  let now=0
  t.mock.timers.enable({apis:['setTimeout']})
  t.mock.method(performance,'now',()=>now)
  Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})
  t.after(()=>{delete navigator.hardwareConcurrency})
  const {team,jobs,out}=workers(t,true)
  const second={...world,seed:333}
  team.ask(ask(-32))
  team.ask(ask(16,1))
  team.ask(ask(-32,2,second))
  team.ask(ask(-32,3,second))
  assert.equal(jobs.length,3)
  const [[a,q],[b,r],[c,s]]=jobs
  team.departure(false)
  now=2300
  t.mock.timers.tick(now)
  assert(!c.retired)
  c.onmessage({data:map(s,2)})
  assert(c.retired)
  a.onmessage({data:map(q,0)})
  b.onmessage({data:map(r,1)})
  assert(!a.retired&&!b.retired)
  team.ask(ask(-32,4,second))
  team.ask(ask(-32,5))
  await Promise.resolve()
  assert.deepEqual(out.sort((a,b)=>a.to-b.to).map(r=>r.pixels[0]),[0,1,2,2,2,0])
})

test('a new road recipe ignores active and completed maps of the previous cuts',async()=>{
  const out=[],g=gravelMaps(q=>out.push(q))
  const a=ask(16,1),b=ask(16,2),c=ask(32)
  assert.equal(g.reuse(c),false)
  g.complete(c,map(c,1))
  assert.equal(g.reuse(a),false)
  g.repave()
  assert.equal(g.reuse(c),false)
  assert.equal(g.reuse(b),false)
  g.complete(b,map(b,2))
  g.complete(a,map(a,3))
  assert(g.reuse(ask(16,3)))
  await Promise.resolve()
  assert.deepEqual(out.map(r=>[r.to,r.pixels[0]]),[[0,1],[2,2],[1,3],[3,2]])
  assert.equal(g.reuse({...b,z:64}),false)
  for(const change of [{seed:1},{port:true},{town:true},{day:1},{place:[1,2]},{globe:false},{theme:'alpine'}])
    assert.equal(g.reuse(ask(16,4,{...world,...change})),false)
  g.dispose()
})

test('sixteen maps use last access order, oversized maps never enter',async()=>{
  const out=[],g=gravelMaps(q=>out.push(q))
  const add=i=>{
    const q=ask(i*16)
    assert.equal(g.reuse(q),false)
    g.complete(q,map(q,i))
  }
  for(let i=0;i<16;i++)add(i)
  assert(g.reuse(ask(0)))
  add(16)
  assert(g.reuse(ask(0)))
  assert.equal(g.reuse(ask(16)),false)
  const q=ask(400)
  assert.equal(g.reuse(q),false)
  g.complete(q,{...map(q,99),pixels:new Uint8Array(4*mapTexels**2+1)})
  assert.equal(g.reuse(q),false)
  await Promise.resolve()
  assert.equal(out.length,20)
  g.dispose()
})
