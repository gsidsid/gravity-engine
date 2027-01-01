import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { initSync, rubble_plan, site_plan } from '../src/pkg/gravity.js'
import { decodeSite } from '../src/sandbox/simulation/sites.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { RADIUS } from '../src/sandbox/simulation/body.ts'
import { spin } from '../src/sandbox/simulation/frames.ts'

test('the WASM binding uses the same world and serializes just clearance fields', () => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  assert.throws(() => rubble_plan('{'))
  // The worker tests cover populated parcels. Keep this binding check small.
  const key = JSON.stringify(worldFor({ mission: 'alpine' }))
  const { version, base, central, districts, roads } = decodeSite(site_plan(key))
  assert.deepEqual(decodeSite(rubble_plan(key)), { version, base, central, districts, roads })
})

test('only the first low approach to each port requests clearance, never the full site', async t => {
  const requests = []
  const packet = JSON.stringify({ version:2, base:0, central:[], districts:[], roads:[] })
  globalThis.rubbleSurvey = key => {
    requests.push(key)
    return JSON.parse(key).seed === 99 ? '{}' : packet
  }
  t.after(() => { delete globalThis.rubbleSurvey })
  const stub = 'export const rubble_plan=globalThis.rubbleSurvey, solid_rocks=()=>[], solid_rock_epoch=()=>0, bump=()=>{}, bump_nearby=()=>{}'
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/simulation/solid.ts') && name === '../../pkg/gravity.js')
        return { shortCircuit:true, url:'data:text/javascript,'+encodeURIComponent(stub) }
      return next(name,context)
    },
  })
  t.after(() => hooks.deregister())
  const { collide } = await import('../src/sandbox/simulation/solid.ts')
  const first = { theme:'alpine', seed:7, port:true }
  const second = { ...first, seed:8 }
  const visit = (world,over_m) => collide({
    world, over_m, reach_m:5,
    from:{ position_m:[RADIUS+over_m,0,0],time_s:0 },
    to:{ position_m:[RADIUS+over_m,0,0],time_s:.01 },
  })
  visit(first,76)
  visit({ ...first,port:false },70)
  assert.deepEqual(requests,[])
  visit(first,75)
  visit({ ...first },65)
  visit(second,72)
  assert.deepEqual(requests,[JSON.stringify(first), JSON.stringify(second)])
  assert.throws(() => visit({ ...second,seed:99 },72), /Unsupported settlement chart/)
  visit(second,72)
  assert.equal(requests.length,3)
})

test('a cold rock survey yields per square, never replaces a live sweep and follows registry eviction', async t => {
  const calls = [], known = new Set(), retire = new Set()
  let epoch = 1, fail = false
  const stub = `
    export const {solid_rock_epoch,solid_rocks}=globalThis.rockSurvey
    export const rubble_plan=()=>{throw Error('unexpected port survey')}, bump=()=>{}, bump_nearby=()=>{}
  `
  globalThis.rockSurvey = {
    solid_rock_epoch: () => epoch,
    solid_rocks(key,x,z,size) {
      calls.push([x,z])
      if (fail) throw Error('no ground')
      if (retire.delete(calls.length)) { epoch++; known.clear() }
      // Keep each id unique even on the negative side of the chart.
      const id = (x+128)*1024+z+128
      known.add(id)
      return Float64Array.of(id,0,x+size/2,z+size/2,4)
    },
  }
  t.after(() => { delete globalThis.rockSurvey })
  const hooks = registerHooks({
    resolve(name,context,next) {
      if (context.parentURL?.endsWith('/simulation/solid.ts?cold') && name === '../../pkg/gravity.js')
        return { shortCircuit:true, url:'data:text/javascript,'+encodeURIComponent(stub) }
      return next(name,context)
    },
  })
  t.after(() => hooks.deregister())
  const {launchRocks,approachRocks,survey} = await import('../src/sandbox/simulation/solid.ts?cold')
  const world = { theme:'alpine', seed:8, port:false }
  // Hover over the initial square as the planet turns.
  const here = time_s => ({position_m:[(RADIUS+8)*Math.cos(time_s*spin),(RADIUS+8)*Math.sin(time_s*spin),0],time_s})
  const from = here(0)
  const sweep = world => survey({world,from,to:here(.01),reach_m:10,over_m:8}).site.rocks
  const warm = row => launchRocks(row,from,8,10)
  assert.equal(warm({...world,port:true}),undefined)
  assert.equal(warm({...world,theme:'ocean'}),undefined)
  assert.equal(launchRocks(world,from,100,10),undefined)
  const first = warm(world)
  assert.equal(calls.length,0)
  assert.ok(first())
  assert.equal(calls.length,1)
  const cold = sweep(world)
  assert.ok(cold.length>4)
  assert.ok(cold.every(([id])=>known.has(id)))
  const footprint = calls.length
  const other = {...world,seed:9}
  const interrupted = warm(other)
  assert.equal(first(),false)
  assert.ok(interrupted())
  const next = warm(other)
  let again = true
  for (let turn=0; again; turn++) {
    assert.ok(turn<100)
    const n = calls.length
    again = next()
    assert.equal(calls.length,n+1)
  }
  const ready = calls.length
  assert.deepEqual(sweep(other),cold)
  assert.equal(calls.length,ready)
  assert.equal(warm(other),undefined)
  // Restore elsewhere on this chart, with the old squares still warm.
  const remote = { ...from, position_m: [RADIUS+8,-80,0] }
  assert.ok(launchRocks(other,remote,8,10)())
  assert.ok(calls.at(-1)[0]<=-72)
  // Reset between visits, during the sweep and in the first repair.
  // Every returned id must have survived, including the first few.
  epoch++; known.clear()
  retire.add(calls.length+7)
  retire.add(calls.length+footprint+2)
  assert.deepEqual(sweep(other),cold)
  assert.equal(retire.size,0)
  assert.ok(cold.every(([id])=>known.has(id)))
  fail = true
  assert.throws(warm(world), /no ground/)
  assert.throws(()=>sweep(world), /no ground/)
  fail = false
  assert.deepEqual(sweep(world),cold)

  // Skim just above the rock threshold. Measure movement on the ground
  // chart, so an inertially moving hover never opens a forecast.
  const coast = (speed, over=19.1, site=world) => approachRocks(site, {
    position_m:[RADIUS+over,0,0], velocity_m_s:[0,spin*(RADIUS+over)+speed,0], time_s:0,
  },over,10)
  epoch++; known.clear()
  const before = calls.length
  assert.equal(coast(0,19),undefined)
  assert.equal(coast(5),undefined)
  assert.equal(coast(95,18.99),undefined)
  assert.equal(coast(95,19.25),undefined)
  assert.equal(coast(95,19.1,other),undefined)
  assert.equal(coast(95,19.1,{...world,port:true}),undefined)
  const crossing=coast(95)
  assert.equal(calls.length,before)
  retire.add(before+2)
  for(let i=1;i<=4;i++){
    assert.equal(crossing(),i<4)
    assert.equal(calls.length,before+i)
    const [x,z]=calls.at(-1)
    assert.ok(Math.hypot(x+4-16,z+4)<6,'nearest cells two squares ahead')
  }
  assert.equal(crossing(),false)
  assert.equal(calls.length,before+4)
  assert.deepEqual(sweep(world),cold)
  assert.ok(cold.every(([id])=>known.has(id)))
  epoch++
  const pending=coast(95)
  assert.ok(pending())
  warm(other)
  assert.equal(pending(),false)
})
