import test from 'node:test'
import assert from 'node:assert/strict'
import { launchFence } from './launch.ts'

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
