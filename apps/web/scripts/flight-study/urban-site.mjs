// node --expose-gc scripts/flight-study/urban-site.mjs [artifacts/port-packages] [alpine|ice|badlands] [3]
// Exercise the first low approach after a normal launch. The flight worker
// already owns this world when solid.ts first requests the street survey.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { initSync, lay_city, lay_roads, terrain_plan, site_plan, rubble_plan } from '../../src/pkg/gravity.js'
import { siteFor, worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { decodeSite } from '../../src/sandbox/simulation/sites.ts'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { packageKey } from '../../src/sandbox/simulation/roadPlan.ts'
import { unpackRoads } from '../../src/sandbox/simulation/roadEncoding.ts'
import { paving } from '../../src/sandbox/view/paving.ts'
import { addressBook } from '../../src/sandbox/urban/addressBook.ts'
import { address, building } from '../../src/sandbox/urban/chart.ts'
import { offSite } from '../../src/sandbox/land/rubble.ts'

const [root='artifacts/port-packages', only, rounds='3'] = process.argv.slice(2)
const missions = { alpine:'spaceport', ice:'snowport', badlands:'dustport' }
assert(!only || Object.hasOwn(missions, only))
assert(Number.isSafeInteger(+rounds) && +rounds > 0)
initSync({ module:new WebAssembly.Module(readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))) })
const timed = fn => {
  const start = performance.now(), result = fn()
  return [result, +(performance.now()-start).toFixed(2)]
}
const survey = (data, world) => {
  const { districts, roads } = decodeSite(data)
  return { districts, roads,
    free: offSite({ theme:world.theme, seed:world.seed, port:true, districts, roads }) }
}

function study(theme) {
  const mission=missions[theme], world=worldFor({mission,...siteFor(mission)})
  goTo(world)
  const key=packageKey(world)
  const city = gunzipSync(readFileSync(join(root,theme,'districts.bin')))
  const numbers = unpackRoads(gunzipSync(readFileSync(join(root,theme,'roads.bin'))))
  const [,layCityMs] = timed(() => lay_city(key,city))
  lay_roads(key,numbers)
  const [terrain,terrainMs] = timed(() => terrain_plan(key))
  const [raw,siteMs] = timed(() => site_plan(key))
  const [{site,blocks,perimeter},pavingMs] = timed(() => paving({world,numbers,terrain,site:raw}))
  const { wards, houses, frontage } = site.capital
  const count = houses.length+(frontage?.length??0)
  const [book,positionMs] = timed(() => {
    const b = addressBook(count), a = [], lot = []
    for (const w of wards) for (let i=w[8]; i<w[8]+w[9]; ++i)
      b.record(i,building(w,address(site.capital,i,a),lot))
    return b
  })
  const positions = book.rows.byteLength
  const positionGzip = gzipSync(book.rows,{level:1}).byteLength
  const {version,base,central,districts,roads}=site
  const sample = rubble_plan(key)
  assert.deepEqual(decodeSite(sample), {version,base,central,districts,roads})
  assert(site.capital.wards.length && roads.length && districts.length)
  const passes=[]
  let clear=0, blocked=0
  for (let i=0;i<+rounds;i++) {
    globalThis.gc?.()
    const [all,emitMs] = timed(() => site_plan(key))
    const [first,readMs] = timed(() => survey(all,world))
    const [cut,smallEmitMs] = timed(() => rubble_plan(key))
    const [second,smallReadMs] = timed(() => survey(cut,world))
    if (i===0) {
      const probe=(x,z,w) => {
        const answer=first.free(x,z,w)
        assert.equal(answer,second.free(x,z,w))
        if (answer) ++clear
        else ++blocked
      }
      for (const {x,z,halfX,halfZ} of districts)
        for (const u of [-1,0,1]) for (const v of [-1,0,1]) for (const w of [.12,1,4.5])
          for (const e of [-.0001,0,.0001])
            probe(x+u*(halfX+17+w+e),z+v*(halfZ+17+w+e),w)
      for (const {a,b,half} of roads) {
        const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz)
        if (!length) continue
        for (const offset of [0,half,half+17,half+48])
          probe(a[0]+dx/2-dz*offset/length,a[1]+dz/2+dx*offset/length,1)
      }
      assert(clear && blocked)
    }
    passes.push({ emitMs, readMs, smallEmitMs, smallReadMs })
  }
  return { theme, wards:wards.length, count, packets:{unpackedCity:city.byteLength,
    site:Buffer.byteLength(raw), blocks:Buffer.byteLength(blocks), perimeter:perimeter?.boxes.byteLength,
    positions,positionGzip,clearance:Buffer.byteLength(sample)},
    launch:{layCityMs,terrainMs,siteMs,pavingMs,positionMs}, probes:{clear,blocked}, passes }
}
for (const theme of only?[only]:Object.keys(missions)) console.log(JSON.stringify(study(theme)))
