import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import { goTo, globe } from '../src/sandbox/simulation/body.ts'
import { directionOn } from '../src/sandbox/simulation/stations.ts'
import { packRoads } from '../src/sandbox/simulation/roadEncoding.ts'
import { packageKey } from '../src/sandbox/simulation/roadPlan.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

const port = mission => worldFor({ mission, ...siteFor(mission) })
const frost = port('snowport'), copper = port('dustport')
const plans = {}, responses = new Map()
const digest = bytes => createHash('sha256').update(bytes).digest('base64')
for (const [i, site] of [frost, copper].entries()) {
  const city = gzipSync(Uint8Array.of(i+1, 2, 3, 4))
  const roads = Float64Array.of(i, 0, 50, 0, 5, 6, 8, 0, 0)
  const entry = plans[packageKey(site)] = {
    url: site.theme + '/roads', digest: digest(roads),
    city: { url: site.theme + '/city', digest: digest(city) },
  }
  responses.set(entry.city.url, city)
  responses.set(entry.url, gzipSync(packRoads(roads)))
}

// Inject the same manifest shape as releaseRoads. Requests still have to
// pass the ordinary digest checks and both production decompressors.
const hooks = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/simulation/releasePlans.ts'))
      return { shortCircuit: true, format: 'module', source: 'export default ' + JSON.stringify(plans) }
    return next(url, context)
  },
})
const { arrivalRoads } = await import('../src/sandbox/simulation/arrivalRoads.ts')
hooks.deregister()
goTo(frost)

const seat = site => ({ mission: 'station', globe: true, place: site.place })
function descent(site, speed = -1000) {
  const up = directionOn(site.place, 0, 0)
  const position_m = up.map(v => v*(globe.radius_m+132000))
  const velocity_m_s = up.map(v => v*speed)
  return {
    setup: { mission: 'station', globe: true },
    craft: { state: { time_s: 0, position_m, velocity_m_s } },
  }
}

test('a descending orbit predicts the port without advancing the ship or setting its chart', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => new Response(responses.get(url)))
  const work = arrivalRoads(Promise.resolve())
  const tick = descent(frost)
  const original = structuredClone(tick)
  await work.watch(tick)
  assert.deepEqual(tick, original)
  tick.craft.state.time_s++
  await work.watch(tick)
  assert.equal(fetch.mock.callCount(), 2)
  assert.equal(work.take({ ...seat(frost), mission: 'dune', seed: 9 }), undefined)
  const packet = await work.take(seat(frost))
  assert.equal(packet.key, JSON.stringify(frost))
  assert.deepEqual([...packet.city], [1, 2, 3, 4])
  assert.deepEqual([...packet.roads], [0, 0, 50, 0, 5, 6, 8, 0, 0])
  assert.equal(work.take(seat(frost),seat(frost)), undefined)
})

test('an orbital navigation chart only warms its port on an actual descent toward air', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => new Response(responses.get(url)))
  const work = arrivalRoads(Promise.resolve())
  const up = descent(frost, 1400), down = descent(frost)
  up.setup = down.setup = { ...seat(frost), start: 'orbit' }
  await work.watch(up)
  assert.equal(fetch.mock.callCount(), 0)
  down.craft.state.time_s++
  await work.watch(down)
  assert.equal(fetch.mock.callCount(), 2)
  assert.deepEqual([...(await work.take(down.setup)).city], [1, 2, 3, 4])
  assert.equal(fetch.mock.callCount(), 2, 'reuse the exact port packet when air is reached')
})

test('a speculative road can use the time before arrival without extending a required wait', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let send, aborted = 0
  t.mock.method(globalThis, 'fetch', (url,{signal}) => {
    if (url.endsWith('/city')) return Promise.resolve(new Response(responses.get(url)))
    return new Promise((resolve,reject) => {
      signal.addEventListener('abort', () => { aborted++; reject(signal.reason) }, {once:true})
      send = () => resolve(new Response(responses.get(url)))
    })
  })
  const work = arrivalRoads(Promise.resolve())
  const first = work.watch(descent(frost))
  await new Promise(resolve => setImmediate(resolve))
  t.mock.timers.tick(500)
  assert.equal(aborted, 0, 'a live approach should not give up after 180 ms')
  send()
  await first
  assert.equal((await work.take(seat(frost))).roads[2], 50)
  work.reset()
  work.watch(descent(copper))
  const arrival = work.take(seat(copper))
  await new Promise(resolve => setImmediate(resolve))
  t.mock.timers.tick(181)
  assert.equal(aborted, 1)
  const packet = await arrival
  assert.equal(packet.roads, undefined)
  assert.deepEqual([...packet.city], [2, 2, 3, 4])
})

test('standalone forecasts without a reset take one release pair per approaching or seated port', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => new Response(responses.get(url)))
  const work = arrivalRoads(Promise.resolve())
  const tick = descent(frost)
  const cold = await work.trial(tick)
  assert.equal(cold.key,JSON.stringify(frost))
  assert.equal(work.trial({...tick,setup:seat(frost)}),undefined)
  assert.equal(fetch.mock.callCount(),2)
  const next = await work.trial({...tick,setup:seat(copper)})
  assert.deepEqual([...next.city],[2,2,3,4])
  assert.equal(fetch.mock.callCount(),4)
  work.reset()
  assert.equal((await work.trial(descent(frost))).key,cold.key)
  assert.equal(fetch.mock.callCount(),6)
})

test('a time jump can wait for its exact port, a replacement cancels the transfer and ignores its late reply', async t => {
  let aborted = 0
  t.mock.method(globalThis, 'fetch', async (url,{signal}) => {
    if (url.startsWith('ice/')) await new Promise((_,reject) =>
      signal.addEventListener('abort', () => { aborted++; reject(signal.reason) }, {once:true}))
    return new Response(responses.get(url))
  })
  const work = arrivalRoads(Promise.resolve())
  const first = work.watch(descent(frost))
  const pending = work.take(seat(frost))
  assert(pending instanceof Promise)
  work.reset()
  await assert.rejects(pending, {name:'AbortError'})
  const cancelled = work.watch(descent(frost))
  work.reset()
  const actual = await work.take(seat(copper))
  await Promise.all([first, cancelled])
  assert.equal(aborted,4)
  assert.deepEqual([...actual.city], [2,2,3,4])
})

test('an unexpected arrival takes its own packet instead of the predicted port', async t => {
  t.mock.method(globalThis, 'fetch', async url => new Response(responses.get(url)))
  const work = arrivalRoads(Promise.resolve())
  await work.watch(descent(frost))
  const actual = await work.take(seat(copper))
  assert.equal(actual.key, JSON.stringify(copper))
  assert.deepEqual([...actual.city],[2,2,3,4])
})

test('an ascending pass, an existing port, and an unpublished destination issue no speculative requests', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', assert.fail)
  const work = arrivalRoads(Promise.resolve())
  await work.watch(descent(frost, 1400))
  work.reset()
  await work.watch({ ...descent(frost), setup: seat(frost) })
  work.reset()
  await work.watch(descent(port('spaceport')))
  assert.equal(fetch.mock.callCount(), 0)
})

test('an unavailable city or an invalid archive leaves procedural reconstruction in charge', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/roads')) throw Error('offline')
    return new Response(gzipSync(Uint8Array.of(90, 80)))
  })
  const work = arrivalRoads(Promise.resolve())
  await work.watch(descent(frost))
  const packet = await work.take(seat(frost))
  assert.equal(packet.city, undefined)
  assert.equal(packet.roads, undefined)
})

test('replacement interrupts a required package in the real worker and keeps the next reset atomic', async t => {
  const { readFileSync } = await import('node:fs')
  const { initSync } = await import('../src/pkg/gravity.js')
  const { preset, saveFrame } = await import('../src/sandbox/simulation/schema.ts')
  initSync({ module: readFileSync(new URL('../src/pkg/gravity_bg.wasm', import.meta.url)) })
  const prior = globalThis.self
  const replies = []
  const worker = globalThis.self = { postMessage: value => replies.push(value) }
  t.after(() => { globalThis.self = prior })
  await import('../src/sandbox/simulation/flight.worker.ts')
  const post = data => worker.onmessage({ data })
  const pilot = dt => post({ kind:'pilot', dt, throttle:0, axes:[0,0,0], assist:true, samples:false })
  const start = { kind:'reset', setup:preset('station') }
  const traffic = t.mock.method(globalThis,'fetch', (_, {signal}) =>
    new Promise((_,reject) => signal.addEventListener('abort', () => reject(signal.reason), { once:true })))
  await post(start)
  const original = saveFrame(replies.at(-1).tick)
  const save = structuredClone(original)
  Object.assign(save.craft, descent(frost).craft.state)
  await post({ kind:'restore', save })
  assert.equal(traffic.mock.callCount(), 2)
  // The pending download is nowhere on the ordinary control path.
  await pilot(.25)
  assert.equal(replies.at(-1).tick.craft.state.time_s, .25)
  await pilot(2)
  assert.equal(replies.at(-1).tick.setup.place, undefined)
  const crossing = pilot(.25)
  await new Promise(resolve => setImmediate(resolve))
  await post({kind:'cancel-load'})
  await crossing
  assert.equal(replies.at(-1).kind,'error')
  assert.match(replies.at(-1).message,/abort/i)
  await post(start)
  assert.deepEqual(saveFrame(replies.at(-1).tick), original)
})

test('the client suppresses the abandoned reply and sends only the last replacement', async t => {
  const hooks = registerHooks({
    resolve(name, context, next) {
      if (context.parentURL?.endsWith('/simulation/client.ts') && name.startsWith('./')) name += '.ts'
      return next(name, context)
    },
  })
  const { simulator } = await import('../src/sandbox/simulation/client.ts')
  hooks.deregister()
  let worker
  const old = globalThis.Worker
  const sent = [], seen = []
  globalThis.Worker = class {
    constructor() { worker=this }
    postMessage(q) { sent.push(q) }
    terminate() {}
  }
  const client = simulator(reply => seen.push(reply))
  t.after(() => { client.dispose(); globalThis.Worker=old })
  const last = {kind:'restore',save:{id:2}}
  client.send({kind:'pilot',dt:1})
  client.send({kind:'reset',setup:{id:1}})
  client.send(last)
  assert.deepEqual(sent.map(q => q.kind), ['pilot','cancel-load'])
  worker.onmessage({data:{kind:'error',message:'aborted'}})
  assert.deepEqual(seen, [])
  assert.equal(sent.at(-1),last)
  const tick = {kind:'tick',tick:{id:2}}
  worker.onmessage({data:tick})
  assert.deepEqual(seen,[tick])
  assert.equal(client.busy(),false)
})
