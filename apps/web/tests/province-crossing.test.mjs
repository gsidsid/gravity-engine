import assert from 'node:assert/strict'
import test from 'node:test'
import { crew } from '../src/sandbox/view/crew.ts'
import { keepRoads, roadSite } from '../src/sandbox/simulation/roadPlan.ts'
import { seating } from '../src/sandbox/simulation/survey.ts'
import { siteFor, worldFor } from '../src/sandbox/simulation/worlds.ts'

const chart = place => worldFor({ mission:'entry', globe:true, place })
const wilderness = chart([0,0])
const ice = chart(siteFor('snowport').place), dust = chart(siteFor('dustport').place)
const fallback = { base: 232 }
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
  const other = chart(siteFor('spaceport').place)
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
