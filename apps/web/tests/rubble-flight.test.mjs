import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { initSync, solid_rocks } from '../src/pkg/gravity.js'
import { airframeOf } from '../src/sandbox/simulation/airModel.ts'
import { RADIUS, spin } from '../src/sandbox/simulation/body.ts'
import { add, cross, mag, scale, unit } from '../src/sandbox/simulation/frames.ts'
import { preset, saveFrame, validSave } from '../src/sandbox/simulation/schema.ts'

test('the flight worker gives terrain and pilot requests priority over optional rock surveys', async t => {
  initSync({module:readFileSync(new URL('../src/pkg/gravity_bg.wasm',import.meta.url))})
  // Keep real flight, collision and rock generation. Give the terrain
  // queue one unfinished job and advance idle timers explicitly.
  let terrain=true, rocks=0, fail=false, reply
  globalThis.rubbleTiming={
    ground_ahead:()=>terrain,
    solid_rocks(...args){
      rocks++
      if(fail)throw Error('idle survey unavailable')
      return solid_rocks(...args)
    },
  }
  const pkg=JSON.stringify(new URL('../src/pkg/gravity.js',import.meta.url))
  const source=`export {default} from ${pkg}
    export * from ${pkg}
    export const {ground_ahead,solid_rocks}=globalThis.rubbleTiming`
  const hooks=registerHooks({
    resolve(name,context,next){
      if(name==='../../pkg/gravity.js' && /simulation\/(solid|flight\.worker)\.ts$/.test(context.parentURL))
        return {shortCircuit:true,url:'data:text/javascript,'+encodeURIComponent(source)}
      return next(name,context)
    },
  })
  const prior=globalThis.self
  const worker=globalThis.self={postMessage:r=>{reply=r}}
  t.after(()=>{
    hooks.deregister()
    delete globalThis.rubbleTiming
    if(prior)globalThis.self=prior
    else delete globalThis.self
  })
  await import('../src/sandbox/simulation/flight.worker.ts')
  const jobs=[],timer=globalThis.setTimeout
  t.mock.method(globalThis,'setTimeout',(callback,delay,...args)=>{
    if(delay!==undefined)return timer(callback,delay,...args)
    return jobs.push(()=>callback(...args))
  })
  function idle(){
    assert.equal(jobs.length,1)
    jobs.shift()()
  }
  async function send(data){
    reply=undefined
    await worker.onmessage({data})
    assert.equal(reply?.kind,'tick',reply?.message)
    return reply.tick
  }
  // A level eastbound pass just above the tallest rock contact band.
  const setup={...preset('meadow'),vehicle:'kestrel'}
  const save=structuredClone(saveFrame(await send({kind:'reset',setup})))
  const reach=Math.max(...airframeOf(setup.hull).parts.flatMap(p=>p.points_m.map(mag)))
  const up=unit(save.craft.position_m)
  const position=scale(up,RADIUS+save.air.ground_m+reach+9.12)
  save.craft.position_m=position
  save.craft.velocity_m_s=add(cross([0,0,spin],position),scale(unit(cross([0,0,1],up)),95))
  save.air.state=save.craft
  assert.ok(validSave(save))
  const restore=()=>send({kind:'restore',save:structuredClone(save)})
  const fly=()=>send({kind:'pilot',dt:.001,axes:[0,0,0],throttle:0,assist:true,samples:false})
  await restore()
  const first=await fly()
  assert.equal(rocks,0)
  idle()
  assert.equal(rocks,0,'terrain goes first')
  terrain=false
  idle()
  assert.equal(rocks,1)
  await worker.onmessage({data:{kind:'cancel-load'}})
  idle()
  assert.equal(jobs.length,0)
  assert.equal(rocks,1)

  await restore()
  assert.deepEqual(await fly(),first)
  for(let i=1;i<=4;i++){
    idle()
    assert.equal(rocks,1+i)
  }
  assert.equal(jobs.length,0,'the last request cannot keep surveying while paused')
  await restore()
  assert.deepEqual(await fly(),first)
  fail=true
  idle()
  assert.equal(rocks,6)
  assert.equal(jobs.length,0)
  fail=false
  await restore()
  assert.deepEqual(await fly(),first,'failed speculative work cannot change the live step')
})
