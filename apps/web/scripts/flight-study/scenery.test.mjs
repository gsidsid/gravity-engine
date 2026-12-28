import test from 'node:test'
import assert from 'node:assert/strict'
import {sceneryWorker} from './scenery-page.mjs'
import {loadSlices} from './scenery-slices.mjs'
import {activity} from './scenery.mjs'

test('nested blocking spans are not counted twice, worker occupancy is simultaneous',()=>{
  const rows=[{kind:'plan',ts:0,dur:8},{kind:'pilot',ts:4,dur:8},{kind:'far-2',ts:0,dur:10,tdur:7},
    {kind:'landscape-7',ts:5,dur:4,tdur:2},{kind:'order-0',ts:7,dur:6},{kind:'gardener-5',ts:7,dur:5,tdur:1}]
  const graphics=[{name:'Flush',ts:0,dur:6},{name:'WaitForCmd',ts:2,dur:1},
    {name:'Flush',ts:2,dur:1},{name:'Finish',ts:4,dur:3}]
  const r=loadSlices(rows,graphics,2,14)
  assert.equal(r.graphics,5)
  assert.equal(r.waits,4)
  assert.equal(r.flushes,4)
  assert.equal(r.none,1)
  assert.equal(r.atLeastTwo,7)
  assert.equal(r.atLeastFour,2)
  assert.equal(r.scenery,23)
  assert.equal(r.plan,6)
  assert.equal(r.pilot,8)
  assert.equal(r.sceneLow,8)
  assert.equal(r.sceneHigh,16)
})

function locks(){
  const lines=new Map(),names=[]
  return {names,request(name,fn){
    names.push(name)
    const job=(lines.get(name)??Promise.resolve()).then(fn)
    lines.set(name,job)
    return job
  }}
}
const yieldTurn=()=>new Promise(resolve=>setImmediate(resolve))

test('a delayed terrain post holds its permit, transfer and handler identity survive',async()=>{
  const permit=locks(),events=[],messages=[],queued=[]
  const mock={onmessage(e){
    assert.equal(this,mock)
    queued.push(e)
    // The actual worker returns after enqueuing make() and before its post.
    return Promise.resolve()
  },postMessage(...args){assert.equal(this,mock);messages.push(args)}}
  const flora={onmessage(e){queued.push(e);return 3}}
  sceneryWorker({arm:'single',name:'landscape',index:0},mock,k=>events.push(k),permit)
  sceneryWorker({arm:'single',name:'gardener',index:1},flora,k=>events.push(k),permit)
  const ev={data:{kind:'seat'}},grow={data:{tree:41}}
  const t=mock.onmessage(ev),g=flora.onmessage(grow)
  await yieldTurn()
  assert.deepEqual(queued,[ev])
  const other={kind:'detail'},tile={data:{kind:'tile'}}
  mock.postMessage(other)
  await mock.onmessage(tile)
  assert.deepEqual(queued,[ev,tile])
  assert.equal(events.filter(k=>k.endsWith('-out')).length,0)
  const post={kind:'seat'},args={transfer:[new ArrayBuffer(5)]}
  mock.postMessage(post,args)
  await t;assert.equal(await g,3)
  assert.equal(messages[0][0],other)
  assert.equal(messages[1][0],post)
  assert.equal(messages[1][1],args)
  assert.equal(queued[2],grow)
  assert.deepEqual(permit.names,['flight-study-all','flight-study-all'])
})

test('split schedules independent plant and terrain permits while preserving per-worker queue order',async()=>{
  const p=locks(),arrived=[]
  const worker={onmessage:e=>arrived.push(e.data.id)}
  sceneryWorker({arm:'split',name:'pasture',index:4},worker,()=>{},p)
  const todo=Array.from({length:6},(_,id)=>worker.onmessage({data:{id,survey:{}}}))
  const ground={onmessage(){ground.postMessage({kind:'gravel'})},postMessage(){}}
  sceneryWorker({arm:'split',name:'landscape',index:2},ground,()=>{},p)
  await Promise.all([...todo,ground.onmessage({data:{kind:'gravel'}})])
  assert.deepEqual(arrived,[0,1,2,3,4,5])
  assert.equal(p.names.filter(x=>x==='flight-study-plant').length,6)
  assert.equal(p.names.filter(x=>x==='flight-study-terrain').length,1)
})

test('permit evidence rejects overlapping jobs and retains unfinished demand',()=>{
  const workers=['landscape','gardener']
  const events=[]
  const add=(id,n,ts)=>{
    for(const [i,t] of ts.entries())events.push({pid:1,tid:id+1,ts:t*1000,
      name:['flight-matrix-work',workers[id],id,n,id===0?'rubble':'gardener',['ask','run','out'][i]].join('-')})
  }
  add(0,0,[1,2,20]);add(1,0,[1,3,8]);add(1,1,[3,9,31]);add(1,2,[5])
  const run=arm=>activity(events,0,30000,arm,workers)
  const result=run('split')
  assert.equal(result.groups.gardener.completed,1)
  assert.equal(result.groups.gardener.working,1)
  assert.equal(result.groups.gardener.waiting,1)
  assert.equal(result.groups.gardener.longestWaitMs,25)
  assert.throws(()=>run('single'),/Overlapping permits/)
  events[7].ts=5000
  assert.throws(()=>run('split'),/worker order/)
})
