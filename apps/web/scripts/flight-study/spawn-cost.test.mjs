import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnCost} from './spawn-cost.mjs'

function input(arm='stock'){
  const frame=(t,key)=>{
    const change=Number(key!=='stock')
    return {ms:t+64,render:[1280,720],output:[1280,720],cut:{arm:key,entered:t,began:t+30,ended:t+60,
      chartMs:21,updates:1,suspended:0,bypasses:Number(key==='lean'),calls:1,indices:3,changed:change,work:3*change,
      gap:{},traffic:{alloc:[1,127,4,4,0]},groups:{'main/city':[1,3,change,3*change]}}}
  }
  const paused=[frame(0,'stock'),frame(100,'stock')],before=paused.at(-1)
  return {trace:{arms:[arm],errors:[]},errors:[],arm,before,paused,frames:[frame(220,arm),frame(320,arm),frame(420,arm)],
    start:200,duration:200,plans:[{sentMs:122,replyMs:235},{sentMs:391,replyMs:440},{sentMs:480}]}
}
test('partitions each native callback without charging worker overlap, and counts only completed frames',()=>{
  const log=input(),{active,ready,plans,pendingMs}=spawnCost(log)
  assert.deepEqual(log.errors,[])
  assert.equal(active.count,2)
  assert.equal(ready.count,1)
  assert.equal(active.interval.mean,92)
  assert.equal(active.prepare.mean+active.scene.mean+active.after.mean+active.outside.mean,92)
  assert.equal(active.chart.mean,21)
  assert.equal(active.transfer.mean,4)
  assert.equal(active.requestedBytes.mean,127)
  assert.equal(plans,2)
  assert.equal(pendingMs,44)
})
test('an omitted draw, bypassed dispatch or changed viewport cannot masquerade as the control',()=>{
  for(const damage of [
    l=>l.trace.errors.push('loss'),l=>l.frames[1].cut.changed++,l=>l.frames[0].cut.calls++,
    l=>l.frames[0].cut.bypasses++,l=>l.frames[1].cut.chartMs=31,
    l=>l.frames[1].render[0]=1000,l=>l.frames[0].cut.entered=11,l=>l.frames[1].cut.suspended++,
    l=>l.frames[1].cut.traffic.alloc[2]=NaN,
  ]){
    const l=input()
    damage(l)
    spawnCost(l)
    assert.ok(l.errors.length)
  }
})
test('paused draws survive every treatment and an empty cut fails',()=>{
  for(const a of ['blank','lean','city']){
    const l=input(a)
    const r=spawnCost(l)
    assert.deepEqual(l.errors,[])
    assert.equal(r.ready.changed,0)
    assert.equal(r.active.changed,1)
  }
  const l=input('city')
  for(const f of l.frames){
    f.cut.work=f.cut.changed=0
    f.cut.groups['main/city']=[1,3,0,0]
  }
  spawnCost(l)
  assert.ok(l.errors.length)
})
