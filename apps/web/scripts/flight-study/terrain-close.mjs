// node scripts/flight-study/terrain-close.mjs NEW.json src/pkg-previous src/pkg [forest dune city ...]
// Paired releases, serial calls as on the one worker assigned close surveys.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {launchParameters} from '../../src/sandbox/simulation/launch.ts'
import {worldFor} from '../../src/sandbox/simulation/worlds.ts'
import {unpack} from '../../src/sandbox/simulation/survey.ts'

const [out,prior,current,...sites]=process.argv.slice(2)
if(!current)throw Error('Supply output, previous release package, candidate package, and optional site names')
async function release(dir){
  const gl=await import(pathToFileURL(resolve(dir,'gravity.js')).href)
  const bytes=readFileSync(resolve(dir,'gravity_bg.wasm'))
  const {memory}=gl.initSync({module:bytes})
  return {gl,sha256:createHash('sha256').update(bytes).digest('hex'),reserved:()=>memory.buffer.byteLength}
}
const stock=await release(prior),trial=await release(current)
assert.notEqual(stock.sha256,trial.sha256,'Two different WASM releases are required')
function equal(a,b,what){
  const x=Buffer.from(a.buffer,a.byteOffset,a.byteLength),y=Buffer.from(b.buffer,b.byteOffset,b.byteLength)
  if(!x.equals(y))throw Error('Mismatch in '+what+' at byte '+x.findIndex((v,i)=>y[i]!==v))
  return x.length
}
function stats(xs){
  const t=xs.slice().sort((a,b)=>a-b)
  return {n:t.length,median:t[t.length>>1],p95:t[Math.ceil(.95*t.length)-1],max:t.at(-1)}
}
function common(a,b){
  if(!a)return 0
  const seen=new Set(a)
  return b.reduce((n,u)=>n+Number(seen.has(u)),0)
}
const movement=[
  [8,0],[8,8],[0,8],[24,0],[24,16],[0,24],[44,0],[44,28],[0,44],
  [-8,0],[-8,-8],[0,-8],[-24,0],[-24,-16],[0,-24],[-44,0],[-44,-28],[0,-44],
]
function study(site){
  const query=site==='city'?'flight=spaceport':'flight='+site+'&day=7'
  const {setup}=launchParameters(query)
  const world=worldFor(setup),key=JSON.stringify(world)
  assert(world&&world.theme!=='ocean'&&(site==='city'?world.port:setup.mission===site))
  const centre=site==='forest'?[-208,-2760]:site==='city'?[1852,6324]:site==='dune'?[-1088,96]:[0,0]
  const [cx,cz]=centre
  const rows=[],tiles=[]
  let checked=0,tileBytes=0,pair=0,east,south
  function take(kind,x,z,pass){
    const tags=['stock','trial'],packets={},ms={}
    if(pair++%2)tags.reverse()
    for(const k of tags){
      const {gl}=k==='stock'?stock:trial
      const start=performance.now()
      const packet=gl.landscape(key,true,x,z)
      ms[k]=performance.now()-start
      packets[k]=packet
    }
    checked+=equal(packets.stock,packets.trial,site+' '+kind+' '+x+','+z)
    const data=unpack(packets.stock)
    assert.equal(data.east.length,257)
    const overlap=common(east,data.east)*common(south,data.south)
    if(kind==='jump'||kind==='newChart')assert.equal(overlap,0)
    if(kind==='repeat')assert.equal(overlap,257**2)
    east=data.east.slice();south=data.south.slice()
    // Simulate handing the output away. It cannot act as the cache.
    packets.trial.fill(0)
    rows.push({kind,pass,x,z,overlap,...ms})
  }
  if(world.port){
    const recipe=stock.gl.terrain_plan(key)
    for(const {gl} of [stock,trial])gl.lay_terrain(key,recipe)
  }
  take('newChart',cx,cz,-1)
  take('repeat',cx+1.99,cz-1.99,-1)
  for(let pass=0;pass<4;pass++){
    let x=cx,z=cz
    for(const [i,[dx,dz]] of movement.entries()){
      x+=dx;z+=dz
      // The 4 m and 2 m terrain levels use the same Relief visitor but
      // collect the complete grid. Also include the independent 8 m path.
      if(i===3||i===13)for(const level of [0,-1,-2]){
        const span=512*2**level,a=Math.floor(x/span),b=Math.floor(z/span)
        const times={pass,level,a,b},replies={}
        for(const k of ((pass+Number(i===3))%2?['trial','stock']:['stock','trial'])){
          const {gl}=k==='stock'?stock:trial
          const start=performance.now()
          replies[k]=gl.ground_tile(key,level,a,b)
          times[k]=performance.now()-start
        }
        tileBytes+=equal(replies.stock,replies.trial,'interleaved ground tile at '+[level,a,b])
        tiles.push(times)
      }
      take('move',x,z,pass)
    }
    assert(x===cx&&z===cz)
    take('jump',cx+356,cz+4,pass)
    take('jump',cx,cz,pass)
    take('repeat',cx-.5,cz+1,pass)
  }
  if(world.port){
    for(const {gl} of [stock,trial])gl.lay_terrain(key,stock.gl.terrain_plan(key))
    east=south=undefined
    take('newChart',cx,cz,4)
  }
  const groups={}
  for(const kind of ['move','jump','repeat']){
    const a=rows.filter(r=>r.kind===kind&&r.pass>=0)
    groups[kind]={stock:stats(a.map(r=>r.stock)),trial:stats(a.map(r=>r.trial)),
      matchingVertices:a.reduce((n,r)=>n+r.overlap,0),totalVertices:a.length*257**2}
  }
  for(const level of [0,-1,-2]){
    const a=tiles.filter(r=>r.level===level)
    groups['tile'+level]={stock:stats(a.map(r=>r.stock)),trial:stats(a.map(r=>r.trial))}
  }
  const reserved={stock:stock.reserved(),trial:trial.reserved()}
  console.log(site,JSON.stringify({checked,tileBytes,groups,reserved}))
  return {site,query,centre,key,checked,tileBytes,groups,reserved,rows,tiles}
}
const results=(sites.length?sites:['forest','dune','city']).map(study)
writeFileSync(out,JSON.stringify({stock:stock.sha256,trial:trial.sha256,results,
  scope:'Alternating paired release landscape calls in one JS thread. All bytes compared, timings in ms include WASM binding and returned bytes. Interleaved ground tile times separate. Overlap counts exact axis intersections. Reserved bytes report linear memory after each site, cumulative across sites. No GL, browser contention or frame timing.'},null,2),{flag:'wx'})
