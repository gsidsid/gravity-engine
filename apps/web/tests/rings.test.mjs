// Node 24. A ship flies into the pieces of the ring with the worker of the browser.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {after,test} from 'node:test'
import {initSync,ring_pieces} from '../src/pkg/gravity.js'
import {preset,saveFrame} from '../src/sandbox/simulation/schema.ts'
import {mag,sub,zero} from '../src/sandbox/simulation/frames.ts'

initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
let response
const prior=globalThis.self
const worker=globalThis.self={postMessage:r=>response=structuredClone(r)}
after(()=>{if(prior)globalThis.self=prior;else delete globalThis.self})
await import('../src/sandbox/simulation/flight.worker.ts')
const send=async request=>{
 response=undefined
 await worker.onmessage({data:structuredClone(request)})
 assert.notEqual(response.kind,'error',response.message)
 return response.tick??response
}
const wait=dt=>send({kind:'pilot',dt,axes:zero,throttle:0,assist:true,samples:false})
/** A flight from the usual start, but sinking into the ring. */
async function sinking(speed){
 const save=saveFrame(await send({kind:'reset',setup:preset('rings')}))
 save.craft.velocity_m_s[2]=-speed
 return send({kind:'restore',save})
}

test('a ship that sinks into the ring hits ice, is damaged by it and moves pieces',async()=>{
 let t=await sinking(25),hit
 for(let i=0;i<70&&!t.hardware?.marks?.length;i++){
  const before=t
  t=await wait(.05)
  if(t.loosened&&!before.loosened)hit=[before,t]
 }
 assert.ok(hit,'nothing was hit')
 const [before,after]=hit
 assert.ok(mag(sub(after.craft.state.velocity_m_s,before.craft.state.velocity_m_s))>.2)
 assert.ok(after.loosened.turn>0)
 const {fray}=JSON.parse(after.loosened.text)
 assert.ok(fray.taken.length>0)
 // The page draws it, and a save carries it on.
 const {position_m:[x,y,z],time_s}=after.craft.state
 assert.ok(ring_pieces(x,y,z,150,time_s,after.loosened.text).length>1000)
 const back=await send({kind:'restore',save:saveFrame(t)})
 assert.deepEqual(back.loosened,t.loosened)
 assert.ok((await wait(.05)).loosened)
})
test('a flight over the ring keeps nothing',async()=>{
 await send({kind:'reset',setup:preset('rings')})
 assert.equal((await wait(1)).loosened,undefined)
})
