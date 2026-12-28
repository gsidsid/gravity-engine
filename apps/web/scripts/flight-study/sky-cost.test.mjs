import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {skySource} from './sky-cost-build.mjs'
import {clearSky,installSky,skyProof,summarizeSky} from './sky-cost.mjs'

test('skyline proof retains exact equality and distinguishes occupied far ties from clear sky',()=>{
  const source=skyProof()
  assert.match(source,/gl.getParameter\(gl.DEPTH_FUNC\)===gl.LEQUAL/)
  assert.match(source,/a.depth\[i\]!==b.depth\[i\]/)
  assert.match(source,/r.missing\|\|r.added\|\|r.depth/)
  assert.equal(typeof new Function('return ('+source+')')(),'function')
  const z=Float32Array.of(.999,1,1),meta=Uint8Array.of(0,0,0,2,0,0,0,1,0,0,0,0)
  assert.equal(clearSky(z,meta,1,2),1)
  assert.throws(()=>clearSky(z,meta,1,1))
  assert.throws(()=>clearSky([1,1,1],meta,0,2))
  // Same aggregate counts with the depth hit on an unmarked pixel.
  assert.throws(()=>clearSky([1,1,.999],meta,1,2))
})

test('remote guard retains projector and landmark pass and forces both survey boundaries',()=>{
  const read=name=>readFileSync(new URL('../../src/sandbox/urban/'+name+'.ts',import.meta.url),'utf8')
  const capital=skySource('urban/capital.ts',read('capital'))
  assert.match(capital,/sector\.special:sector\.streets/)
  assert.match(capital,/else seen\[i\]=2\s+if\(landmarks\[i\]\)/)
  assert.throws(()=>skySource('urban/capital.ts',read('capital').replace('streets.end()','')),/Missing/)
  const source=skySource('urban/batches.ts',read('batches'))
  // Stationary skyline change. Threshold crossings have their own sweep.
  const update=new Function('globalThis','change','motion=0',source.slice(source.indexOf('const hold=!!globalThis.__skyFrame'),source.indexOf('if(!this.changed)return false')))
  const streets={refresh:false}
  for(const [hold,change,expected] of [[false,false,false],[true,false,true],[true,false,false],[false,false,true],[false,true,true]]){
    update.call(streets,{__skyFrame:{hold}},change)
    assert.equal(streets.changed,expected)
  }
})

test('base cut affects only the target camera during the experiment',t=>{
  const window=globalThis.window={__routeLog:{frames:[],sequence:0}}
  t.after(()=>{delete globalThis.window})
  const calls=[]
  class Mesh{
    metadata={streetInstances:true}
    name='Urban • distant street • launch facilities'
    getClassName(){return 'Mesh'}
    _draw(){calls.push(this.name)}
  }
  const mesh=new Mesh(),camera={},main={},engine={_currentRenderTarget:main}
  const f={camera,lumen:{drawing:true,targets:{main}},canvas:{dataset:{state:'ready'}},
    scene:{activeCamera:camera,getEngine:()=>engine,meshes:[mesh]}}
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>()=>true})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>()=>window.__routeLog.frames.push({})})
  installSky([{key:'bare'},{key:'stock'}])
  window.__afterFlightFrame(f)
  for(const sequence of [0,1]){
    window.__routeLog.sequence=sequence
    window.__beforeFlightFrame()
    for(const target of [main,{}]){
      engine._currentRenderTarget=target
      mesh._draw({indexCount:30},0,12)
    }
    window.__afterFlightFrame(f)
    const s=window.__routeLog.frames.at(-1).sky
    assert.equal(s.base,360)
    assert.equal(s.omitted,sequence?0:360)
    assert.equal(window.__skyFrame,undefined)
  }
  assert.equal(calls.length,3)
})

test('direct ceiling leaves all side passes intact and restores shape draws',t=>{
  const w=globalThis.window={__routeLog:{frames:[],sequence:0}}
  t.after(()=>{delete globalThis.window})
  installSky([{key:'bare'},{key:'stock'}],true)
  w.__beforeFlightFrame=()=>true
  w.__afterFlightFrame=()=>w.__routeLog.frames.push({})
  let calls=0
  class Mesh{
    metadata={streetInstances:true,cityShapes:{}}
    name='Urban • distant 12/0 • launch facilities'
    getClassName(){return 'Mesh'}
    _draw(){calls++}
  }
  const mesh=new Mesh(),camera={},main={},engine={_currentRenderTarget:main}
  const f={camera,lumen:{drawing:true,targets:{main}},canvas:{dataset:{state:'ready'}},
    scene:{activeCamera:camera,meshes:[mesh],getEngine:()=>engine}}
  w.__afterFlightFrame(f)
  for(const sequence of [0,1]){
    w.__routeLog.sequence=sequence
    w.__beforeFlightFrame()
    for(const target of [main,{}]){
      engine._currentRenderTarget=target
      mesh._draw({indexCount:54},0,200)
    }
    w.__afterFlightFrame(f)
    const s=w.__routeLog.frames.at(-1).sky
    assert.equal(s.indices,10800)
    assert.equal(s.dropped,sequence?0:10800)
  }
  assert.equal(calls,3)
})

test('matched skyline experiment requires depth, work and survey evidence',()=>{
  const mode='timed',plan=['proof','stock','flat','lean','omit','bare','remote','bare','stock']
    .map(key=>({key,mode,arm:['bare','remote'].includes(key)?'omit':key}))
  const logs=plan.map(({key,arm},sequence)=>({mode,sequence,steps:4,errors:[],done:true,timing:{elapsed:80},
    launch:{},origin:{},route:{yaw:0,pitch:0,points:[]},
    frames:Array.from({length:5},(_,index)=>({index,render:[320,180],level:1,t:0,range:1,altitude:1,fov:1,
      eye:[0,0,0],focus:[0,0],view:Array(16).fill(0),
      sky:{key,hold:key==='remote',base:key==='remote'?0:360,omitted:key==='bare'?360:0,
        shapes:3,indices:180,skipped:key==='remote'?8:0,ms:1,passes:1},
      bound:{arm,sequence,index,calls:3,indices:180,switched:['flat','lean'].includes(key)?3:0}}))}))
  const trace={errors:[],programs:[{}],proof:[1,2,4].map(index=>({mode,index,calls:3,indices:180,
    depth:index===2?'clear':'prior',occupiedFar:0,hitDepth:1,flat:{covered:1},lean:{covered:1}}))}
  const errors=()=>summarizeSky(logs,plan,trace).errors
  assert.deepEqual(errors(),[])
  const ids=[1,5,6,7,8],direct=ids.map((i,seq)=>{
    const log=structuredClone(logs[i])
    log.sequence=seq
    for(const f of log.frames){
      delete f.bound
      f.sky.dropped=f.sky.key==='stock'?0:f.sky.indices
    }
    return log
  })
  const check=()=>summarizeSky(direct,ids.map(i=>plan[i]),{errors:[],proof:[],direct:true}).errors
  assert.deepEqual(check(),[])
  direct[1].frames[2].sky.dropped--
  assert.match(check().join(),/Unverified/)
  logs[6].frames.forEach(f=>f.sky.skipped=0)
  assert.match(errors().join(),/Missing work/)
  trace.proof[0].lean.depth=1
  assert.match(errors().join(),/silhouette/)
  logs[1].frames[1].sky.shapes--
  assert.match(errors().join(),/Unverified/)
})
