// Classify unchanged vertex streams at real terrain addresses.
// node scripts/flight-study/tile-streams.mjs artifacts/terrain-01 NEW_FILE.json [--webgl]
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {initSync,ground_tile} from '../../src/pkg/gravity.js'
import {goTo} from '../../src/sandbox/simulation/body.ts'
import {corners,gridTile,woodland,coarsened} from '../../src/sandbox/land/tile.ts'
import {packedFields} from '../../src/sandbox/land/tileFields.ts'
import {tileStreams} from '../../tests/tile-streams.ts'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Scene} from '@babylonjs/core/scene.js'
import {Geometry} from '@babylonjs/core/Meshes/geometry.js'
import {Buffer as GPUBuffer,VertexBuffer} from '@babylonjs/core/Buffers/buffer.js'
import assert from 'node:assert/strict'

const [dir,output,flag]=process.argv.slice(2)
assert(!flag||flag==='--webgl')
const report=JSON.parse(readFileSync(join(dir,'terrain.json'),'utf8'))
assert(report.approved===false&&report.studies.length&&output)
initSync({module:readFileSync(new URL('../../src/pkg/gravity_bg.wasm',import.meta.url))})
const studies=[]
let browser,page
if(flag){
  const {build}=await import('vite')
  const {chromium}=await import('playwright')
  const {fileURLToPath}=await import('node:url')
  const entry=fileURLToPath(new URL('../../tests/tile-streams-page.mjs',import.meta.url))
  const bundle=await build({configFile:false,logLevel:'error',build:{write:false,minify:false,target:'es2022',
    lib:{entry,name:'Trial',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}}}})
  const {code}=[bundle].flat().flatMap(group=>group.output).find(chunk=>chunk.isEntry)
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER,args:process.platform==='darwin'
    ?['--enable-gpu','--use-angle=metal']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
  page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  await page.addScriptTag({content:code})
}
const engine=new NullEngine(),scene=new Scene(engine)
const create=engine.createVertexBuffer.bind(engine)
let issued,actual
engine.createVertexBuffer=(data,...args)=>{
  const buffer=create(data,...args)
  issued.bytes+=data.byteLength
  issued.calls++
  if(actual)actual.set(buffer,new Uint8Array(data.buffer,data.byteOffset,data.byteLength).slice())
  return buffer
}
function baseline(shape,group){
  const bytes=packedFields(Object.values(group),corners)
  const stream=new GPUBuffer(engine,bytes,false,4,false,false,true)
  for(const [i,kind] of Object.keys(group).entries()){
    shape.setVerticesBuffer(new VertexBuffer(engine,stream,kind,{
      size:4,type:group[kind] instanceof Int8Array?VertexBuffer.BYTE:VertexBuffer.UNSIGNED_BYTE,
      normalized:true,useBytes:true,offset:4*corners*i,stride:4,takeBufferOwnership:i===0
    }),corners)
  }
}
function runTrial(packets,candidate,check=false){
  const shapes=packets.map((_,i)=>new Geometry('Field '+i,scene))
  const streams=tileStreams(engine,corners)
  actual=check?new Map():undefined
  issued={calls:0,bytes:0}
  const start=performance.now()
  for(let i=0;i<packets.length;i++){
    const [own,far]=packets[i].groups
    if(candidate){
      streams.bind(shapes[i],own,corners,true)
      streams.bind(shapes[i],far,corners,true,own)
    }else{
      baseline(shapes[i],own)
      baseline(shapes[i],far)
    }
  }
  const ms=performance.now()-start
  const result={...issued,ms}
  if(check){
    const verify=()=>{
      for(let i=0;i<packets.length;i++)for(const group of packets[i].groups)for(const [k,v] of Object.entries(group)){
        const field=shapes[i].getVertexBuffer(k)
        assert.equal(field.type,v instanceof Int8Array?5120:5121)
        assert.equal(field.normalized,true)
        assert.equal(field.byteStride,4)
        const data=actual.get(field.getBuffer())
        assert(data,k)
        const expected=new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
        assert.deepEqual(data.subarray(field.byteOffset,field.byteOffset+v.byteLength),expected,k)
      }
    }
    verify()
    actual.clear()
    issued={calls:0,bytes:0}
    for(const shape of shapes)shape._rebuild()
    streams.restore()
    verify()
    assert.deepEqual(issued,{calls:result.calls,bytes:result.bytes})
  }
  for(const shape of shapes)shape.dispose()
  return result
}
function measure(packets){
  const modes=['reference','shared'],out={}
  for(const k of modes){
    const {calls,bytes}=runTrial(packets,k==='shared',true)
    out[k]={calls,bytes,samples:[]}
  }
  for(let r=0;r<17;r++)for(const k of modes.reverse()){
    const {calls,bytes,ms}=runTrial(packets,k==='shared')
    assert.equal(calls,out[k].calls)
    assert.equal(bytes,out[k].bytes)
    if(r>=4)out[k].samples.push(ms)
  }
  for(const k of modes)out[k].medianMs=[...out[k].samples].sort((a,b)=>a-b)[6]
  assert(out.shared.bytes<=out.reference.bytes)
  return out
}
try{for(const {query,world,patches} of report.studies){
  goTo(world)
  const key=JSON.stringify(world),woods=woodland(world)
  const tile=(level,x,z)=>{
    const id={level,x,z}
    return {...id,...gridTile(ground_tile(key,level,x,z),id,woods)}
  }
  const packets=[],values={},uniform={},zero={},reuse={},run={},skipped=[]
  for(const p of patches){
    const parent=tile(p.level,p.x,p.z)
    for(let q=0;q<4;++q){
      const own=tile(p.level-1,2*p.x+(q&1),2*p.z+(q>>1))
      const far=coarsened(own,own,parent)
      const fields=['normal','climate','pasture','arid','earth','state','shape','burnt']
      const groups=[Object.fromEntries(fields.map(k=>[k,own[k]])),far]
      packets.push({groups})
      let saved=0
      for(const [k,v] of Object.entries({...groups[0],...far})){
        const w=new Uint32Array(v.buffer,v.byteOffset,corners)
        const all=w.every(x=>x===w[0])
        if(all){
          uniform[k]=(uniform[k]||0)+1
          if(!w[0])zero[k]=(zero[k]||0)+1
          values[w[0]]=(values[w[0]]||0)+1
          saved++
        }
        if(k.startsWith('far')){
          const a=own[k[3].toLowerCase()+k.slice(4)]
          if(a&&v.every((x,i)=>x===a[i]))reuse[k]=(reuse[k]||0)+1
        }
      }
      skipped.push(saved)
    }
  }
  for(const {groups} of packets)for(const g of groups){
    const names=Object.keys(g),active=names.filter(k=>!g[k].every(a=>a===0))
    const segments=active.filter((k,i)=>!i||names.indexOf(k)!==names.indexOf(active[i-1])+1).length
    run[segments]=(run[segments]||0)+1
  }
  const fields=12*packets.length
  const total=x=>Object.values(x).reduce((n,v)=>n+v,0)
  const bakes=measure(packets)
  assert.equal(bakes.reference.bytes,fields*corners*4)
  const counts={query,tiles:packets.length,fields,bytes:fields*corners*4,uniform,zero,values,reuse,run,bakes,
    zeroFraction:total(zero)/fields,uniformFraction:total(uniform)/fields}
  console.log(query,JSON.stringify(counts))
  if(page){
    const groups=packets.map(p=>p.groups.map(g=>({keys:Object.keys(g),
      bytes:Buffer.from(packedFields(Object.values(g),corners)).toString('base64')})))
    counts.webgl=await page.evaluate(data=>window.testTileStreams(data),{groups,corners})
    for(const k of ['reference','shared']){
      const w=counts.webgl[k]
      assert.equal(w.cycleBytes,bakes[k].bytes)
      assert.equal(w.cycleCalls,bakes[k].calls)
      console.log(counts.webgl.renderer,k,w.cycleBytes,'bytes per sweep',
        w.batchSubmitMs.median,w.batchSubmitMs.p95,'submit median / p95 ms per 8 tiles',
        w.batchWithDrawAndReadbackMs.median,w.batchWithDrawAndReadbackMs.p95,'with draw and readback')
    }
  }
  studies.push(counts)
}}finally{await browser?.close()}
scene.dispose()
engine.dispose()
writeFileSync(output,JSON.stringify({corners,studies,approved:false,
  limits:'Real paired child and parent field uploads. NullEngine bind time excludes generation, coarsening, verification, shape creation and disposal. Bytes count submissions. Optional WebGL2 measurements time eight tiles per batch, alternating order across eight warmed sweeps. Total includes one point per vertex and synchronous readback. Neither benchmark measures the game frame.'},null,2),{flag:'wx'})
