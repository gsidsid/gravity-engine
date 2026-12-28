import test from 'node:test'
import assert from 'node:assert/strict'
import { launchFence } from './launch.ts'
import { watchGraphics } from './recovery.ts'

function gpu(){
  let issued=0, flushes=0
  const freed=[]
  const gl={
    TIMEOUT_EXPIRED:1, CONDITION_SATISFIED:2, WAIT_FAILED:3, SYNC_GPU_COMMANDS_COMPLETE:4,
    state:1, fenceSync(type,flags){assert.equal(type,4);assert.equal(flags,0);return ++issued},
    clientWaitSync(id,flags,ns){assert.equal(flags,0);assert.equal(ns,0);return this.state},
    deleteSync(id){freed.push(id)},flush(){flushes++},
  }
  return {gl,gate:launchFence(gl),stats:()=>[issued,flushes,freed]}
}
test('a blocked GPU queues one hidden picture and keeps controls locked',()=>{
  const {gl,gate,stats}=gpu()
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(false),false)
  for(let i=0;i<150;i++){
    assert.equal(gate.pending(),true)
    assert.equal(gate.submitted(true),false)
  }
  assert.deepEqual(stats(),[1,0,[]])
  gl.state=gl.CONDITION_SATISFIED
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),false)
  assert.deepEqual(stats(),[2,1,[1]])
  gl.state=gl.TIMEOUT_EXPIRED
  assert.equal(gate.pending(),true)
  gl.state=gl.CONDITION_SATISFIED
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),true)
  assert.deepEqual(stats(),[2,1,[1,2]])
})
test('a reset or a failed fence cannot approve stale contents',()=>{
  const {gl,gate,stats}=gpu()
  gate.submitted(true)
  gate.reset()
  assert.equal(gate.submitted(true),false)
  gl.state=gl.WAIT_FAILED
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),false)
  gl.state=gl.CONDITION_SATISFIED
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(false),false)
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),false)
  gate.reset()
  gate.reset()
  assert.deepEqual(stats(),[5,4,[1,2,3,4,5]])
})
test('a cold tile defers assembly on the existing ticket without releasing controls',()=>{
  const {gl,gate,stats}=gpu()
  const order=[],issue=gl.fenceSync,flush=gl.flush
  gl.fenceSync=(...args)=>{order.push('issue');return issue(...args)}
  gl.flush=()=>{order.push('flush');flush()}
  assert.equal(gate.submitted(false,400),false)
  for(const now of [401,430,5400,7856]){
    assert.equal(gate.defersAssembly(now),true)
    assert.equal(gate.pending(),true)
  }
  assert.deepEqual(stats(),[1,1,[]])
  gl.state=gl.CONDITION_SATISFIED
  assert.equal(gate.pending(),false)
  assert.equal(gate.defersAssembly(8000),false)
  assert.equal(gate.submitted(true),false)
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),true)
  assert.deepEqual(stats(),[2,2,[1,2]])
  assert.deepEqual(order,['flush','issue','issue','flush'])
})
test('after a long timeout, resume normal assembly but still require the release fence',()=>{
  const {gl,gate,stats}=gpu()
  gate.submitted(false,500)
  assert.equal(gate.defersAssembly(10499),true)
  assert.equal(gate.defersAssembly(10500),false)
  assert.equal(gate.pending(),true)
  assert.equal(gate.submitted(true),false)
  gl.state=gl.CONDITION_SATISFIED
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),false)
  assert.equal(gate.pending(),false)
  assert.equal(gate.submitted(true),true)
  assert.deepEqual(stats(),[2,2,[1,2]])
})
test('cancel, failed waits, and missing or refused fences cannot strand a cold launch',()=>{
  for(const exit of ['reset','wait','absent','refused']){
    const {gl,gate,stats}=gpu(),issue=gl.fenceSync
    if(exit==='absent')gl.fenceSync=undefined
    if(exit==='refused')gl.fenceSync=()=>null
    assert.equal(gate.submitted(false,0),false)
    if(exit==='reset'){gate.reset();gate.reset()}
    if(exit==='wait'){gl.state=gl.WAIT_FAILED;assert.equal(gate.pending(),false)}
    assert.equal(gate.defersAssembly(1),false)
    assert.equal(gate.pending(),false)
    gl.fenceSync=issue
    gl.state=gl.CONDITION_SATISFIED
    assert.equal(gate.submitted(false),false)
    assert.equal(gate.defersAssembly(2),false)
    assert.equal(gate.pending(),false)
    assert.equal(gate.submitted(true),false)
    assert.equal(gate.pending(),false)
    assert.equal(gate.submitted(true),true)
    const [issued,,deleted]=stats()
    assert.equal(issued,deleted.length)
  }
})
test('losing a cold tile ticket retires it and recovery starts with a fresh release gate',()=>{
  const screen=Object.assign(new EventTarget(),{dataset:{state:'loading'}})
  const old=gpu()
  let fresh
  const dispose=watchGraphics(screen,()=>old.gate.reset(),()=>{fresh=gpu()},assert.fail,()=>{})
  old.gate.submitted(false,100)
  assert.equal(old.gate.defersAssembly(1000),true)
  screen.dispatchEvent(new Event('webglcontextlost',{cancelable:true}))
  assert.equal(old.gate.defersAssembly(1001),false)
  assert.deepEqual(old.stats(),[1,1,[1]])
  screen.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(fresh.gate.defersAssembly(1002),false)
  assert.equal(fresh.gate.submitted(true),false)
  fresh.gl.state=fresh.gl.CONDITION_SATISFIED
  assert.equal(fresh.gate.pending(),false)
  assert.equal(fresh.gate.submitted(true),true)
  dispose()
})
