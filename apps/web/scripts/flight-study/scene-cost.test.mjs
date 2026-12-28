import test from 'node:test'
import assert from 'node:assert/strict'
import {clocks,design,differences,summarize,residualPlan} from './scene-cost.mjs'
import {installSceneCost} from './scene-cost-page.mjs'

test('one page restores all phases between cuts, including chart and empty selection', t => {
  const plan=design()
  assert.deepEqual(plan.slice(1,3).map(a=>a.key),['pcw','pcw'])
  assert.deepEqual(plan.slice(1),plan.slice(1).reverse())
  const extra=residualPlan('timed')
  assert.deepEqual(extra,residualPlan('timed',true).reverse())
  assert.equal(extra.filter(c=>c.pixel).length,1)
  assert.ok(extra.filter(c=>c.pixel).every(c=>c.cube&&c.supply&&!c.blank))
  plan.push(...extra)
  assert.throws(()=>design('zoom',['full','bad','pcw']))
  const window=globalThis.window={}
  t.after(()=>{delete globalThis.window})
  const observer=()=>({listeners:[],add(f,mask,first){if(first)this.listeners.unshift(f);else this.listeners.push(f)},
    notify(){for(const f of this.listeners)f()}})
  const eye={},target={},before=observer(),after=observer()
  let glCalls=0,computed=0,visited=0
  let enabled=false,box=[1,2,3,4]
  const gl={SCISSOR_TEST:88,SCISSOR_BOX:42,isEnabled(){return enabled},getParameter(){return box},
    enable(){enabled=true},disable(){enabled=false},scissor(...v){box=v}}
  for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])
    gl[k]=()=>{glCalls++}
  class Part { render(){gl.drawElements()} }
  class Model {
    getClassName(){return 'Mesh'}
    computeWorldMatrix(){computed++}
    _worldMatrix={}
    subMeshes=[new Part()]
  }
  const model=new Model(),engine={_gl:gl,_currentRenderTarget:target}
  const provider=()=>({data:[model],length:1})
  const scene={activeCamera:eye,meshes:[model],onBeforeDrawPhaseObservable:before,onAfterDrawPhaseObservable:after,
    getEngine:()=>engine,getActiveMeshCandidates:provider,
    _evaluateActiveMeshes(){
      const {data,length}=this.getActiveMeshCandidates()
      for(let i=0;i<length;i++){visited++;data[i].computeWorldMatrix()}
    },
    renderingManager:{render(){model.subMeshes[0].render()}}}
  before.add(()=>gl.drawArrays())
  after.add(()=>gl.drawArraysInstanced())
  const frame={scene,camera:eye,lumen:{drawing:true,targets:{main:target}},surface:{},canvas:{dataset:{state:'ready'}}}
  const log=window.__routeLog={sequence:0,frames:[]}
  for(const name of ['__beforeFlightFrame','__afterFlightFrame']){
    let fn
    // installMatrix exposes stable enter/leave functions even when the
    // route callback has not yet been assigned by its init script.
    const forward=(...args)=>fn?.(...args)
    Object.defineProperty(window,name,{configurable:true,get:()=>forward,set:f=>{fn=f}})
  }
  installSceneCost(plan)
  window.__beforeFlightFrame=()=>({})
  window.__afterFlightFrame=()=>{log.frames.push({})}
  window.__afterFlightFrame(frame)
  for(const [i,c] of plan.entries()){
    log.sequence=i
    log.frames=[]
    for(const warm of [true,false]){
      glCalls=computed=visited=0
      window.__beforeFlightFrame()
      gl.drawArrays()
      scene._evaluateActiveMeshes()
      before.notify()
      gl.disable(88)
      gl.scissor(4,5,6,7)
      assert.equal(enabled,Boolean(c.pixel&&!warm))
      assert.deepEqual(box,c.pixel&&!warm?[0,0,1,1]:[4,5,6,7])
      scene.renderingManager.render()
      after.notify()
      assert.equal(enabled,false)
      assert.deepEqual(box,[4,5,6,7])
      gl.drawArrays()
      window.__afterFlightFrame(frame)
      const row=log.frames.at(-1).sceneCost
      assert.equal(scene.getActiveMeshCandidates,provider)
      assert.equal(glCalls,warm||!c.blank?5:2)
      assert.equal(visited,+(warm||!c.empty))
      assert.equal(computed,+(warm||(!c.world&&!c.empty)))
      if(warm)assert.equal(row,undefined)
      else{
        assert.equal(row.restricted,c.pixel?3:0)
        assert.equal(row.reused,+c.world)
        assert.equal(row.emptied,+c.empty)
        assert.equal(row.omitted,+c.parts)
        assert.equal(row.bypassed,+c.queue)
        assert.equal(row.suppressed,c.blank?2+Number(!c.queue&&!c.parts):0)
      }
    }
  }
})

test('an empty cut retains its failed imagery gates, rejects unrelated failures and does not change the original',()=>{
  const cut=design().find(c=>c.key==='empty')
  const frame=i=>({index:i,ms:i*100,dt:100,render:[320,180],output:[640,360],
    parts:{bound:true,heldProbe:1,faces:0,land:10,render:33,surveys:1,locked:0},
    activeMeshes:i?0:10,sceneCost:i?{phases:1,managers:1,bypassed:1,evaluations:1,
      emptied:1,draws:1,managerDraws:0,suppressed:1,submeshes:0,omitted:0,reused:0}:undefined})
  const errors=['Empty scene or missing camera draws at 1','Missing street meshes at 1']
  const log={steps:4,frames:[0,1,2,3,4].map(frame),errors,lowStreet:true,done:true,
    matrix:{arm:cut,queued:1,ledger:{landscape:1}}}
  const row=summarize(log,cut)
  assert.deepEqual(row.misses,[])
  assert.deepEqual(row.routeFailures,errors)
  assert.equal(log.timing,undefined)
  assert.equal(log.errors.length,2)
  errors.push('Wrong lens')
  assert.deepEqual(summarize(log,cut).misses,['Wrong lens'])
  log.frames[3].sceneCost.phases=0
  assert(summarize(log,cut).misses.includes('Unverified phase coverage at 3'))
})

test('trace bounds include edge tasks and preserve both signs of a noisy result',()=>{
  const events=[
    {name:'thread_name',thread:'CrRendererMain'},
    {name:'flight-matrix-start-3',ts:1000},{name:'flight-matrix-stop-3',ts:5000},
    {name:'RunTask',ts:500,dur:3500,tdur:2000},{name:'RunTask',ts:4200,dur:500,tdur:500},
  ].map(e=>({...e,pid:2,tid:1}))
  const cpu=clocks(events,3,1,4)
  assert.deepEqual(cpu.main,[2,2.5])
  assert.throws(()=>clocks(events,4,1,4))
  const rows=['queue','world','empty'].map((key,i)=>({key,sequence:i,misses:[],cpu}))
  assert.deepEqual(differences(rows).find(d=>d.from==='queue'&&d.to==='empty').main,[-.5,.5])
  rows[0].misses.push('lost trace')
  assert.equal(differences(rows).length,1)
})
