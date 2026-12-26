import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import test from 'node:test'
import { ground_seat, initSync, landscape, landscape_share } from '../../pkg/gravity.js'
import { grid } from '../land/field.ts'
import { groundOf, mix } from '../land/groundwork.ts'
import { keepRoads } from '../simulation/roadPlan.ts'
import { emptySeat, seating, surveyAhead, unpack, unseat } from '../simulation/survey.ts'
import { crew, foresee, summon } from './crew.ts'

initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', import.meta.url)) })
test('a far approach starts at its first survey and never re-requests the same ground', () => {
  const start = [-1722, 120]
  const ahead = surveyAhead([0, 0], ...start, [3, -0.6, 0])
  assert.deepEqual(ahead, [-1664, 128])
  assert.equal(surveyAhead(ahead, ...start, [3, -0.6, 0]), undefined)
  assert.equal(surveyAhead([0, 0], 0, 0, [1, 0, 1]), undefined)
  assert.equal(surveyAhead([0, 0], ...start, [451, 0, 0]), undefined)
  for (const [x, z] of [[-1900, 100], [18970, 19980], [0, -25140]]) {
    const v = [270, 0, -360]
    const place = surveyAhead([0, 0], x, z, v)
    assert.ok(place.every(value => Math.abs(value) <= 20480 && value % 128 === 0))
    assert.equal(surveyAhead(place, x, z, v), undefined)
  }
})
const same = (a, b) =>
  assert.deepEqual(
    Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    Buffer.from(b.buffer, b.byteOffset, b.byteLength),
  )

function answer(worker, q) {
  const data = q.kind === 'terrain' ? {kind:q.kind, part:q.part, data:{
    east:new Float64Array(), vertices:new Float32Array(), biomes:new Float32Array(),
  }} : q.kind === 'seat' ? {kind:q.kind, from:q.from, ...emptySeat((q.end-q.from)*seating.rows)}
    : {kind:q.kind, tile:q.tile, geometry:{}, paint:{}}
  worker.onmessage({data})
}

test('the first window seats the plants there and shares a busy tile queue with stones', (t) => {
  const old = globalThis.Worker, pending = [], history = []
  t.after(() => {globalThis.Worker = old})
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') { pending.push([this,q]); history.push(q) } }
    terminate() {}
  }
  const world = { theme:'alpine', port:false, seed:7 }, at = [-1536, 1280]
  const team = crew(world, () => {}, assert.fail, at)
  const next = () => answer(...pending.shift())
  while (pending.length) next()
  for (const q of history) if(q.kind === 'terrain' || q.kind === 'seat') assert.deepEqual(q.at,at)
  for (const kind of ['tile','rubble']) for (let x=0; x<24; x++)
    team.ask({world,kind,tile:{level:1,x,z:0}})
  const sent = history.length
  for(let i=0; i<15; i++) next()
  const jobs = history.slice(sent)
  assert.equal(jobs.length,15)
  assert.ok(jobs.filter(q=>q.kind==='rubble').length >= 3)
  assert.ok(jobs.filter(q=>q.kind==='tile').length >= 10)
  for(const width of [256,512,1024]) team.ask({world,kind:'atlas',width})
  // The detailed orbital map gets the next available slot while
  // outstanding ground requests still cover the previous view.
  for(let i=0;i<3;i++) next()
  assert.deepEqual(history.filter(q=>q.kind==='atlas').map(q=>q.width),[1024])
  assert.ok(history.filter(q=>q.kind==='tile'&&q.tile.level===1).length<24)
  team.dispose()
})

test('one delayed band of plant heights leaves all other bands free for the next worker', (t) => {
  const old = globalThis.Worker, jobs = [], got = []
  t.after(() => { globalThis.Worker = old })
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') jobs.push([this, q]) }
    terminate() {}
  }
  const world = { theme: 'alpine', port: false, seed: 7 }
  const team = crew(world, r => got.push(r.kind), assert.fail, undefined, true)
  let slow
  while (jobs.length) {
    const [worker, q] = jobs.shift()
    if (q.kind === 'seat') {
      if (!slow) { slow = [worker, q]; continue }
      assert.notEqual(worker, slow[0])
    }
    answer(worker, q)
  }
  assert.deepEqual(got, ['terrain'])
  answer(...slow)
  assert.deepEqual(got, ['terrain', 'seat'])
  team.dispose()
})

/** Answers like the landscape worker, in an order of its own. */
class Hand {
  static all = []
  asked = []
  constructor() {
    Hand.all.push(this)
  }
  postMessage(q) {
    if (q.kind === 'retire') return this.terminate()
    this.asked.push(q)
    if (q.kind === 'roads') return
    setTimeout(() => this.onmessage?.({ data: this.answer(q) }), Math.random() * 4)
  }
  answer(q) {
    const key = JSON.stringify(q.world)
    if (q.kind === 'terrain') {
      const data = unpack(landscape_share(key, q.part, q.parts, ...(q.at ?? [0, 0])), q)
      if (q.world.port && !q.part)
        data.site = { version: 2, base: 180, central: [], districts: [], roads: [] }
      return { kind: q.kind, part: q.part, data }
    }
    if (q.kind === 'seat')
      return { kind: q.kind, from: q.from, ...unseat(ground_seat(key, 2, seating.half, q.from, q.end, ...(q.at ?? [0, 0]))) }
    if (q.kind === 'paint') return { kind: q.kind, paint: mix(q.world.theme, q.world.seed) }
    if (q.kind === 'ground') return { kind: q.kind, geometry: grid(groundOf(q.world, q.data, q.at)) }
    return { kind: q.kind, tile: q.tile, data: {} }
  }
  terminate() {
    this.gone = true
  }
}

for (const world of [
  { theme: 'dune', seed: 77, port: false },
  { theme: 'alpine', seed: 7, port: true },
])
  test(`${world.theme}: shared ground is the same bit for bit`, async () => {
    globalThis.Worker = Hand
    Hand.all = []
    const plan = Float64Array.of(1)
    keepRoads({ world: { ...world, port: true }, numbers: plan })
    const got = []
    const team = crew(
      world,
      (reply) => got.push(reply),
      (message) => assert.fail(message),
    )
    const of = (kind) => got.filter((r) => r.kind === kind)
    while (!of('seat').length || !of('terrain').length) await pause(5)
    const key = JSON.stringify(world)
    const whole = unpack(landscape(key, false, 0, 0)),
      { data } = of('terrain')[0]
    same(data.vertices, whole.vertices)
    same(data.biomes, whole.biomes)
    same(data.east, whole.east)
    const seat = unseat(ground_seat(key, 2, seating.half, 0, seating.rows, 0, 0))
    same(of('seat')[0].heights, seat.heights)
    same(of('seat')[0].cover, seat.cover)

    // The first tiles are made early, yet each arrives once, when asked for.
    assert.equal(of('tile').length, 0)
    const tile = { level: 6, x: -1, z: 0 }
    for (const q of [tile, { level: 6, x: 0, z: 0 }, { level: 0, x: 1, z: 1 }])
      team.ask({ world, kind: 'tile', tile: q })
    while (of('tile').length < 3) await pause(5)
    await pause(20)
    assert.equal(of('tile').length, 3)
    team.ask({ world, kind: 'tile', tile })
    while (of('tile').length < 4) await pause(5)

    // A second survey lies around another place, on the same ground.
    const at = [1024, -512]
    team.move(at)
    assert.throws(() => team.move(at), /under way/)
    while (of('seat').length < 2 || of('terrain').length < 2) await pause(5)
    same(of('seat')[1].heights, unseat(ground_seat(key, 2, seating.half, 0, seating.rows, ...at)).heights)
    const middle = data.east.length >> 1
    // What is drawn of a survey comes with it, and belongs to it.
    const [first, second] = of('terrain')
    same(first.made.geometry.normal, grid(groundOf(world, first.data)).normal)
    same(second.made.geometry.position, grid(groundOf(world, second.data, at)).position)
    assert.equal(first.made.paint, second.made.paint)
    assert.deepEqual([of('terrain')[1].data.east[middle], of('terrain')[1].data.south[middle]], at)

    // Every worker of a port gets the road plan before any other work.
    for (const { asked } of Hand.all) {
      assert.equal(asked[0].plan, world.port ? plan : undefined)
      assert.ok(asked.slice(1).every((q) => q.kind !== 'roads'))
    }
    assert.ok(Hand.all.filter((h) => !h.gone).length <= 3)
    team.dispose()
    assert.ok(Hand.all.every((h) => h.gone))
  })

test('a crew called early keeps what it made until it is asked for', async () => {
  globalThis.Worker = Hand
  Hand.all = []
  const world = { theme: 'ice', seed: 50, port: true },
    plan = Float64Array.of(2)
  foresee(world)
  const early = [...Hand.all]
  // The roads are not planned yet, so every worker is told to look for them.
  assert.ok(early.every((h) => h.asked[0].kind === 'roads' && h.asked[0].plan === undefined))
  // Jobs are handed out ahead, but none behind the long one.
  assert.ok(early.some((h) => h.asked.length > 3))
  assert.equal(early.find((h) => h.asked[1].kind === 'paint').asked.length, 2)
  await pause(300)
  keepRoads({ world, numbers: plan })
  const got = []
  const team = summon(world, (reply) => got.push(reply), assert.fail)
  assert.equal(got.length, 0)
  while (got.filter((r) => r.kind === 'seat' || r.kind === 'terrain').length < 2) await pause(5)
  assert.deepEqual(Hand.all, early)
  assert.ok(early.filter((h) => !h.gone).every((h) => h.asked.some((q) => q.plan === plan)))
  team.dispose()

  // Another world than the one foreseen gets a crew of its own.
  foresee(world)
  const wrong = Hand.all.slice(early.length)
  const other = summon({ theme: 'dune', seed: 77, port: false }, () => {}, assert.fail)
  assert.ok(wrong.every((h) => h.gone))
  other.dispose()
})

test('a retiring worker still gets the road plan for its last missing band', (t) => {
  const old = globalThis.Worker, all = [], jobs = [], got = []
  Object.defineProperty(navigator, 'hardwareConcurrency', {configurable: true, value: 8})
  t.after(() => {globalThis.Worker = old; delete navigator.hardwareConcurrency})
  globalThis.Worker = class {
    roads = []
    constructor() {all.push(this)}
    postMessage(q) {
      if (q.kind === 'roads') this.roads.push(q.plan)
      else if (q.kind === 'retire') this.retiring = true
      else jobs.push([this, q])
    }
    terminate() {this.gone = true}
  }
  const world = {theme: 'ice', port: true, seed: 923}, plan = Float64Array.of(9)
  const team = crew(world, reply => got.push(reply.kind), assert.fail, undefined, true)
  const last = all[4]
  let withheld
  while (jobs.length) {
    const [worker, q] = jobs.shift()
    if (worker === last && q.kind === 'terrain' && !withheld) withheld = q
    else answer(worker, q)
  }
  assert.deepEqual(got, ['seat'])
  assert.equal(all.filter(w => w.retiring).length, 2)
  assert.ok(withheld && !last.gone && !last.retiring)
  keepRoads({world,numbers:plan})
  team.meet()
  assert.deepEqual(last.roads, [undefined, plan])
  answer(last, withheld)
  while (jobs.length) answer(...jobs.shift())
  assert.deepEqual(got, ['seat','terrain'])
  assert.ok(all.slice(3).every(w => w.retiring && !w.gone))
  team.dispose()
  assert.ok(all.slice(0,3).every(w => w.gone))
})
