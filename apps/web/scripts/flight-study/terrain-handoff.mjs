// node scripts/flight-study/terrain-handoff.mjs NEW.json [forest dune city] [--copy]
// A single detail worker and a single outstanding packet, as in view/crew.
// The render thread never lends the live mesh or any tile to the worker.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Worker,isMainThread,parentPort} from 'node:worker_threads'
import {once} from 'node:events'
import {initSync,ground_tile,landscape,site_plan} from '../../src/pkg/gravity.js'
import {unpack} from '../../src/sandbox/simulation/survey.ts'
import {gridTile,woodland,quads,cell} from '../../src/sandbox/land/tile.ts'
import {locate,refine} from '../../src/sandbox/land/detail.ts'
import {contactWindow} from '../../src/sandbox/land/contact.ts'
import {goTo} from '../../src/sandbox/simulation/body.ts'
import {contactHeights} from './terrain-heights.mjs'

const clock=()=>performance.now()
const span=cell*quads,N=257
const fields=['climate','grass','mineral','earth','state','burnt']
const arrays=['position','normal','uv','heights',...fields]
const verified={pasture:'grass',arid:'mineral',earth:'earth',burnt:'burnt'}
const course=[[0,0],[8,0],[16,8],[16,16],[40,16],[64,32],[64,56],[108,56],[152,84],[152,128]]
const buffers=o=>o?arrays.map(k=>o[k].buffer):[]
const volume=a=>a.reduce((s,v)=>s+v.byteLength,0)
const median=xs=>xs.slice().sort((a,b)=>a-b)[xs.length>>1]
const summary=xs=>({n:xs.length,median:median(xs),p95:xs.slice().sort((a,b)=>a-b)[Math.ceil(.95*xs.length)-1],max:Math.max(...xs)})
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
function equal(a,b,k){
  const x=raw(a),y=raw(b)
  assert.ok(x.equals(y),'Contact mismatch in '+k)
  return x.byteLength
}
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})

// Match Rust's 4 m snap. Copy the small immutable portion of the six
// authored columns and just the resident tiles supplying the seam.
function snapshot(chart,tiles,x,z){
  const {data,base}=chart,full=data.axis.length
  const {axis,south}=data
  const sx=Math.floor(x/span),sz=Math.floor(z/span)
  const west=locate(axis,x-131),north=locate(south,z-131)
  const n=Math.max(locate(axis,x+131)-west,locate(south,z+131)-north)+2
  const i=Math.min(west,full-n),j=Math.min(north,full-n)
  assert.ok(i>=0&&j>=0&&n<=96&&axis[i]<=x-130&&south[j]<=z-130)
  const core={},heights=[]
  for(const k of fields){
    const a=core[k]=new Float32Array(n*n*4)
    for(let row=0;row<n;row++){
      const at=((j+row)*full+i)*4
      a.set(base[k].subarray(at,at+4*n),4*row*n)
    }
  }
  for(let b=sz-1;b<=sz+1;b++)for(let a=sx-1;a<=sx+1;a++){
    if(a*span>x+130||(a+1)*span<=x-130||b*span>z+130||(b+1)*span<=z-130)continue
    const h=tiles.get(a+','+b)
    assert.ok(h&&h.byteLength===h.buffer.byteLength,'Expected immutable detached-safe tile array')
    heights.push({a,b,h})
  }
  return {i,j,full,core,heights,data:{axis:axis.slice(i,i+n),south:south.slice(j,j+n)}}
}
function valid(token,chart,current){
  return token.chart===chart&&token.window.heights.every(({a,b,h})=>current.get(a+','+b)===h)
}
function sampled({heights}){
  let recent
  return (x,z)=>{
    const a=Math.floor(x/span),b=Math.floor(z/span)
    if(!recent||recent.a!==a||recent.b!==b)recent=heights.find(t=>t.a===a&&t.b===b)
    if(!recent)throw Error('No captured rim tile')
    const h=recent.h,u=x/cell,v=z/cell,i=Math.floor(u),j=Math.floor(v)
    const k=i-a*quads+(j-b*quads)*(quads+1),s=u-i,t=v-j
    return s+t<=1?h[k]*(1-s-t)+h[k+1]*s+h[k+quads+1]*t:
      h[k+quads+2]*(s+t-1)+h[k+1]*(1-t)+h[k+quads+1]*(1-s)
  }
}
if(!isMainThread){
  const ledger=contactWindow()
  let indices
  parentPort.on('message',({world,x,z,window,spare})=>{
    const start=clock()
    goTo(world)
    const packed=landscape(JSON.stringify(world),true,x,z),packet=unpack(packed),sent=clock()
    let mesh
    if(window){
      if(spare)spare.indices=indices
      const high=refine(window.data,window.core,packet,sampled(window),spare,ledger)
      indices=high.indices
      // A cropped grid uses the same local cell weights but the original
      // whole-chart UV origin and denominator.
      const {xs,zs}=ledger
      for(let i=0;i<N;i++){
        xs.uv[i]=(window.i+xs.indices[i]+xs.weights[i]+.5)/window.full
        zs.uv[i]=(window.j+zs.indices[i]+zs.weights[i]+.5)/window.full
      }
      for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++){
        high.uv[k++]=xs.uv[i];high.uv[k++]=zs.uv[j]
      }
      mesh=Object.fromEntries(arrays.map(k=>[k,high[k]]))
    }
    const ready=clock()
    parentPort.postMessage({packet,mesh,wasm:sent-start,build:ready-sent},[packed.buffer,...buffers(mesh)])
  })
}else{
  const [out,...sites]=process.argv.slice(2).filter(k=>k!=='--copy')
  const arms=process.argv.includes('--copy')?['stock','worker','copy']:['stock','worker']
  if(!out)throw Error('Expected a fresh output path')
  const {NullEngine}=await import('@babylonjs/core/Engines/nullEngine.js')
  const {Scene}=await import('@babylonjs/core/scene.js')
  const {Mesh}=await import('@babylonjs/core/Meshes/mesh.js')
  const {worldFor}=await import('../../src/sandbox/simulation/worlds.ts')
  const {launchParameters}=await import('../../src/sandbox/simulation/launch.ts')
  const {groundOf}=await import('../../src/sandbox/land/groundwork.ts')
  const {grid}=await import('../../src/sandbox/land/field.ts')
  const {bindSurface,foundations,foundation}=await import('../../src/sandbox/berths/foundations.ts')
  const {portTheme}=await import('../../src/sandbox/berths/reserve.ts')
  const {decodeSite}=await import('../../src/sandbox/simulation/sites.ts')

  async function study(site){
    const {setup}=launchParameters(site==='city'?'flight=spaceport':'flight='+site+'&day=7')
    const world=worldFor(setup),key=JSON.stringify(world)
    goTo(world)
    const region=unpack(landscape(key,false,0,0))
    let cuts
    if(world.port){
      const city=region.site=decodeSite(site_plan(key))
      cuts=city.districts.some(d=>d.openGround)?foundations(portTheme(world.theme)):[]
      for(const [x,z,,,c,s,,a,b] of city.capital?.basins??[]){
        const u=a+8,v=b+8
        cuts.push(foundation([[-u,-v],[u,-v],[u,v],[-u,v]].map(([i,j])=>[x+c*i+s*j,z-s*i+c*j])))
      }
    }
    const data=groundOf(world,region),base=grid(data),chart={data,base}
    const centre=site==='forest'?[-208,-2760]:site==='city'?[1852,6324]:site==='dune'?[-1088,96]:[0,0]
    const path=course.map(([x,z])=>[x+centre[0],z+centre[1]])
    const tiles=new Map(),woods=woodland(data)
    const tile=(level,x,z)=>{
      const t=gridTile(ground_tile(key,level,x,z),{level,x,z},woods)
      tiles.set(x+','+z,t.heights)
      return t
    }
    const {height,addresses}=contactHeights(tile,quads,cell,path)
    // Include any neighbouring tiles touched only by the snap allowance.
    contactHeights(tile,quads,cell,path.flatMap(([x,z])=>[[x-2,z-2],[x+2,z+2]]))
    const engine=new NullEngine(),scene=new Scene(engine)
    const mesh=new Mesh('Contact surface',scene),records=[],worker=new Worker(new URL(import.meta.url))
    const ledger=contactWindow()
    let active,spare,baseline,submitted=0,calls=0,checked=0,skippedCuts=0
    const original=engine.updateDynamicVertexBuffer
    engine.updateDynamicVertexBuffer=function(buffer,data,offset,length){
      submitted+=length??data.byteLength;calls++
      return original.call(this,buffer,data,offset,length)
    }
    async function turn(x,z,arm,verify){
      const offload=arm!=='stock'
      const start=clock()
      const window=offload?snapshot(chart,tiles,x,z):undefined
      const token=window&&{chart,window}
      const reply=once(worker,'message')
      const transfer=offload?buffers(spare):[],recycledBytes=volume(transfer)
      worker.postMessage({world,x,z,window,spare:offload?spare:undefined},transfer)
      const posted=clock()
      const [{packet,mesh:prepared,wasm,build}]=await reply
      const arrived=clock()
      const old=active
      if(prepared&&old&&valid(token,chart,tiles)){
        // Retain live unchanged buffers. Never transfer a column still
        // backing Babylon's context recovery, even after a swapped patch.
        for(let i=0;i<N;i++){
          ledger.xs.indices[i]=locate(data.axis,packet.east[i])
          ledger.zs.indices[i]=locate(data.south,packet.south[i])
        }
        ledger.check(data.axis.length,base,old,packet.biomes,packet.soils)
        if(arm==='copy'){
          const keep=new Set(Object.entries(verified).filter(([kind])=>ledger.keep[kind]).map(([,k])=>k))
          for(const k of arrays)if(!keep.has(k))old[k].set(prepared[k])
          active={...old,east:packet.east,south:packet.south}
          spare=prepared
        }else{
          const recycle={}
          for(const k of arrays)recycle[k]=old[k]
          for(const [kind,k] of Object.entries(verified))if(ledger.keep[kind]){
            recycle[k]=prepared[k]
            prepared[k]=old[k]
          }
          active={...prepared,indices:old.indices,nested:true,east:packet.east,south:packet.south}
          spare=recycle
        }
        ledger.done(active)
      }else{
        active=refine(data,base,packet,height,old,ledger)
        if(prepared)spare=prepared
      }
      const refined=clock()
      submitted=calls=0
      bindSurface(mesh,active,cuts,true,ledger.keep)
      const done=clock()
      const cut=mesh.getIndices()!==active.indices
      if(cut)skippedCuts++
      if(verify){
        baseline=refine(data,base,packet,height,baseline,turn.reference??=contactWindow())
        assert.ok(active.nested&&baseline.nested)
        for(const k of [...arrays,'indices'])checked+=equal(active[k],baseline[k],k)
        if(!cut)for(const k of arrays)if(k!=='heights'){
          const label=k==='grass'?'pasture':k==='mineral'?'arid':k
          assert.equal(mesh.getVertexBuffer(label).getData()===active[k],true,'Unexpected buffer owner '+label)
        }
        if(window){
          assert.equal(valid(token,{},tiles),false)
          const stale=new Map(tiles),t=window.heights[0]
          stale.delete(t.a+','+t.b)
          assert.equal(valid(token,chart,stale),false)
        }
      }
      const requestBytes=window?volume([...Object.values(window.core),window.data.axis,window.data.south,...window.heights.map(t=>t.h)]):0
      return {arm,x,z,dispatch:posted-start,wasm,build,reply:arrived-posted,
        install:refined-arrived,bind:done-refined,main:posted-start+done-arrived,total:done-start,
        requestBytes,recycledBytes,replyBytes:packet.vertices.buffer.byteLength+volume(buffers(prepared)),submitted,calls,cut}
    }
    try{
      // First allocation, worker startup, exact-byte proof and cache warmup
      // are separate from the alternating runs.
      for(const arm of arms.slice(1))for(const [x,z] of path)await turn(x,z,arm,true)
      for(let pass=0;pass<4;pass++)for(const arm of pass%2?arms.slice().reverse():arms){
        for(const [x,z] of path)records.push({...await turn(x,z,arm,false),pass})
      }
      const metrics={}
      for(const arm of arms){
        const a=records.filter(r=>r.arm===arm)
        metrics[arm]=Object.fromEntries(['dispatch','wasm','build','reply','install','bind','main','total','requestBytes','recycledBytes','replyBytes','submitted']
          .map(k=>[k,summary(a.map(r=>r[k]))]))
      }
      console.log(site,JSON.stringify(metrics))
      return {site,centre,addresses,checked,skippedCuts,metrics,records}
    }finally{await worker.terminate();scene.dispose();engine.dispose()}
  }
  const results=[]
  for(const site of sites.length?sites:['forest','dune','city'])results.push(await study(site))
  writeFileSync(out,JSON.stringify({results,scope:'Release WASM, serialized worker_threads and Babylon NullEngine. Nine fine-grid fields, CPU heights, and indices compared byte-for-byte on ten packets per worker arm per site. Dispatch includes compact copies and postMessage. Main covers dispatch plus publication and CPU binding. Request bytes are copies of the chart subset and height arrays. Recycled bytes and reply bytes use transfer of ownership. One outstanding request, complete resident level-zero support. No frame timing, contention, GPU wait or texture uploads. A changed chart or supporting tile invalidates worker output. Submitted bytes count dynamic vertex update calls only. Cut meshes can need new buffers.'},null,2),{flag:'wx'})
}
