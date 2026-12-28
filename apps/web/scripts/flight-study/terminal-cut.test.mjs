import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordCuts} from './ablate-page.mjs'
import {spawnCost} from './spawn-cost.mjs'

function diagnostic(arm){
  const window={},gl={getParameter:()=>[0,0,1280,720]},engine={_gl:gl},lumen={targets:{main:{}}}
  const rendered=[]
  for(const name of ['drawElements','drawElementsInstanced','drawArrays','drawArraysInstanced'])
    gl[name]=(...args)=>rendered.push(args[1])
  class Mesh{
    constructor(name,n,metadata,material='Terminal • shell and glazing'){
      this.name=name;this.n=n;this.metadata=metadata;this.material={name:material}
    }
    getClassName(){return 'Mesh'}
    _draw(){gl.drawElementsInstanced(4,this.n,0,0,2)}
  }
  const shell=new Mesh('Arcades • alpine street 2/1',12)
  const meshes=[shell,new Mesh('Street • terrace',3),new Mesh('Urban • profile',9,{city:true}),
    new Mesh('Door',15,{daylight:{}}),new Mesh('Pavement • street',6,{},'Terminal • transverse lanes'),
    new Mesh('Aspen tree',18,{},'Forest'),new Mesh('Concourse • crossing',0)]
  const scene={meshes,getEngine:()=>engine,renderingManager:{render(){}},render(){
    engine._currentRenderTarget=lumen.targets.main
    for(const mesh of meshes)mesh._draw()
    engine._currentRenderTarget={isCube:true};shell._draw()
    engine._currentRenderTarget=null;shell._draw()
  }}
  const surface={update(){}},frame={scene,lumen,surface,canvas:{dataset:{state:'ready'}}}
  let now=0
  runInNewContext('('+recordCuts.toString()+')([arm],{native:true})',
    {window,arm,performance:{now:()=>++now},addEventListener(){}})
  const log=window.__live={arm,errors:[],plans:[],frames:[],duration:1000}
  log.trace=window.__cuts
  window.__afterFlightFrame=()=>{
    const f={ms:++now,render:[1280,720],output:[1280,720]}
    if(log.start==null)log.before=f
    else log.frames.push(f)
  }
  window.__afterFlightFrame(frame)
  const tick=()=>{window.__beforeFlightFrame();surface.update();scene.render();window.__afterFlightFrame(frame)}
  tick()
  assert.equal(rendered.length,9)
  rendered.length=0
  log.start=++now
  tick()
  return {log,rendered}
}

test('terminal mask only cuts unflagged main shell and never mistakes streets for trees',()=>{
  const {log,rendered}=diagnostic('terminal')
  assert.deepEqual(rendered,[9,15,6,18,12,12])
  const {active}=spawnCost(log)
  assert.deepEqual(log.errors,[])
  assert.deepEqual(active.groups['main/terminal'],[3,30,3,30])
  assert.deepEqual(active.groups['main/plants'],[1,36,0,0])
  assert.deepEqual(active.groups['main/city'],[2,48,0,0])
  assert.deepEqual(active.groups['main/other'],[1,12,0,0])
  assert.deepEqual(active.groups['cube/terminal'],[1,24,0,0])
  assert.deepEqual(active.groups['aux/terminal'],[1,24,0,0])
})
test('native city, forest and control keep the terminal draws',()=>{
  for(const [arm,expected] of [['city',[12,3,6,18,0,12,12]],['forest',[12,3,9,15,6,0,12,12]],
      ['stock',[12,3,9,15,6,18,0,12,12]]]){
    const {log,rendered}=diagnostic(arm)
    assert.deepEqual(rendered,expected)
    spawnCost(log)
    assert.deepEqual(log.errors,[])
  }
})
test('terminal accounting rejects omitted tagged geometry, incomplete cuts and missing labels',()=>{
  for(const damage of [
    l=>l.frames[0].cut.meshes.main[0][3]=0,
    l=>l.frames[0].cut.meshes.cube[0][3]=24,
    l=>l.trace.meshes[0][2].push('city'),
    l=>delete l.trace.meshes,
  ]){
    const {log}=diagnostic('terminal')
    damage(log)
    spawnCost(log)
    assert.ok(log.errors.length)
  }
})
