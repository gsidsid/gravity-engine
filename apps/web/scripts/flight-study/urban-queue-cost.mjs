// node scripts/flight-study/urban-queue-cost.mjs queues.json [artifacts/port-packages] [3]
// Serial generator cost for the actual submitted keys. Never count a
// stopped request as measured lost CPU. It may not even have started.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { classify, countQueues } from './urban-queues.mjs'
import { initSync, ground_stones, ground_gravel, lay_city, lay_roads, site_plan } from '../../src/pkg/gravity.js'
import { unpackRubble, offSite } from '../../src/sandbox/land/rubble.ts'
import { farStones } from '../../src/sandbox/land/farStones.ts'
import { goTo } from '../../src/sandbox/simulation/body.ts'
import { decodeSite } from '../../src/sandbox/simulation/sites.ts'
import { packageKey, roadSite } from '../../src/sandbox/simulation/roadPlan.ts'
import { unpackRoads } from '../../src/sandbox/simulation/roadEncoding.ts'

const [file,root='artifacts/port-packages',rounds='3']=process.argv.slice(2)
assert(file && Number.isSafeInteger(+rounds) && +rounds>0)
const log=JSON.parse(readFileSync(file,'utf8'))
assert(log.jobs.length>0,'No captured worker traffic')
const entries=classify(log)
const source=new URL('../../src/sandbox/',import.meta.url).href
const loader=registerHooks({
  resolve(name,context,next){
    if(context.parentURL?.startsWith(source)){
      if(name.startsWith('@babylonjs/core/') && !name.endsWith('.js'))name+='.js'
      if(/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name))
        name+=existsSync(new URL(name+'.ts',context.parentURL))?'.ts':'/index.ts'
    }
    return next(name,context)
  },
  load(url,context,next){
    if(url.startsWith(source) && url.endsWith('.json'))
      return {format:'module',shortCircuit:true,source:'export default '+readFileSync(new URL(url),'utf8')}
    return next(url,context)
  }
})
let result
globalThis.self={postMessage(part){ result=part }}
if(entries.some(e=>e.j.design))await import(source+'view/streetModels.worker.ts')
loader.deregister()
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})

function terrain(world){
  const city=roadSite(world)
  let clear
  if(city){
    goTo(city)
    const key=packageKey(city)
    const read=name=>gunzipSync(readFileSync(join(root,city.theme,name+'.bin')))
    lay_city(key,read('districts'))
    lay_roads(key,unpackRoads(read('roads')))
    const site=decodeSite(site_plan(key))
    const town={...city,site,districts:site.districts,roads:site.roads}
    clear=offSite(world.port?town:{...world,town})
  }
  goTo(world)
  const key=JSON.stringify(world)
  return j=>j.kind==='gravel'?ground_gravel(key,...j.address):
    farStones(unpackRubble(ground_stones(key,...j.address),clear))
}
function workshop(j){
  result=undefined
  self.onmessage({data:j.design})
  return result
}
function bytes(v,seen=new Set()){
  if(ArrayBuffer.isView(v)){
    if(seen.has(v.buffer))return 0
    seen.add(v.buffer)
    return v.buffer.byteLength
  }
  if(!v || typeof v!=='object')return 0
  return Object.values(v).reduce((n,a)=>n+bytes(a,seen),0)
}
const rows={}, outstanding=[]
const median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1]
for(let index=-1;index<log.worlds.length;index++){
  const jobs=entries.filter(e=>(e.j.world??-1)===index)
  if(!jobs.length)continue
  const generate=index===-1?workshop:terrain(log.worlds[index])
  const cases=new Map()
  for(const {key,j} of jobs)if(!cases.has(key))cases.set(key,{j,ms:[]})
  for(let n=0;n<=+rounds;n++)for(const row of cases.values()){
    const t=performance.now(), out=generate(row.j), elapsed=performance.now()-t
    assert(out)
    if(n===0)row.bytes=bytes(out)
    else row.ms.push(elapsed)
  }
  for(const {j,key,status,before} of jobs){
    const row=cases.get(key), ms=median(row.ms)
    if(j.bytes!=null)assert.equal(row.bytes,j.bytes,'Replay byte mismatch '+key.slice(0,120))
    const group=rows[j.kind+'.'+status]??={count:0,completed:0,fullBuildMs:0,bytes:0}
    group.count++
    group.fullBuildMs+=ms
    group.bytes+=row.bytes
    if(j.end!=null)group.completed++
    if(status==='restart')outstanding.push({key:key.slice(0,120),ready:before.end!=null,
      ageMs:j.start-before.stopped,fullBuildMs:ms,bytes:row.bytes})
  }
}
console.log(JSON.stringify({file,counts:countQueues(log),rows,outstanding,
  limits:'Median warmed Node generator time for each unique key, summed by actual posts. Includes the full build even for cache hits, partial cancellations and requests still outstanding. Excludes thread start, delivery, storage, setup and WebGL. Not elapsed time saved.'}))
