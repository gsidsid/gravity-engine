import assert from 'node:assert/strict'
import test from 'node:test'
import { crew } from '../src/sandbox/view/crew.ts'
import { paving } from '../src/sandbox/view/paving.ts'
import { decodeSite, supplyPerimeter, urbanClearance } from '../src/sandbox/simulation/sites.ts'
import { keepRoads, roadSite } from '../src/sandbox/simulation/roadPlan.ts'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

const chart = place => worldFor({ mission:'entry', globe:true, place })
const wilderness = chart([0,0])
// A neighbouring survey sees the city's cuts and requests its compact plan.
const neighbour = id => {const [lat,lon]=siteFor(id).place;return chart([lat+500_000,lon])}
const ice = neighbour('snowport'), dust = neighbour('dustport')
assert(ice.town && !ice.port && dust.town && !dust.port)
const fallback = { base: 232 }

function largePlan(spacing) {
  const wards = Array.from({length:1024},(_,i) =>
    [(i%32-16)*spacing, (Math.floor(i/32)-16)*spacing, 100, 63, 160, 45, .8, .6, 0, 0, 0, 0])
  const capital = { wards, basins:[], houses:[], quays:[],
    walks:[[-320,160,-121,433,180,-269,4,0],[420,180,1000,445,181,2190,6,0]] }
  const site = { version:2, base:160, central:[], districts:[], roads:[], capital,
    urban:[[2100,1400,20,20,160,18,.6,.8,0,0,0,44,0,0]] }
  return { world:roadSite(ice), site:JSON.stringify(site), terrain:'cuts', numbers:new Float64Array() }
}

test('packed footprints keep exact curb, walkway and verge distances on both sides of a cell boundary', () => {
  const plan = largePlan(300)
  const expected = urbanClearance(decodeSite(plan.site))
  const ready = paving(plan)
  assert.equal(paving(plan),ready)
  assert.notEqual(paving({...plan}),ready)
  assert.equal(ready.site.capital.wards.length,1024)
  const copy = decodeSite(ready.blocks)
  assert.equal(copy.capital,undefined)
  assert.equal(ready.perimeter.boxes.length,1027*6)
  supplyPerimeter(copy,structuredClone(ready.perimeter))
  const main = urbanClearance(ready.site), worker = urbanClearance(copy)
  assert.equal(worker,urbanClearance(copy))
  for(let i=-15; i<=15; i++)for(let j=-15; j<=15; j++) {
    for(const delta of [-.001,0,.001,73,183]) {
      const x=i*448+delta, z=j*448-delta
      assert.equal(main(x,z),expected(x,z))
      assert.equal(worker(x,z),expected(x,z))
    }
  }
})

test('a sparse chart keeps the old footprint path instead of allocating empty cells across a continent', () => {
  const plan = largePlan(40_000)
  const ready = paving(plan)
  assert.equal(ready.perimeter,undefined)
  const copy = decodeSite(ready.blocks)
  assert.equal(copy.capital.wards.length,1024)
  assert.equal(urbanClearance(copy)(-640_000,-640_000),-17)
})

function arriving(port, base) {
  const site = { version:2, base, central:[], districts:[], roads:[], capital:{
    basins:[], walks:[], quays:[],
    wards:[[0,0,120,95,base,120,1,0,0,1,0,0]],
    houses:[[5,4,15,10,12,0,0,0]],
  } }
  keepRoads({ world:roadSite(port), site:JSON.stringify(site), numbers:Float64Array.of(base), terrain:'cuts-'+base })
}

test('a crew from open country takes exactly one perimeter per port and never reuses the previous town', async t => {
  const previous = globalThis.Worker, replies = [], workers = []
  globalThis.Worker = class {
    plans = []
    constructor() { workers.push(this) }
    postMessage(q) {
      if (q.kind==='roads') {
        assert.equal(q.plan,null)
        const { capital } = JSON.parse(q.blocks)
        assert.deepEqual(capital.houses, [])
        assert(capital.wards.every(w => w[9]===0))
        this.plans.push(q)
        return
      }
      let data
      if (q.kind==='terrain') {
        if (q.world===dust) assert.equal(this.plans.at(-1).terrain,'cuts-222')
        if (q.world===ice) assert.equal(this.plans.at(-1).terrain,'cuts-111')
        data = { kind:q.kind, part:q.part, data:{east:new Float64Array(2),
          vertices:new Float32Array(), biomes:new Float32Array(), soils:new Uint8Array()} }
      } else if (q.kind==='ground') {
        assert(!q.data.nearby)
        data = { kind:q.kind, geometry:{}, nearby:q.world.town?fallback:undefined }
      } else if (q.kind==='paint') data = {kind:q.kind, paint:{}}
      else if (q.kind==='tile') data = {kind:q.kind, tile:q.tile, data:{}}
      else if (q.kind==='seat') data = {kind:q.kind, from:q.from, heights:new Float32Array((q.end-q.from)*seating.rows), cover:new Uint8Array()}
      if (data) queueMicrotask(() => this.onmessage({data}))
    }
    terminate() {}
  }
  const team = crew(wilderness, q => { if (q.kind==='terrain') replies.push(q.data) }, assert.fail)
  t.after(() => { team.dispose(); globalThis.Worker=previous })
  const settle = () => new Promise(done => setImmediate(done))
  await settle()
  arriving(ice,111)
  team.move([0,0],ice); await settle()
  const sameTown = chart([ice.place[0]+50000,ice.place[1]])
  team.move([500,900],sameTown); await settle()
  team.move([0,0],wilderness); await settle()
  const other = neighbour('spaceport')
  assert(other.town && !other.port)
  team.move([0,0],other); await settle()
  arriving(dust,222)
  team.move([0,0],dust); await settle()
  team.move([600,150],dust); await settle()
  assert.deepEqual(replies.map(q=>q.nearby?.base),[undefined,111,111,undefined,232,222,222])
  assert.equal(replies[1].nearby, replies[2].nearby)
  assert.equal(replies[5].nearby, replies[6].nearby)
  assert.deepEqual(replies[5].nearby.capital.houses,[[5,4,15,10,12,0,0,0]])
  assert(replies.every(q=>!q.site && !q.flights))
  for (const worker of workers.slice(0,3)) {
    assert.deepEqual(worker.plans.map(p=>p.terrain),['cuts-111','cuts-222'])
    assert.deepEqual(worker.plans.map(p=>p.world.theme),['ice','badlands'])
  }
})
