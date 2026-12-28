import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordCuts} from './ablate-page.mjs'
import {compareCuts} from './ablate-results.mjs'

function replay(arms){
  const emitted=[],window={},start=[4,5,728,323]
  let area=start.slice()
  const gl={viewport(...a){area=a},getParameter:()=>area.slice()}
  for(const k of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced'])
    gl[k]=function(){emitted.push([k,...area])}
  class Mesh{
    getClassName(){return 'Mesh'}
    constructor(name){this.name=name}
    _draw(){gl.drawElementsInstanced(4,12,0,0,8)}
  }
  const lumen={targets:{main:{}},bind(){}},engine={_gl:gl}
  const forest=new Mesh('Canopy'),rock=new Mesh('Loose rock 4')
  const scene={getEngine:()=>engine,meshes:[forest,rock],
    renderingManager:{render(){forest._draw();rock._draw()}}}
  const surface={update(){return {ground:{position:{set(){}}}}}}
  const f={scene,lumen,surface,canvas:{dataset:{state:'ready'}}}
  gl.bufferSubData=()=>{}
  runInNewContext('('+recordCuts.toString()+')(arms)',{window,arms,performance,addEventListener(){}})
  window.__beforeFlightFrame=()=>window.__routeLog
  window.__afterFlightFrame=()=>window.__routeLog?.frames.push({})
  window.__afterFlightFrame(f)
  surface.update()
  return arms.map((key,sequence)=>{
    const a=window.__routeLog={sequence,frames:[{}]}
    window.__beforeFlightFrame()
    surface.update({air:{environment:{offset_m:[12,25]}},craft:{altitude_m:94}},0,0,0,0,0,1)
    gl.bufferSubData(0,0,new Uint16Array(8),3,2)
    engine._currentRenderTarget=lumen.targets.main
    lumen.drawing=true
    scene.renderingManager.render()
    lumen.drawing=false
    engine._currentRenderTarget={isCube:true}
    rock._draw()
    engine._currentRenderTarget=null
    lumen.bind('trace')
    gl.drawArrays(4,0,3)
    window.__afterFlightFrame(f)
    assert.deepEqual(area,start)
    return [a.frames.at(-1).cut,emitted.splice(0)]
  })
}

test('cuts one real group without double counting instances, then restores controls',()=>{
  const r=replay(['raw','stock','blank','world','cube','screen','ground','forest','rocks','rays','stock','raw'])
  assert.deepEqual(r.map(([c,e])=>[c.changed,e.length]),[[0,4],[0,4],[4,0],[3,1],[1,3],[1,3],[0,4],[1,3],[2,2],[1,3],[0,4],[0,4]])
  assert.equal(r[1][0].indices,291)
  assert.equal(r[8][0].work,192)
  assert.deepEqual(r[0][1],r.at(-1)[1])
})
test('tiny viewport preserves draws and returns to full view within a frame',()=>{
  const [[c,e],after]=replay(['tiny-forest','raw'])
  assert.equal(c.changed,1)
  assert.deepEqual(e.map(r=>r[3]),[1,728,728,728])
  assert.deepEqual(after[1].map(r=>r[3]),[728,728,728,728])
})
test('lean skips main dispatch while blank preserves it',()=>{
  const [[blank],[lean],[control]]=replay(['blank','lean','stock'])
  assert.equal(lean.bypasses,1)
  assert.equal(lean.calls,2)
  assert.equal(lean.changed,2)
  assert.equal(blank.calls,control.calls)
  assert.equal(blank.bypasses,0)
})
test('world suspension and upload accounting are independent of draw omission',()=>{
  const [[a],[b],[c],[d],[e]]=replay(['traffic','frozen','frozen-blank','frozen-lean','stock'])
  assert.deepEqual([a,b,c,d,e].map(x=>x.suspended),[0,1,1,1,0])
  assert.deepEqual([a,b,c,d,e].map(x=>x.changed),[0,0,4,2,0])
  for(const x of [a,b,c,d,e]){
    assert.equal(x.updates,1)
    assert.equal(x.traffic.sub[0],1)
    assert.equal(x.traffic.sub[1],4)
  }
})
test('rejects unknown, incomplete and misconfigured experiments',()=>{
  assert.throws(()=>replay(['abc']),/Unsupported/)
  assert.ok(compareCuts([],['stock'],{arms:[]}).errors.length)
  assert.ok(compareCuts([{mode:'timed',errors:[],done:false}],['stock'],{arms:['stock']}).errors.length)
})
