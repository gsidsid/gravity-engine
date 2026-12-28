import assert from 'node:assert/strict'
import test from 'node:test'
import { preflight } from '../src/sandbox/view/preflight.ts'

test('only a few periodic draws are needed while the covered city awaits its street library',()=>{
  const gate=preflight(), draws=[]
  // Replay the cadence of a slow 4 Hz launch, then an ordinary 60 Hz one.
  for(const hz of [4,60]){
    gate.reset()
    draws.length=0
    for(let i=0;i<240;i++){
      if(gate.draw(1000*i/hz,true,i>=11,true)) draws.push(i)
    }
    assert.deepEqual(draws.slice(0,2),[0,11]) // first sky and first city
    assert.ok(draws.length<=11 && draws.length>=5)
    for(let i=2;i<draws.length;i++){
      const gap=draws[i]-draws[i-1]
      assert.ok(gap>=24 && gap>=hz)
      assert.ok(gap<=Math.max(24,hz)+1)
    }
  }
})

test('the cockpit gets actual draws before the builder takes the spare turns',()=>{
  for(const port of [true,false]){
    const gate=preflight(), draws=[]
    for(let i=0;i<100;i++){
      if(gate.draw(i*70,port,false,draws.length>=4))draws.push(i)
    }
    assert.deepEqual(draws.slice(0,4),port?[0,4,8,12]:[0,1,2,3])
    assert.equal(draws[4]-draws[3],24)
    gate.reset()
    assert.equal(gate.draw(7000,port,false,true),true)
    assert.equal(gate.draw(7001,port,false,true),false)
    assert.equal(gate.draw(7002,port,true,true),true)
    assert.equal(gate.draw(7003,port,true,true),false)
  }
})

test('each driver heartbeat makes progress even after a multi-second stall',()=>{
  const gate=preflight()
  const paid=[]
  for(let i=0;i<1000;i++)
    if(gate.draw(3000*i,true,true,true))paid.push(i)
  assert.equal(paid.length,42)
  assert.equal(paid.at(-1),984)
})
