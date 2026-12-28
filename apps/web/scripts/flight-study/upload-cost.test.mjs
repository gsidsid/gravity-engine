import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordUploads} from './upload-page.mjs'
import {verifyUploads} from './upload-cost.mjs'

function fixture(){
  const arms=['stock','atlas','links','both','stock'],trace={errors:[]},window={}
  runInNewContext('('+recordUploads.toString()+')(arms)',{window,arms,queueMicrotask,performance})
  const tex=['bodies','branches','slots','roots','habits'].map((name,i)=>({name:'Woods • '+name,getInternalTexture:()=>i+1}))
  const writes=[],values=new Map()
  let cuts=0
  const engine={_gl:{isContextLost:()=>false,getError:()=>0},updateTextureData(t,v){
    assert.equal(this,engine)
    writes.push([t,v[0]])
    values.set(t,v[0])
  }}
  const scene={textures:tex,getEngine:()=>engine},lumen={cut(){cuts++}}
  const hooks=window.__regions
  hooks.observe({scene,lumen},trace)
  return {arms,trace,engine,hooks,scene,writes,values,cuts:()=>cuts}
}

test('suppressed uploads restore the exact final bytes in order before any following warmup',async()=>{
  const {arms,trace,engine,hooks,writes,values,cuts}=fixture()
  const scratch=new Uint8Array(64)
  const write=(t,k)=>{
    scratch[0]=k
    engine.updateTextureData(t,scratch)
    scratch[0]=254
  }
  for(const [sequence,arm] of arms.entries()){
    const log={sequence,steps:2,startup:{},frames:[]}
    if(sequence)for(const v of values.values())assert.equal(v,42)
    hooks.begin(log,{})
    write(1,1)
    hooks.end()
    log.startup.warm={}
    const render=i=>{
      const cut={}
      hooks.begin(log,cut)
      for(const t of [3,4,5])write(t,40+i)
      hooks.end()
      log.frames.push({cut})
    }
    render(0)
    writes.length=0
    for(const i of [1,2]){
      for(const t of [1,2])write(t,40+i)
      render(i)
    }
    const omitted=arm==='both'?[1,2,3,4]:arm==='atlas'?[1,2]:arm==='links'?[3,4]:[]
    const expected=Array.from([41,42]).flatMap(n=>omitted.map(t=>[t,n]))
    assert.equal(writes.length,10-expected.length)
    assert.equal(trace.uploads[sequence].done,false)
    await Promise.resolve()
    assert.equal(writes.length,10)
    assert.deepEqual(writes.slice(10-expected.length),expected)
    const info=trace.uploads[sequence]
    assert.equal(verifyUploads(log,arm,info).slot.calls,2)
    assert.throws(()=>verifyUploads(log,arm,{...info,restoredBytes:0.5}),/restoration/)
    log.frames[1].cut.upload.gap.body[3]++
    assert.throws(()=>verifyUploads(log,arm,info),/Unexpected body/)
  }
  assert.equal(cuts(),arms.length)
  assert.deepEqual(trace.errors,[])
})

test('texture replacement invalidates the intervention',async()=>{
  const {trace,hooks,scene}=fixture()
  const log={sequence:0,steps:1,startup:{warm:{}},frames:[]}
  hooks.begin(log,{})
  hooks.end()
  log.frames.push({})
  hooks.begin(log,{})
  scene.textures[0].getInternalTexture=()=>42
  hooks.end()
  await Promise.resolve()
  assert.equal(trace.uploads[0].done,false)
  assert.match(trace.errors.join(),/Texture changed/)
})
