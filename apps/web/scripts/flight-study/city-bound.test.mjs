import test from 'node:test'
import assert from 'node:assert/strict'
import {cityBound} from './city-bound-page.mjs'
import {boundSummary} from './city-bound.mjs'

const source=flag=>'#version 300 es\n#define LUMEN\n#define CITY_OPAQUE\n#define THIN_INSTANCES\n#define '+flag+'\n'
const vertex='void main(void){worldPos.y-=fall(worldPos.xyz);}'
const fragment='void main() { applyMaterial(); }'
const outputs=['glFragColor','lumenNormal','lumenBase','lumenMeta']

test('city bounds only accept the selected opaque thin-instance family',()=>{
  const {selected,variants}=cityBound()
  const header=source('WALL_PANES')
  assert.ok(selected(header))
  for(const wrong of ['PROFILE_PANES','CITY_SHAPES','WALL_PANES_2','WALL_PANES 0'])
    assert.equal(selected(source(wrong)),false)
  assert.equal(selected(header.replace('CITY_OPAQUE','CITY_COVER')),false)
  assert.equal(selected(header.replace('THIN_INSTANCES','INSTANCES')),false)
  assert.throws(()=>variants(header+vertex,header+fragment,outputs.slice(1)),/MRT/)
  assert.throws(()=>variants(header+'#define MOTOR_TRACTION\n'+vertex,header+fragment,outputs),/Unsupported/)
  assert.throws(()=>variants(header+vertex.replace('fall(','other('),header+fragment,outputs),/bend/)
})

test('flat fragment preserves the material path behind a uniform branch',()=>{
  const header=source('WALL_PANES')
  const s=cityBound().variants(header+vertex,header+fragment,outputs)
  assert.match(s.flat,/uniform bool boundSkip/)
  assert.match(s.flat,/if\(boundSkip\).*return;.*applyMaterial/s)
  for(const name of outputs)assert.ok(s.flat.includes(name+'=vec4('))
  const live=s.vertex.slice(s.vertex.lastIndexOf('void main'))
  assert.match(live,/vec3 corner=position/)
  assert.match(live,/world\*mat4\(world0,world1,world2,world3\)/)
  assert.match(live,/worldPos\.y-=fall\(worldPos\.xyz\)/)
  assert.match(live,/gl_Position=viewProjection\*worldPos/)
  assert.doesNotMatch(live,/mat3|wallPane|texelFetch/)
  assert.equal(s.lean.match(/layout\(location=\d\)/g).length,4)
  assert.doesNotMatch(s.lean,/applyMaterial/)
})

test('skyline retains the camera-facing choice and measured corner',()=>{
  const family='CITY_SHAPES',header=source(family)
  const s=cityBound({family}).variants(header+vertex,header+fragment,outputs)
  assert.match(s.vertex,/dot\(axis_,cityEye\.xy-world3\.xz\*cityEye\.z\)/)
  assert.match(s.vertex,/gl_VertexID\+\(opposite\?8:0\)/)
  assert.match(s.vertex,/corner=texelFetch\(cityShapes/)
})

test('one changed depth bit or one lost or gained pixel invalidates parity',()=>{
  const {compare}=cityBound()
  const scene=(d,m)=>({depth:new Uint32Array(d),meta:Uint8Array.from(m.flatMap(a=>[5,0,0,a]))})
  const a=scene([64,65,66],[1,1,0]),b=scene([64,64,66],[0,1,1])
  assert.deepEqual(compare(a,a),{covered:2,missing:0,added:0,depth:0})
  assert.deepEqual(compare(a,b),{covered:2,missing:1,added:1,depth:1})
  assert.throws(()=>compare(a,scene([],[])),/Extent/)
})

function input(){
  const arms=['proof','stock','flat','lean','omit','stock']
  const logs=arms.map((arm,sequence)=>({
    mode:'timed',done:true,steps:4,route:{points:[],yaw:0,pitch:0},origin:{},launch:{},errors:[],sequence,
    timing:{elapsed:[100,120,96,88,72,128][sequence],p50:15,p95:30},
    frames:Array.from({length:5},(_,index)=>({
      index,focus:[0,0],eye:[0,0,0],view:Array(16).fill(1),level:2,altitude:100,fov:1,t:1,range:100,
      output:[64,48],render:[64,48],bound:{sequence,index,arm,calls:4,indices:96,copies:8,
        switched:arm==='flat'||arm==='lean'?4:0,spans:1},
    })),
  }))
  const proof=[1,2,4].map(index=>({
    mode:'timed',index,depth:index===2?'clear':'prior',calls:4,indices:96,hitDepth:5,
    flat:{covered:5},lean:{covered:5},
  }))
  const queries=[1,2,3,5].flatMap(i=>[1,2,3,4].map(k=>[i,k,i===2?5:8]))
  const trace={arms,proof,queries,timer:true,programs:[{}],errors:[]}
  return [logs,trace]
}
test('paired summary uses both bracketing controls and sums actual GPU spans',()=>{
  const report=boundSummary(...input())
  assert.deepEqual(report.errors,[])
  assert.equal(report.rows[1].delta.vsStockMs,7)
  assert.equal(report.rows[1].delta.vsStockGpuMs,3)
  assert.equal(report.rows[1].delta.stockDriftMs,2)
  assert.equal(report.estimates[0].interval.supplementaryVertexAndVaryingMs,2)
  assert.equal(report.estimates[0].interval.remainingVsOmissionMs,4)
  assert.equal(report.estimates[0].gpu.fragmentMs,3)
  assert.equal(report.estimates[0].gpu.remainingDrawMs,8)
})
test('reject missing samples, switched draws, empty proof and changed frames',()=>{
  for(const change of [
    (_,t)=>t.queries.pop(),
    (_,t)=>t.proof[1].flat.covered=0,
    (_,t)=>t.proof[1].lean.depth=1,
    a=>a[2].frames[1].bound.switched--,
    a=>a[2].frames[1].render=[2,2],
    a=>a[2].frames[1].bound.indices=8,
  ]){
    const [a,t]=input()
    change(a,t)
    assert.ok(boundSummary(a,t).errors.length)
  }
})
