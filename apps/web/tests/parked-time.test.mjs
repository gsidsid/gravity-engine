import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { destinations, placeShip } from '../src/sandbox/simulation/destinations.ts'
import { globe } from '../src/sandbox/simulation/body.ts'
import { flightSun } from '../src/sandbox/simulation/sun.ts'
import { saveFrame } from '../src/sandbox/simulation/schema.ts'
import { transport } from '../src/sandbox/simulation/weather.ts'
import { localTime } from '../src/sandbox/view/localTime.ts'

const near = (v, target, error=1e-8) => assert.ok(Math.abs(v-target) <= error, v + ' vs ' + target)
const distance = (a,b) => Math.hypot(...a.map((x,i)=>x-b[i]))

test('preparation, paused flight and a cancelled jump do not age the parked world', () => {
  const clock=localTime()
  for(let i=0;i<50000;i++) assert.equal(clock.read(41,.125,true,false),41)
  assert.equal(clock.read(41,.125,true,true),41.125)
  assert.equal(clock.read(41,10,true,false),41.125)
  assert.equal(clock.read(41,.125,true,true),41.25)
  assert.equal(clock.read(41.4,.125,false,true),41.65)
  assert.equal(clock.read(41.4,5,false,true),41.65)
  // A jump to another stand may leave the flight clock numerically unchanged.
  clock.reset()
  assert.equal(clock.read(41.4,.125,true,false),41.4)
  assert.equal(clock.read(41.4,.125,true,true),41.525)
  assert.equal(clock.read(20,.125,true,true),20)
  assert.equal(clock.stoppedAt,20)
})

test('the second impact has a new spray age, independent of time spent at a port',()=>{
  for(const hz of [10,30,60,120]){
    const clock=localTime()
    clock.read(0,0,true,false)
    for(let i=0;i<32*hz;i++) clock.read(0,1/hz,true,true)
    near(clock.read(.4,1/hz,false,true),32.4)
    near(clock.read(24,1/hz,true,true),56)
    const hit=clock.stoppedAt
    near(hit,56)
    for(let i=1;i<=4*hz;i++){
      near(clock.read(24,1/hz,true,true)-hit,i/hz)
      assert.equal(clock.stoppedAt,hit)
    }
    near(clock.read(24.4,.1,false,true),60.4)
  }
})

test('Copper P1 lift-off keeps the parked wind and the physical sun on a restored flight', async t=>{
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const old=globalThis.self, replies=[]
  const worker=globalThis.self={postMessage(r){if(r.kind!=='landing')replies.push(structuredClone(r))}}
  t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
  await import('../src/sandbox/simulation/flight.worker.ts')
  async function step(data){
    await worker.onmessage({data:structuredClone(data)})
    assert.equal(replies.length,1)
    const r=replies.pop()
    assert.equal(r.kind,'tick',r.message)
    return r.tick
  }
  const setup=placeShip({place:destinations.find(d=>d.mission==='dustport').place,
    stand:'P1',start:'landed',height:0,heading:90,minutes:540})
  const parked=await step({kind:'reset',setup})
  assert.ok(parked.air.landed && parked.air.on_pad)
  const save=saveFrame(parked)
  const sun=t=>flightSun(t.setup,t.craft.state.position_m,t.craft.state.time_s)
  const longitude=({craft:{state:s}})=>Math.atan2(s.position_m[1],s.position_m[0])-s.time_s*globe.spin_rad_s
  const wind=(t,time)=>transport('globe',time,t.air.environment.wind_m_s)
  const clock=localTime()
  for(const wait of [0,3,120]){
    const p=await step({kind:'restore',save})
    clock.reset()
    let at=clock.read(p.craft.state.time_s,.1,true,false)
    assert.equal(at,0)
    for(let i=0;i<wait*30;i++)at=clock.read(p.craft.state.time_s,1/30,true,true)
    near(at,wait)
    const u=await step({kind:'depart'})
    assert.ok(!u.air.landed && u.air.vertical_m_s>0)
    const dt=u.craft.state.time_s-p.craft.state.time_s
    assert.ok(dt>0 && dt<1)
    const to=clock.read(u.craft.state.time_s,1/30,false,true)
    near(to-at,dt)
    const motion=distance(wind(p,at),wind(u,to))
    const arc=globe.radius_m*Math.abs(longitude(u)-longitude(p))
    const angle=distance(sun(p),sun(u))
    t.diagnostic(JSON.stringify({wait,at,to,dt,motion,arc,angle,cloud:[p.air.environment.cloud,u.air.environment.cloud]}))
    assert.ok(motion<25)
    assert.ok(arc<1)
    assert.ok(angle<.001)
  }
})
