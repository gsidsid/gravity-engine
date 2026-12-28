// node scripts/flight-study/urban-gravel-worker.mjs pkg-before-gravel --climates
// node scripts/flight-study/urban-gravel-worker.mjs pkg-before-gravel PATH/queues.json
// Each observed worker gets independent WASM state. A pre-probe trace
// without worker IDs can only model one ideal worker, reported explicitly.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { approachFor, siteFor, worldFor } from '../../src/sandbox/simulation/worlds.ts'
import { unpackRoads } from '../../src/sandbox/simulation/roadEncoding.ts'
import { gravelMaps } from '../../src/sandbox/view/gravelMaps.ts'

const [before,...inputs]=process.argv.slice(2)
assert(before && inputs.length,'Expected old package directory and --climates or queue log')
const packages=[before,'src/pkg'].map(dir=>{
  const bytes=readFileSync(join(dir,'gravity_bg.wasm'))
  return {bytes,module:new WebAssembly.Module(bytes),url:pathToFileURL(resolve(dir,'gravity.js'))}
})
assert(!packages[0].bytes.equals(packages[1].bytes),'Expected distinct WASM builds')
let id=0
async function pair(){
  return Promise.all(packages.map(async p=>{
    const api=await import(p.url.href+'?gravel='+(++id))
    api.initSync({module:p.module})
    return api
  }))
}
function plan(world,old){
  if(!world.port)return
  const read=name=>gunzipSync(readFileSync(join('artifacts/port-packages',world.theme,name+'.bin')))
  const key=JSON.stringify(world)
  old.lay_city(key,read('districts'))
  old.lay_roads(key,unpackRoads(read('roads')))
  return old.terrain_plan(key)
}

function check([old,trial],world,jobs,terrain){
  const key=JSON.stringify(world)
  for(const api of [old,trial]){
    if(terrain)api.lay_terrain(key,terrain)
    // Initialise on a disjoint part of this world. Do not seed a hit.
    api.ground_gravel(key,jobs[0].x>=0?-6160:6160,0)
  }
  const row={checked:0,posts:0,adjacent:0,sameAlpha:0,changedRGB:0,oldMs:0,retainedMs:0,newMs:0}
  let last
  for(const {x,z,hit} of jobs){
    const start=performance.now(), expected=old.ground_gravel(key,x,z)
    const ms=performance.now()-start
    row.oldMs+=ms
    if(hit)continue
    row.retainedMs+=ms
    const began=performance.now(), actual=trial.ground_gravel(key,x,z)
    row.newMs+=performance.now()-began
    row.posts++
    assert.equal(expected.byteLength,192*192*4)
    if(!Buffer.from(expected.buffer).equals(Buffer.from(actual.buffer))){
      const first=expected.findIndex((n,i)=>n!==actual[i])
      throw Error('Pixel mismatch '+JSON.stringify({world,x,z,first,was:expected[first],got:actual[first]}))
    }
    row.checked++
    if(last){
      const a=x-last.x,b=z-last.z
      if(Math.abs(a)<192&&Math.abs(b)<192)row.adjacent++
      for(let j=Math.max(0,-b);j<Math.min(192,192-b);j++){
        for(let i=Math.max(0,-a);i<Math.min(192,192-a);i++){
          const p=(j*192+i)*4, q=((j+b)*192+i+a)*4
          assert.equal(actual[p+3],last.pixels[q+3],'Coverage moved with the window')
          row.sameAlpha++
          if(actual[p]!==last.pixels[q]||actual[p+1]!==last.pixels[q+1]||actual[p+2]!==last.pixels[q+2])
            row.changedRGB++
        }
      }
    }
    last={x,z,pixels:actual}
  }
  return row
}

async function climates(){
  const engines=await pair()
  for(const mission of ['dune','alpine','forest','ice','meadow','marsh','badlands','lava',
    'spaceport','snowport','dustport']){
    const world=mission==='lava'?worldFor({mission:'badlands',...siteFor('badlands',7)}):
      worldFor({mission,...siteFor(mission)})
    assert(world && !world.town)
    const {east,south}=approachFor(mission)
    const x=Math.round(east/48)*16,z=Math.round(south/48)*16
    const path=[[0,0],[16,0],[0,-16],[1,3],[-190,194],[192,0],[192,0]]
    const jobs=path.map(([dx,dz])=>({x:x+dx,z:z+dz}))
    console.log(JSON.stringify({mission,world,...check(engines,world,jobs,plan(world,engines[0]))}))
  }
  for(const engine of engines){
    assert.throws(()=>engine.ground_gravel('{"theme":"ocean","seed":18,"port":false}',0,0))
    assert.throws(()=>engine.ground_gravel('{"theme":"dune","seed":77,"port":false}',6401,0))
  }
}

async function replay(file){
  const {worlds,jobs}=JSON.parse(readFileSync(file,'utf8'))
  const rows=jobs.filter(j=>j.kind==='gravel')
  assert(rows.length&&rows.every(j=>j.world===rows[0].world && j.end>=j.start),
    'Expected a complete trace on one chart')
  const world=worlds[rows[0].world]
  assert(!world.town)
  const observed=rows.every(j=>j.worker!=null)
  const requests=rows.map(j=>({world,kind:'gravel',x:j.address[0],z:j.address[1],to:j.to}))
  const events=rows.flatMap((j,i)=>[{at:j.start,i},{at:j.end,i,done:true}]).sort((a,b)=>a.at-b.at)
  const maps=gravelMaps(()=>{})
  for(const {i,done} of events){
    const q=requests[i]
    if(!done)q.hit=maps.reuse(q)
    else if(!q.hit)maps.complete(q,{...q,pixels:new Uint8Array(192**2*4)})
  }
  maps.dispose()
  const workers=[]
  let terrain
  for(const worker of new Set(rows.map(j=>j.worker))){
    const track=requests.filter((_,i)=>rows[i].worker===worker)
    const engines=await pair()
    terrain??=plan(world,engines[0])
    workers.push({worker,jobs:track.length,...check(engines,world,track,terrain)})
  }
  console.log(JSON.stringify({file,assignment:observed?'observed':'single worker assumption',workers,
    limits:'Serial generator timings. Retention replays the captured post order. Worker reassignment, disk hits and actual FPS require a fresh browser run.'}))
}
for(const input of inputs)if(input==='--climates')await climates()
else await replay(input)
