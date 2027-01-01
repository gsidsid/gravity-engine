// Run after tools/wasm.sh. These are ordinary reset, checkpoint and pilot
// requests through the browser's worker, including the real city survey.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { initSync } from '../src/pkg/gravity.js'
import { horizonPose } from '../src/sandbox/flightdeck/regulation.ts'
import { RADIUS, spin } from '../src/sandbox/simulation/body.ts'
import { add, cross, mag, scale, surfaceVelocity } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'
import { directionOn, vectorOn } from '../src/sandbox/simulation/stations.ts'

test('a Range 04 wing strike leaves the other wing and pressure hull flying', async t => {
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  const prior = globalThis.self
  let reply
  const worker = globalThis.self = {postMessage: r => { reply = r }}
  t.after(() => { if (prior) globalThis.self = prior; else delete globalThis.self })
  await import('../src/sandbox/simulation/flight.worker.ts')
  async function send(data) {
    reply = undefined
    await worker.onmessage({data})
    assert.equal(reply?.kind,'tick',reply?.message)
    return reply.tick
  }
  const setup = {...preset('spaceport'), vehicle:'kestrel'}
  const initial = saveFrame(await send({kind:'reset',setup}))
  // The north tower has a clear west approach and a surveyed hard edge.
  const site = JSON.parse(reply.roads.site)
  const [x,z,w,d,h] = site.central[138]
  assert.deepEqual([x,z,w,d,h],[1237,-989,52,51,266])
  const pilot = () => send({kind:'pilot', dt:1/60, throttle:0, axes:[0,0,0], assist:true, samples:false})
  async function approach(side) {
    const save = structuredClone(initial)
    assert.equal(save.craft.time_s,0)
    const p = scale(directionOn(setup.place,x-w-55,z+side), RADIUS+site.base+h-66)
    save.craft.position_m = p
    save.craft.velocity_m_s = add(cross([0,0,spin],p),vectorOn(setup.place,[160,0,0]))
    save.pose = horizonPose(save.craft)
    save.air.state = save.craft
    save.air.ground_m = site.base
    save.systems.switches.brake = save.systems.switches.hold = false
    assert(validSave(save))
    let tick = await send({kind:'restore',save})
    for (let i=0; i<40 && !tick.hardware.marks?.length && !tick.hardware.failed; ++i) tick = await pilot()
    return tick
  }
  const clear = await approach(-d-15)
  assert(!clear.air.crashed && !clear.hardware.failed && !clear.hardware.shed)
  const clipped = await approach(-d-8.75)
  assert(!clipped.air.crashed && !clipped.hardware.failed)
  assert(mag(surfaceVelocity(clipped.craft.state))>145)
  const detached = h => h.parts.flatMap((p,i) => p.away ? [i] : [])
  assert.deepEqual(detached(clipped.hardware),[10,14])
  assert.equal(clipped.hardware.marks.at(-1).part,10)
  assert.equal(clipped.hardware.parts[9].damage,0)
  const restored = await send({kind:'restore',save:structuredClone(saveFrame(clipped))})
  assert.deepEqual(detached(restored.hardware),[10,14])
  const next = await pilot()
  assert(!next.hardware.failed && next.craft.state.time_s > clipped.craft.state.time_s)
  const direct = await approach(0)
  assert(direct.hardware.failed)
  assert(direct.hardware.marks.some(m => m.part < 9))
})
