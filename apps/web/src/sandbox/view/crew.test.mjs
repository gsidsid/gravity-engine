import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setTimeout as pause } from 'node:timers/promises'
import test from 'node:test'
import { ground_seat, initSync, landscape, landscape_share } from '../../pkg/gravity.js'
import { grid } from '../land/field.ts'
import { groundOf, mix } from '../land/groundwork.ts'
import { keepRoads } from '../simulation/roadPlan.ts'
import { emptySeat, seating, unpack, unseat } from '../simulation/survey.ts'
import { crew, foresee, summon, launchTiles } from './crew.ts'
import { seatGrid } from './seating.ts'

initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', import.meta.url)) })
const same = (a, b) =>
  assert.deepEqual(
    Buffer.from(a.buffer, a.byteOffset, a.byteLength),
    Buffer.from(b.buffer, b.byteOffset, b.byteLength),
  )

function answer(worker, q) {
  const data = q.kind === 'terrain' ? {kind:q.kind, part:q.part, data:{
    east:new Float64Array(), vertices:new Float32Array(), biomes:new Float32Array(), soils:new Uint8Array(),
  }} : q.kind === 'seat' ? {kind:q.kind, from:q.from, strip:q.strip, ...emptySeat((q.end-q.from)*(q.strip?.[1]??seating.rows))}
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
  // The detailed orbital map gets the next available slot while
  // outstanding ground requests still cover the previous view.
  for(let i=0;i<3;i++) next()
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
      return { kind: q.kind, from: q.from, strip: q.strip, ...unseat(ground_seat(key, ...seatGrid(q))) }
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
    const moved = unseat(ground_seat(key, 2, seating.half, 0, seating.rows, ...at))
    same(of('seat')[1].heights, moved.heights)
    same(of('seat')[1].cover, moved.cover)
    same(of('seat')[0].cover, seat.cover)
    const recomputed = Hand.all.flatMap(h=>h.asked)
      .filter(q=>q.kind==='seat'&&q.at===at)
      .reduce((n,q)=>n+(q.end-q.from)*(q.strip?.[1]??seating.rows),0)
    assert.ok(recomputed>0 && recomputed < .17*seating.rows**2)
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


test('early contact requests four siblings per level at the actual launch point', () => {
  for (const [x,z] of [[0,0],[-1800,160],[-640,-2440],[10050,1412],[-32767,-37]]) {
    const jobs=launchTiles([x,z])
    assert.equal(jobs.length,28)
    for (let k=0; k<jobs.length; k+=4) {
      const level=6-k/4
      const group=jobs.slice(k,k+4)
      const step=512*2**level
      assert.ok(group.every(t=>t.level===level))
      if(level<6)assert.equal(new Set(group.map(t=>[t.x>>1,t.z>>1].join())).size,1)
      const half=1<<(6-level)
      assert.ok(group.every(t=>t.x>=-half&&t.x<half&&t.z>=-half&&t.z<half),'out-of-chart opening tile')
      assert.equal(new Set(group.map(t=>[t.x,t.z].join())).size,4)
      assert.ok(group.some(t=>t.x===Math.floor(x/step)&&t.z===Math.floor(z/step)))
    }
  }
})

test('a same-chart handoff shares an outstanding tile across the old and new windows', (t) => {
  const old = globalThis.Worker, pending = [], jobs = [], seen = []
  t.after(() => { globalThis.Worker = old })
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') pending.push([this,q]) }
    terminate() {}
  }
  const world = { theme:'alpine', port:false, seed:7 }
  const team = crew(world, reply => { if (reply.kind === 'tile') seen.push(reply) }, assert.fail)
  t.after(() => team.dispose())
  while (pending.length) answer(...pending.shift())
  const tile = { level:1, x:7, z:-3 }
  team.ask({world,kind:'tile',tile,to:0})
  team.move([6592,-3136])
  team.ask({world,kind:'tile',tile,to:1})
  while (pending.length) {
    const [worker,q] = pending.shift()
    if (q.kind === 'tile') {
      jobs.push(q)
      worker.onmessage({data:{kind:'tile', tile:q.tile, to:q.to, data:{}}})
    } else answer(worker,q)
  }
  assert.equal(jobs.length, 1)
  assert.deepEqual(seen.map(r => r.to), [0,1])
  assert.equal(seen[0].data, seen[1].data)
})

test('overlapping surveys share one rubble transfer but write independent cover coordinates', t => {
  const old = globalThis.Worker, pending = [], jobs = [], seen = []
  t.after(() => { globalThis.Worker = old })
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') pending.push([this,q]) }
    terminate() {}
  }
  const world = { theme:'alpine', port:false, seed:7, place:[3300000,5000000] }
  const team = crew(world, reply => {
    if (reply.kind !== 'rubble') return
    const rows = reply.data.stones
    assert.deepEqual([...rows.subarray(18,20)], [0,0])
    rows.set([reply.to + 1, reply.to + 2],18)
    seen.push(reply)
  }, assert.fail)
  t.after(() => team.dispose())
  while (pending.length) answer(...pending.shift())
  const tile = { level:5, x:-4, z:-14 }
  team.ask({world,kind:'rubble',tile,to:0})
  team.move([6592,-3136])
  team.ask({world,kind:'rubble',tile:{...tile},to:1})
  team.ask({world,kind:'tile',tile,to:1})
  team.ask({world:{...world, place:[3300000,5600000]},kind:'rubble',tile,to:2})
  while (pending.length) {
    const [worker,q] = pending.shift()
    if (q.kind !== 'rubble' && q.kind !== 'tile') { answer(worker,q); continue }
    jobs.push(q.kind)
    const buffer = new ArrayBuffer(128)
    const data = { stones:new Float32Array(buffer,0,24), vertices:new Uint8Array(buffer,96,16),
      indices:new Uint32Array(buffer,112,3), ranges:Uint32Array.of(0,3) }
    worker.onmessage({data:structuredClone({kind:q.kind,tile:q.tile,to:q.to,data},{transfer:[buffer]})})
    assert.equal(buffer.byteLength,0)
  }
  assert.deepEqual(jobs.sort(), ['rubble','rubble','tile'])
  const [a,b,c] = seen.sort((x,y) => x.to-y.to).map(r => r.data)
  assert.deepEqual([...a.stones.subarray(18,20)], [1,2])
  assert.deepEqual([...b.stones.subarray(18,20)], [2,3])
  assert.equal(a.vertices,b.vertices)
  assert.equal(a.indices,b.indices)
  assert.equal(a.ranges,b.ranges)
  assert.notEqual(b.vertices,c.vertices)
})

test('a survey move leaves a worker serving tile arrivals and never aliases another chart', (t) => {
  const old = globalThis.Worker, work = [], jobs = [], results = []
  t.after(() => { globalThis.Worker = old })
  globalThis.Worker = class {
    postMessage(q) { if (q.kind !== 'retire') work.push([this,q]) }
    terminate() {}
  }
  const world = { theme:'meadow', port:false, seed:7, place:[3300000,5000000] }
  const other = { ...world, place:[3300000,5600000] }
  const team = crew(world, reply => { if (reply.kind === 'tile') results.push(reply) }, assert.fail)
  t.after(() => team.dispose())
  while (work.length) answer(...work.shift())
  team.move([0,0], other)
  const tile = { level:1, x:3, z:0 }
  team.ask({world,kind:'tile',tile,to:0})
  team.ask({world:other,kind:'tile',tile,to:1})
  answer(...work.shift())
  // One worker resumes the tile stream before the remaining survey bands.
  assert.equal(work.at(-1)[1].kind, 'tile')
  while (work.length) {
    const [worker,q] = work.shift()
    if (q.kind === 'tile') {
      jobs.push(q)
      worker.onmessage({data:{kind:'tile', tile:q.tile, to:q.to, data:{}}})
    } else answer(worker,q)
  }
  assert.equal(jobs.length, 2)
  assert.notEqual(results[0].data, results[1].data)
})

test('travelling across dry and wooded charts equips and retires duff without repeating a paint job', (t) => {
  const old=globalThis.Worker,jobs=[],paints=[],displayed=[]
  t.after(()=>{globalThis.Worker=old})
  globalThis.Worker=class {
    postMessage(q){ if(q.kind!=='retire')jobs.push([this,q]) }
    terminate(){}
  }
  const world={theme:'badlands',seed:2026,place:[0,0],port:false,globe:true}
  const team=crew(world,reply=>{if(reply.kind==='terrain')displayed.push(reply.made.paint)},assert.fail)
  t.after(()=>team.dispose())
  function drain(){
    while(jobs.length){
      const [worker,q]=jobs.shift()
      if(q.kind==='paint'){
        paints.push(q.world.theme)
        worker.onmessage({data:{kind:'paint',paint:{source:q.world.theme}}})
      }else answer(worker,q)
    }
  }
  drain()
  for(const theme of ['ice','meadow','alpine','dune','meadow']){
    team.move([0,0],{...world,theme,place:[0,displayed.length*100000]})
    drain()
  }
  assert.deepEqual(paints,['badlands','meadow'])
  assert.deepEqual(displayed.map(p=>p.source),['badlands','badlands','meadow','meadow','badlands','meadow'])
})
