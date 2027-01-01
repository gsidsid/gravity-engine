// Run after tools/wasm.sh. Use the same failure, tank partition, release
// and pilot path as flight. Only the initial load on the joint is synthetic.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { hardware, initSync } from '../src/pkg/gravity.js'
import { airframeOf } from '../src/sandbox/simulation/airModel.ts'
import { detached } from '../src/sandbox/simulation/fragments.ts'
import { mag, sub, zero } from '../src/sandbox/simulation/frames.ts'
import { kestrel, separation } from '../src/sandbox/simulation/installation.ts'
import { dryOf, preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'

test('a coast at high warp resolves a detached motor until its own header runs dry', async t => {
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const old = globalThis.self
  let reply
  const worker = globalThis.self = {postMessage: r => { reply = r }}
  t.after(() => { if (old) globalThis.self = old; else delete globalThis.self })
  await import('../src/sandbox/simulation/flight.worker.ts')
  async function send(data) {
    reply = undefined
    await worker.onmessage({data:structuredClone(data)})
    assert.equal(reply?.kind,'tick',reply?.message)
    return reply.tick
  }
  const setup = {...preset('station'), vehicle:'kestrel'}
  const start = await send({kind:'reset',setup})
  const save = saveFrame(start)
  const {craft,pose} = save
  const {parts,centers_m} = airframeOf()
  const dry = dryOf(setup)
  const wear = JSON.parse(hardware(JSON.stringify({
    drive:'kestrel',parts,dry_kg:dry,step_s:0,nose:[1,0,0],roof:[0,1,0],velocity_m_s:zero,
    heat_w:0,dynamic_pressure_pa:0,fuel_kg:craft.fuel_kg,burned_kg:0,coating_kg:0,ablated_kg:0,
    hits:[{part:17,energy_j:150000,speed_m_s:110,normal:[-1,0,0],at_m:centers_m[17],width_m:.3,kind:'structure'}],
  })))
  const held = {main:kestrel.main.map(()=>1),lift:kestrel.lift.map(()=>0)}
  const {retained,outlets} = separation(kestrel,undefined,wear.parts,craft.fuel_kg,held,[0,0])
  const {debris} = detached(setup,JSON.stringify(parts),craft,craft,pose,pose,dry+craft.fuel_kg,
    wear.parts,undefined,{outlets})
  assert.equal(debris.length,1)
  assert.equal(debris[0].outlets[0].fuel_kg,craft.fuel_kg-retained)
  assert.ok(mag(debris[0].outlets[0].force_n)>80000)
  const checkpoint = {...save,hardware:wear,debris,craft:{...craft,fuel_kg:retained}}
  assert.ok(validSave(checkpoint))
  const restore = () => send({kind:'restore',save:checkpoint})
  const coast = dt => send({kind:'pilot',dt,axes:zero,throttle:0,assist:false,samples:false})
  await restore()
  const warped = await coast(120)
  await restore()
  let stepped
  for(let i=0;i<60;i++) stepped = await coast(2)
  for(const tick of [warped,stepped]) {
    assert.ok(validSave(saveFrame(tick)))
    assert.ok(Math.abs(tick.craft.state.time_s-120)<1e-9)
    assert.equal(tick.craft.state.fuel_kg,retained)
    assert.equal(tick.debris[0].outlets?.length??0,0)
    assert.ok(mag(sub(tick.debris[0].at_m,tick.craft.state.position_m))>100)
  }
  const [a,b] = [warped.debris[0],stepped.debris[0]]
  assert.ok(mag(sub(a.at_m,b.at_m))<.01)
  assert.ok(mag(sub(a.velocity_m_s,b.velocity_m_s))<.001)
})
