import test from 'node:test'
import assert from 'node:assert/strict'
import {branchPriority,forwardFlight} from './woodPriority.ts'

const view=z=>({x:10,y:30,z,gaze:{x:0,y:0,z:1},edges:new Float64Array(12),pixel:.001})
const local={x:0,y:20,z:-52}

test('only a matching stable flight request supplies a forward pose',()=>{
  const flight=forwardFlight(),start=view(0),at=view(40)
  flight.post(start,undefined,local)
  assert.equal(flight.at(start),undefined)
  flight.post(at,start,local)
  assert.deepEqual(flight.at(at),{x:10,y:30,z:80})
  assert.equal(flight.at(view(41)),undefined)
  assert.equal(flight.at({...at,pixel:.002}),undefined)
  assert.equal(flight.at({...at,edges:undefined}),undefined)
  assert.equal(flight.at({...at,edges:at.edges.map(()=>.03)}),undefined)
})

test('orbit, turn, zoom, stop, cut, reverse and missing lens retain ordinary order',()=>{
  for(const [to,lens] of [
    [view(40),{...local,x:1}],[{...view(40),edges:new Float64Array(12).fill(.03)},local],
    [view(40),{...local,z:-30}],[{...view(40),pixel:.0009},local],[view(0),local],
    [view(220),local],[view(-40),local],[view(40),undefined],[{...view(40),edges:undefined},local],
  ]){
    const flight=forwardFlight(),start=view(0)
    flight.post(start,undefined,local)
    flight.post(to,start,lens)
    assert.equal(flight.at(to),undefined)
  }
})

test('priority preserves the original survey, held and in-flight addresses, and body-only slots',()=>{
  const ids=Uint32Array.of(10,20,30,40,50,60,70,80),before=ids.slice()
  const branch=new Set([10,20,40,50,60,70,80])
  const held=new Map([[20,0]]),asked=new Map([[50,{}]])
  const seen=[],rank=branchPriority(7)
  const next=rank(ids,branch,held,asked,id=>{seen.push(id);return id===40||id===70})
  assert.deepEqual(seen,[10,40,60,70,80])
  assert.deepEqual(next,Uint32Array.of(40,20,30,70,50,10,60,80))
  assert.deepEqual(ids,before)
  assert.equal(rank(next,branch,held,asked,id=>id===40||id===70),next)
  assert.equal(rank(ids,branch,held,asked,()=>true),ids)
  assert.equal(rank(ids,branch,held,asked,()=>false),ids)
  assert.equal(branchPriority(1)(ids,branch,held,asked,id=>id===80),ids)
})
