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

const [site='forest', count='3', compare, entry] = process.argv.slice(2)
assert(['forest','dune'].includes(site) && Number.isSafeInteger(+count) && +count >= 1 && +count <= 32)
if(entry)assert.equal(site,'forest')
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
    if(url===solid&&process.env.PILOT_SOLID)
      return {shortCircuit:true,format:'module-typescript',source:readFileSync(process.env.PILOT_SOLID,'utf8')}
    if (url === gravity+'?pilot-cost') {
      const module = JSON.stringify(gravity)
      const wrap = ['bump','bump_nearby','solid_rocks','descent','descent_forecast','steer','sandbox','hardware','skin','outlook']
        .map(name => {
          const real = name==='descent_forecast'&&process.env.PILOT_FULL_READINGS==='1'?'descent':name
          return 'export const '+name+' = globalThis.measurePilot("'+real+'", wasm.'+real+')'
        })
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
  let result
  try{result=fn(...args)}catch(error){
    if(name==='bump'){
      const input=JSON.parse(args[0])
      console.error(JSON.stringify({error:String(error),bytes:args[0].length,trunks:input.trunks.length,
        parts:JSON.stringify(input.parts).length,step:input.step_s,time:input.time_s,recent:times}))
    }
    throw error
  }
  counter.ms += performance.now()-now
  counter.n++
  if (name === 'bump') calls.push([args[0], result])
  if (name === 'bump_nearby') calls.push([args[0], result, args[1].slice()])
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
let { east, south } = approachFor(site)
// The native survey gives us a repeatable launch with real velocity, attitude,
// terrain and vegetation. Recompute the altitude rather than trust a fixture.
// Four optional arguments: forest 20 - path/to/entry.json
let restored
if(entry){
  const {saveFrame}=await import('../../src/sandbox/simulation/schema.ts')
  const {checkpoint}=await import('./native-entry.mjs')
  const ref=JSON.parse(readFileSync(entry,'utf8'))
  assert.equal(ref.site,site)
  assert.equal(ref.mode,'native-entry')
  assert.deepEqual(ref.errors,[])
  const {route,treeTop}=ref
  const {save,altitude}=checkpoint(saveFrame(tick),site,route,treeTop)
  assert.equal(altitude,ref.restore.altitude)
  east=route.x
  south=route.z
  tick=await dispatch({kind:'restore',save})
  assert.ok(Math.abs(tick.craft.altitude_m-altitude)<.001)
  restored={east,south,altitude,yaw:route.yaw}
}
let planted = 0
if (site==='forest') {
  // Production scatter and terrain seat at the actual launch site. As in a
  // low air start, include surrounding plots for every possible hull contact.
  // A low pass needs vegetation ahead as well as beneath the initial pilot.
  const reach=entry?Math.ceil(+count*.2*160/2):0
  const list = await openingTrees(world, JSON.stringify(world), reach,
    east+reach*Math.cos(restored?.yaw??0),south+reach*Math.sin(restored?.yaw??0))
  planted = list.length/row
  assert.ok(planted > 0)
  await self.onmessage({data:{kind:'trees',world,list}})
  tick = await dispatch({kind:'systems'})
}
const start = tick.craft.state.time_s
const controls = { rate:1, assist:true, steering:false, throttle:1, manual:false }
let plan
if(process.env.PILOT_PLAN==='1'){
  const spec={scope:'local',dv:[0,0,0],delay:2.7,at:start+2.7,throttle:1,assist:controls.assist}
  times={}
  calls=[]
  const begin=performance.now()
  await self.onmessage({data:{kind:'plan',snapshot:tick,spec,revision:1}})
  const ms=performance.now()-begin
  assert.equal(replies.length,1)
  const reply=replies.pop()
  assert.equal(reply.kind,'forecast',reply.message)
  plan={ms,wasm:times,knots:reply.track?.coast?.length,sha256:createHash('sha256').update(JSON.stringify(reply)).digest('hex')}
  times=undefined
}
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
  // Reconstruct the entire former JSON request *after* timing. This checks
  // the original ID order, duplicate stems, exact knots and response bytes.
  const sentBytes=calls.reduce((n,[text,,data])=>n+text.length+(data?.byteLength??0),0)
  for(const c of calls)if(c[2]){
    const data=c.pop(),trees=[]
    let p=0
    while(p<data.length){
      const id=data[p++],east_m=data[p++],south_m=data[p++],floats=4*data[p++]
      assert(floats>=8&&Number.isInteger(floats)&&p+floats<=data.length)
      const knots=Array.from(data.subarray(p,p+floats))
      p+=floats
      trees.push({id,east_m,south_m,knots})
    }
    c[0]=c[0].replace('"trunks":[]','"trunks":'+JSON.stringify(trees))
  }
  const step = {dt,time,ms,wasm,sentBytes,bytes:0,trunks:0,segments:0,repeatedFromLast:0,
    rocks:0,hits:0,at:tick.air?.environment?.offset_m,clearance:tick.craft.altitude_m-(tick.air?.ground_m??0),
    tickSha256:hash(JSON.stringify(tick)),contactsSha256:hash(JSON.stringify(calls))}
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
  total.bumpMs += (wasm.bump?.ms ?? 0)+(wasm.bump_nearby?.ms??0)
  total.bumpCalls += calls.length
}
if (site==='forest') assert.ok(total.trunks, 'No tree collision work captured')
else assert.equal(total.bumpCalls,0,'Unexpected contact at high-altitude control')
const report = {site,world,planted,restored,plan,wasmSha256:hash(module),steps,total:{...total,
  uniqueTrunks:identities.size,simSeconds:tick.craft.state.time_s-start}}
if (compare&&compare!=='-') {
  const expected = JSON.parse(readFileSync(compare,'utf8'))
  const evidence = log => [log.site,log.world,log.planted,log.restored,log.plan?.sha256,log.steps.map(({dt,time,tickSha256,contactsSha256})=>
    [dt,time,tickSha256,contactsSha256])]
  assert.deepEqual(evidence(report),evidence(expected))
  report.matchedSteps = steps.length
}
console.log(JSON.stringify(report,null,2))
