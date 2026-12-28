import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import {streetPlugin,streetSource,targets} from './street-cost-build.mjs'
import {installStreets,streetAccount,streetSummary} from './street-cost.mjs'

test('all four live survey transforms are unique and parse as TypeScript',()=>{
  const plugin=streetPlugin()
  assert.throws(()=>plugin.buildEnd(),/Missing/)
  for(const name of targets){
    const url=new URL('../../src/sandbox/urban/'+name,import.meta.url)
    const source=readFileSync(url,'utf8'),code=plugin.transform(source,url.pathname)
    assert.match(code,/__streetAccount/)
    assert.deepEqual(ts.createSourceFile(name,code,ts.ScriptTarget.Latest).parseDiagnostics,[])
    assert.throws(()=>streetSource(name,source+source),/ambiguous/)
  }
  plugin.buildEnd()
})

test('only exact, interior, consecutive resident destinations enter a run',()=>{
  const m=streetAccount(true),d=m.detail
  m.begin(performance.now())
  m.phase('wards')
  const model={count:22*16,data:new Float32Array(24*16),built:true}
  d.prior(model)
  const source=new Float32Array(16)
  for(let i=0;i<24;i++){
    model.count=i*16
    source[4]=i===16?-0:0
    d.start('house')
    d.item.checked++
    d.inside=i!==17
    d.row(model,source,0)
  }
  d.start('stand')
  d.row({built:false},source,0)
  d.sectors([{x:0,z:0,nearest:1900,whole:true,high:300,low:-12,bridges:[1,2]}],{x:3000,y:50,z:100})
  d.upload('skyline',performance.now(),68*64,2)
  m.lights(1600,600)
  m.finish()
  const {groups,uploads,sectors}=m.value.counts
  assert.deepEqual(groups['wards.house'],{asked:24,checked:24,put:24,old:22,inside:23,same:21,
    sameDirty:0,stableInside:20,run4:20,run16:16})
  assert.equal(groups['wards.stand'].old,0)
  assert.equal(m.value.retained,480)
  assert.equal(sectors.innerBridges,2)
  assert.equal(uploads.skyline.bytes,4352)
  assert.equal(uploads.skyline.calls,2)
  assert.throws(()=>m.finish(),/Outside/)
})

test('only actual samples have readings and incomplete surveys cannot pass',t=>{
  const log={mode:'timed',steps:1,timing:{elapsed:42},errors:[],origin:{},launch:{},route:{yaw:0,pitch:0},
    sequence:0,frames:[],done:true}
  const w=globalThis.window={__routeLog:log},plan={mode:'timed',deep:false}
  t.after(()=>{delete globalThis.window})
  installStreets([plan],streetAccount)
  w.__beforeFlightFrame=()=>true
  w.__afterFlightFrame=()=>log.frames.push({index:log.frames.length,render:[320,180],eye:[0,0,0],focus:[1,2],
    view:Array(16).fill(0),level:1,range:2,fov:.82,t:1,altitude:300})
  w.__beforeFlightFrame()
  w.__afterFlightFrame()
  assert.equal(log.frames[0].streets,undefined)
  w.__beforeFlightFrame()
  const m=w.__streetAccount
  m.begin(performance.now()-1)
  for(const k of ['wards','links','lamps','models'])m.phase(k)
  m.finish()
  w.__afterFlightFrame()
  const report=streetSummary(log,plan)
  assert.deepEqual(report.errors,[])
  assert.equal(report.population,Object.values(report.phases).reduce((x,y)=>x+y,0))
  delete log.frames[1].streets.phases.models
  assert.match(streetSummary(log,plan).errors.join(),/Incomplete/)
})
