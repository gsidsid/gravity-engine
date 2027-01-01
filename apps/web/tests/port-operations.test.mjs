// Build with tools/wasm.sh first. Run under Node 24 with
// node --test apps/web/tests/port-operations.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, test } from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import {
  preset,
  saveFrame,
  validSave,
} from '../src/sandbox/simulation/schema.ts'

// Run the actual Web Worker handler and WASM. Only browser I/O is replaced.
// Loading bytes up front lets the same wasm-bindgen module initialize offline.
initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
const replies = []
const worker = { postMessage: (reply) => replies.push(structuredClone(reply)) }
const formerSelf = globalThis.self
globalThis.self = worker
after(() => {
  if (formerSelf === undefined) delete globalThis.self
  else globalThis.self = formerSelf
})
await import('../src/sandbox/simulation/flight.worker.ts')

async function request(message, kind = 'tick') {
  await worker.onmessage({ data: structuredClone(message) })
  assert.equal(replies.length, 1, 'one reply per command')
  const reply = replies.pop()
  assert.equal(reply.kind, kind, reply.message)
  if (kind !== 'tick') return reply
  const { craft, station } = reply.tick
  assert.equal(craft.state.time_s, station.state.time_s)
  assert.ok(validSave(saveFrame(reply.tick)))
  return reply.tick
}

import {worldFor} from '../src/sandbox/simulation/worlds.ts'
import {access,selectedStand,stands,flightStands,laneAt,dockTime,serviceFrame,receiving,rise} from '../src/sandbox/berths/operations.ts'
import {finalApproach} from '../src/sandbox/berths/final.ts'
import {flightAddress,launchParameters,nextSetup} from '../src/sandbox/simulation/launch.ts'

const airfields=['spaceport','snowport','dustport']
test('Port-specific approach selection, URL, reset and checkpoint validation',async()=>{
  for(const mission of airfields) {
    const theme=worldFor({mission}).theme
    for(const {id} of flightStands(theme)) {
      const s={...preset(mission),stand:id}
      const link=flightAddress('http://localhost/sandbox.html?follow=x&camera=cockpit',s)
      assert.deepEqual(launchParameters(link.search).setup,s)
      assert.equal(nextSetup(s,'station').stand,undefined)
    }
  }
  for(const [mission,stand] of [['station','P1'],['snowport','R2'],['spaceport','R2-C'],['dustport','P10'],['dustport','C1-A'],['snowport','F1b']]){
    assert.equal(launchParameters('?flight='+mission+'&stand='+stand).setup.stand,undefined)
    const sample=await request({kind:'reset',setup:preset(mission)})
    assert.equal(validSave({...saveFrame(sample),stand}),false)
  }
})
test('Apertures do not overlap or sweep anyone inside. Handling is reversible and independent of the flight clock',()=>{
  for(const theme of ['ice','badlands']){
    const bays=stands(theme).filter(s=>s.type==='bay')
    const services=receiving(theme)
    for(const b of bays){
      const u=b.capital?.u??60, v=b.capital?.v??60
      for(const [dx,dz] of [[0,0],[u-1,v-1],[1-u,v-1],[u-1,1-v],[1-u,1-v]]) {
        for(let h=b.deck;h<=(b.capital?557:155);h+=.75){
          assert.equal(services.update(b.x+dx,b.z+dz,h),0)
          assert.equal(services.at(b.ordinal-1).open,1)
          assert.equal(services.progress,b.ordinal)
        }
      }
      const s=laneAt(b,b.x,b.z,b.capital?1070:281)
      assert.ok(s.open>0&&s.open<1)
      assert.equal(services.update(b.x,b.z,b.deck,b.capital?29:12),b.capital?.hoist??rise)
      assert.equal(services.at(b.ordinal-1).open,0)
      assert.equal(services.update(b.x,b.z,b.deck,0),0)
      assert.equal(services.at(b.ordinal-1).open,1)
    }
  }
})
for(const mission of airfields) {
  const theme=worldFor({mission}).theme
  const arrivals=flightStands(theme).flatMap(b=>b.type==='terrace'&&b.id!=='R2'?[b.id+'-A',b.id,b.id+'-C']:[b.id])
  test(mission+' • all '+arrivals.length+' serviced positions land under power using the real worker',async()=>{
    for(const stand of arrivals){
      const setup={...preset(mission),stand}
      const goal=selectedStand(setup)
      let t=await request({kind:'reset',setup})
      const h=t.craft.altitude_m
      assert.equal(t.air.ground_m,180+goal.deck,stand)
      if(goal.type==='upper'){
        assert.ok(Math.abs(h-t.air.ground_m-220)<.001)
        const before=t.craft.state
        t=await request({kind:'systems',stand:null})
        assert.equal(t.setup.stand,undefined)
        t=await request({kind:'systems',stand})
        assert.equal(t.setup.stand,stand)
        assert.deepEqual(t.craft.state,before)
      }
      assert.ok(h>185,stand)
      assert.ok(!t.air.environment.obstruction,stand)
      assert.equal(finalApproach({...t,air:{...t.air,failed:true}},.1),undefined)
      let steps=0
      for(;steps<(goal.capital?500:260)&&!t.craft.impact&&!t.air.landed;steps++){
        const dt=[.2,.18,.125,.2,.093,.19][steps%6]
        const action=finalApproach(t,dt)
        assert.ok(action,'approach dropped at '+stand+' h='+t.craft.altitude_m)
        t=await request(action)
        if(steps===17){
          t=await request({kind:'restore',save:saveFrame(t)})
          assert.equal(t.setup.stand,stand)
        }
        if(goal.type==='bay'&&t.craft.altitude_m<(goal.capital?735:324)) {
          assert.equal(access(t).bay.id,stand)
          assert.equal(access(t).open,1)
        }
      }
      assert.ok(t.air.landed&&t.air.on_pad&&!t.air.crashed,stand)
      assert.equal(finalApproach(t,.1),undefined)
      assert.ok(t.craft.state.fuel_kg<setup.fuel-200)
      const [x,z]=t.air.environment.offset_m
      const offset=Math.hypot(goal.x-x,goal.z-z)
      assert.ok(offset<1,stand+' missed by '+offset)
      assert.ok(t.air.environment.speed_m_s<1.5,stand+' touch speed '+t.air.environment.speed_m_s)
      if(goal.type==='bay'){
        const clock=t.craft.state.time_s
        serviceFrame(t,.1,false)
        assert.equal(dockTime(t),0)
        for(let i=0;i<(goal.capital?309:123);i++)serviceFrame(t,.1,true)
        assert.equal(access(t,dockTime(t)).phase,'Secured')
        assert.equal(t.craft.state.time_s,clock)
        assert.equal(dockTime(structuredClone(t)),0)
      }
    }
  })
}

// The ship that the sandbox flies, on the approach that its landing button
// starts. The browser checks do not wait for a touchdown, so this one must.
for(const mission of airfields) {
  test(mission+' • the Kestrel touches down on its own at one stand of each type',async()=>{
    const kinds=new Map(stands(worldFor({mission}).theme).map(b=>[b.type+(b.capital?' capital':''),b.id]))
    assert.ok(kinds.size>0)
    for(const [kind,stand] of kinds){
      const setup={...preset(mission),stand,vehicle:'kestrel'},goal=selectedStand(setup)
      let t=await request({kind:'reset',setup})
      assert.ok(t.systems,'no flight systems')
      // A loss of axial power is independent of the belly motors. A
      // closed RCS feed must stay closed even under automatic control.
      const systems={...t.systems,switches:{...t.systems.switches,rcs:false}}
      const hardware={...t.hardware,thrust_fraction:.2}
      const limited=finalApproach({...t,systems,hardware},.1)
      assert.equal(limited?.instruments?.settings?.rcs,false)
      assert.equal(limited.instruments.settings.down,true)
      assert.equal(finalApproach({...t,hardware:{...t.hardware,
        pod:{...t.hardware.pod,integrity:.2}}},.1),undefined)
      for(let i=0;i<(goal.capital?1500:900)&&!t.craft.impact&&!t.air.landed;i++){
        const action=finalApproach(t,[.125,.1,.05][i%3])
        assert.ok(action,`approach dropped at ${stand} (${kind}), height ${t.craft.altitude_m}`)
        t=await request(action)
      }
      assert.ok(t.air.landed&&t.air.on_pad&&!t.air.crashed,`${stand} (${kind}) not landed`)
      const [x,z]=t.air.environment.offset_m,offset=Math.hypot(goal.x-x,goal.z-z)
      // Wind carries this ship up to 1.7 m aside on the way down.
      assert.ok(offset<2,stand+' missed by '+offset)
      assert.ok(t.air.environment.speed_m_s<1.5,stand+' touch speed '+t.air.environment.speed_m_s)
    }
  })
}
