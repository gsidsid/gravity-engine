import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { RADIUS, spin } from './body.ts'
import { directionOn, offsetOn } from './stations.ts'

test('rock forecasts stay close through turns without changing any current contact packet', async t => {
  const asked = [], packets = []
  globalThis.squares = (_, x, z, side) => {
    assert.equal(side, 8)
    asked.push([x + 4, z + 4])
    return Float64Array.of(x, z, x + 4, z + 4, 2)
  }
  globalThis.impact = text => {
    const { rocks } = JSON.parse(text)
    packets.push(rocks)
    return JSON.stringify({ hits: [rocks[0]], felled: [] })
  }
  const stub = 'export const solid_rocks=globalThis.squares,bump=globalThis.impact,rubble_plan=null,bump_nearby=null'
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/simulation/solid.ts') && name === '../../pkg/gravity.js')
        return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(stub) }
      return next(name, context)
    },
  })
  t.after(() => { hooks.deregister(); delete globalThis.squares; delete globalThis.impact })
  const { collide } = await import('./solid.ts')
  const world = {theme:'alpine', seed:7, port:false}
  const state = (east, south, height, time_s) => {
    const [x,y,z] = directionOn(undefined,east,south).map(v=>v*(RADIUS+height))
    const c = Math.cos(spin*time_s), s = Math.sin(spin*time_s)
    return {position_m:[x*c-y*s, x*s+y*c, z], time_s}
  }
  function step(x, z, vx, vz, over_m, falling=0, dt=1/60) {
    const from = state(x,z,over_m+falling*dt,0)
    const to = state(x+vx*dt,z+vz*dt,over_m,dt)
    asked.length=0
    const hit = collide({world,from,to,over_m,reach_m:12,pose:{},turned:{},parts:'[]'})
    if (over_m >= 21) return assert.equal(hit, undefined)
    // Independent brute-force reference. One rock at every cell centre,
    // nearest first, including squares no previous heading predicted.
    const [e,s] = offsetOn(undefined,from), [u,v] = offsetOn(undefined,to)
    const radius = 12 + Math.hypot(u-e,v-s) + 2
    const candidates=[]
    for (let i=-32;i<=32;i++) for (let j=-32;j<=32;j++) {
      const distance=Math.hypot(i*8+4-e,j*8+4-s)
      if (distance<radius) candidates.push({distance,key:[i*8,j*8]})
    }
    const keys=candidates.sort((a,b)=>a.distance-b.distance).map(c=>c.key)
    assert.deepEqual(packets.pop(),keys)
    assert.deepEqual(hit.hits,[keys[0]])
  }

  // The first descent still warms cold terrain a second early. Repeated
  // level or gentle descending steps outside contact should cost nothing.
  step(0,0,535,0,45,30)
  assert.equal(asked.length,2)
  assert.ok(asked.every(([x])=>x>40 && x<64))
  step(9,0,535,0,44,30)
  assert.equal(asked.length,0)
  step(18,0,535,0,12)
  step(27,0,0,0,12)
  step(27,0,-535,0,12)
  step(18,0,0,-535,12,0,.08)
  step(18,-43,12,0,12)
  step(-128,96,0,0,12)
  assert.equal(packets.length,0)
})
