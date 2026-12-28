// Run from apps/web with Node 24 and the release WASM. Example:
// node scripts/flight-study/pilot-cost.mjs forest 3 > before.json
// After replacing WASM, repeat with 'before.json' as the third argument.
// Active worker only, without rendering, browser dispatch or scheduled background
// searches. Replay the first .125+.2+.2 s seen in the native forest run.
// Capture bump() strings by reference and inspect them *after* each timing.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { initSync } from '../../src/pkg/gravity.js'
import { launchParameters } from '../../src/sandbox/simulation/launch.ts'
import { nextPulse } from '../../src/sandbox/simulation/guidance.ts'
import { approachFor, worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { row } from '../../src/sandbox/simulation/trees.ts'

const [site='forest', count='3', compare] = process.argv.slice(2)
assert(['forest','dune'].includes(site) && Number.isSafeInteger(+count) && +count >= 1 && +count <= 32)
const module = readFileSync(new URL('../../src/pkg/gravity_bg.wasm', import.meta.url))
initSync({ module })
const worker = new URL('../../src/sandbox/simulation/flight.worker.ts', import.meta.url).href
const solid = new URL('./solid.ts', worker).href
const gravity = new URL('../../src/pkg/gravity.js', import.meta.url).href
const hooks = registerHooks({
  resolve(name, context, next) {
    if ((context.parentURL === worker || context.parentURL === solid) && name === '../../pkg/gravity.js')
      return { shortCircuit:true, url:gravity+'?pilot-cost' }
    return next(name, context)
  },
  load(url, context, next) {
    if (url === gravity+'?pilot-cost') {
      const module = JSON.stringify(gravity)
      const wrap = ['bump','solid_rocks','descent','steer','sandbox','hardware','skin','outlook']
        .map(name => 'export const '+name+' = globalThis.measurePilot("'+name+'", wasm.'+name+')')
      return { shortCircuit:true, format:'module', source:[
        'import * as wasm from '+module, 'export * from '+module,
        'export { default } from '+module, ...wrap,
      ].join('\n') }
    }
    if (url === worker) return { shortCircuit:true, format:'module-typescript',
      source:readFileSync(new URL(url),'utf8')+'\nexport { openingTrees }\n' }
    if (url.endsWith('/simulation/releasePlans.ts'))
      return { shortCircuit:true, format:'module', source:'export default {}' }
    return next(url, context)
  },
})
let times, calls
globalThis.measurePilot = (name, fn) => (...args) => {
  if (!times) return fn(...args)
  const counter = times[name] ??= {n:0, ms:0}
  const now = performance.now()
  const result = fn(...args)
  counter.ms += performance.now()-now
  counter.n++
  if (name === 'bump') calls.push([args[0], result])
  return result
}

const replies = []
globalThis.self = { postMessage(reply) { if (reply.kind !== 'landing') replies.push(reply) } }
const { openingTrees } = await import(worker)
hooks.deregister()
async function dispatch(data) {
  await self.onmessage({data})
  assert.equal(replies.length, 1)
  const reply = replies.pop()
  assert.equal(reply.kind, 'tick', reply.message)
  assert.equal(reply.tick.station.state.time_s, reply.tick.craft.state.time_s)
  return reply.tick
}

const { setup } = launchParameters(site==='forest'?'?flight=forest&day=7':'?flight=dune','kestrel')
let tick = await dispatch({kind:'reset', setup})
const world = worldFor(tick.setup)
const { east, south } = approachFor(site)
let planted = 0
if (site==='forest') {
  // Production scatter and terrain seat at the actual launch site. As in a
  // low air start, include surrounding plots for every possible hull contact.
  const list = await openingTrees(world, JSON.stringify(world), 0, east, south)
  planted = list.length/row
  assert.ok(planted > 0)
  await self.onmessage({data:{kind:'trees',world,list}})
  tick = await dispatch({kind:'systems'})
}
const start = tick.craft.state.time_s
const controls = { rate:1, assist:true, steering:false, throttle:1, manual:false }
const steps = [], identities = new Set()
let previous = new Set()
const hash = data => createHash('sha256').update(data).digest('hex')
const total = {ms:0, bumpMs:0, bumpCalls:0, trunks:0, repeatedFromLast:0, segments:0}
for (let i=0; i<+count; i++) {
  const dt = i===0 ? .125 : .2
  const {request} = nextPulse(tick, controls, dt, [0,0,0])
  const before = tick.craft.state.time_s
  calls = []
  times = {}
  const begin = performance.now()
  tick = await dispatch(request)
  const ms = performance.now()-begin
  const wasm = times
  times = undefined
  const time = tick.craft.state.time_s
  assert.ok(Math.abs(time-before-dt) < 1e-8, 'Unexpected termination or incomplete step')
  const step = {dt,time,ms,wasm,bytes:0,trunks:0,segments:0,repeatedFromLast:0,
    rocks:0,hits:0,tickSha256:hash(JSON.stringify(tick)),contactsSha256:hash(JSON.stringify(calls))}
  for (const [input,result] of calls) {
    step.bytes += input.length
    const {world,trunks,rocks} = JSON.parse(input)
    step.rocks += rocks.length
    step.hits += result ? JSON.parse(result).hits.length : 0
    const current = new Set()
    for (const {east_m,south_m,knots} of trunks) {
      const key = JSON.stringify([world,east_m,south_m,knots])
      identities.add(key)
      current.add(key)
      if (previous.has(key)) step.repeatedFromLast++
      step.trunks++
      step.segments += knots.length/4-1
    }
    previous = current
  }
  steps.push(step)
  for (const field of ['ms','trunks','segments','repeatedFromLast']) total[field] += step[field]
  total.bumpMs += wasm.bump?.ms ?? 0
  total.bumpCalls += calls.length
}
if (site==='forest') assert.ok(total.trunks, 'No tree collision work captured')
else assert.equal(total.bumpCalls,0,'Unexpected contact at high-altitude control')
const report = {site,world,planted,wasmSha256:hash(module),steps,total:{...total,
  uniqueTrunks:identities.size,simSeconds:tick.craft.state.time_s-start}}
if (compare) {
  const expected = JSON.parse(readFileSync(compare,'utf8'))
  const evidence = log => [log.site,log.world,log.planted,log.steps.map(({dt,time,tickSha256,contactsSha256})=>
    [dt,time,tickSha256,contactsSha256])]
  assert.deepEqual(evidence(report),evidence(expected))
  report.matchedSteps = steps.length
}
console.log(JSON.stringify(report,null,2))
