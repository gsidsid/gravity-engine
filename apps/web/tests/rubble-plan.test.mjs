import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { initSync, rubble_plan, site_plan } from '../src/pkg/gravity.js'
import { decodeSite } from '../src/sandbox/simulation/sites.ts'
import { worldFor } from '../src/sandbox/simulation/worlds.ts'
import { RADIUS } from '../src/sandbox/simulation/body.ts'

test('the WASM binding uses the same world and serializes just clearance fields', () => {
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  assert.throws(() => rubble_plan('{'))
  // The populated three-port comparison uses the release surveys in
  // scripts/flight-study/urban-site.mjs. Avoid planning a city in unit tests.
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
  const stub = 'export const rubble_plan=globalThis.rubbleSurvey, solid_rocks=()=>[], bump=()=>{}, bump_nearby=()=>{}'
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
