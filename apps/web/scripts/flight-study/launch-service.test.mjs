import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {launchPage} from './launch-service-page.mjs'
import {summarize,timeline} from './launch-service.mjs'

function fixture(){
  let tick=0
  const now=()=>++tick
  const gl={TIMEOUT_EXPIRED:1,WAIT_FAILED:2,getExtension(){},getParameter(){return 'Test GPU'},
    fenceSync(){return {}},clientWaitSync(ticket){return ticket.timeout?1:0}}
  class Canvas{
    id='space'
    dataset={state:'loading'}
    getContext(){return gl}
    addEventListener(){}
  }
  const w={requestAnimationFrame(fn){return fn.call(this,now())}}
  runInNewContext('('+launchPage+')()',{
    performance:{now,mark(){return {startTime:now()}}},document:{hidden:false,addEventListener(){}},
    window:w,HTMLCanvasElement:Canvas,
  })
  const canvas=new Canvas()
  assert.equal(canvas.getContext('webgl2'),gl)
  const web={complete:false,waiting:new Set([1]),stageForLaunch(){now()},update(){this.stageForLaunch()}}
  const land={auditTiles:{covered:true,lensReady:false},whole:false,assemble(){now()}}
  const surface={update(){return land}}
  const scene={meshes:[],getEngine(){return {}},render(){
    // The unrelated sky-bake fence must not be treated as a launch wait.
    gl.fenceSync()
    web.update()
  }}
  const frame={canvas,planetScene:land,scene,surface,lumen:{web}}
  let ticket
  const run=how=>w.requestAnimationFrame(()=>{
    assert.equal(w.__beforeFlightFrame({}, {camera:{getScene:()=>scene}}),undefined)
    assert.equal(surface.update(),land)
    if(ticket){
      ticket.timeout=how==='held'
      if(gl.clientWaitSync(ticket)===gl.TIMEOUT_EXPIRED)return land.assemble()
      ticket=null
    }
    if(how==='paced')return land.assemble()
    w.__probeLand()
    scene.render()
    if(how==='ready'){
      web.complete=true
      land.whole=land.auditTiles.lensReady=true
      canvas.dataset.state=canvas.dataset.shadows='ready'
    }else ticket=gl.fenceSync()
    w.__afterFlightFrame(frame)
  })
  run('draw')
  run('held')
  for(const [id,event] of [[0,'start'],[0,'slice'],[0,'built'],[1,'start'],[1,'built']])
    w.__buildStep({event,total:2,id,delta:event==='start'?0:1,now:now()})
  run('paced')
  run('draw')
  run('ready')
  return w.__launchService
}

test('passive launch separates issued draws, paced assembly, prior fence and borrowed work',()=>{
  const log=fixture()
  const s=summarize(log)
  assert.equal(s.draws,3)
  assert.equal(s.turns,5)
  assert.equal(log.fences.length,2)
  assert.equal(log.fences[0].polls,2)
  assert.equal(s.gates.assembly.held,1)
  assert.equal(s.gates.assembly.waitingWithoutService,2)
  assert.equal(s.parts['2/0'].borrowedMs,2)
  assert.equal(s.phases.borrowed,3)
  for(const key of ['draw.render','draw.service','draw.light','held.surface','paced.assemble'])
    assert.ok(s.phases[key]>0,key)
  const {windows,start,end}=timeline(log)
  assert.equal(Object.values(s.phases).reduce((a,b)=>a+b),end-start)
  assert.equal(windows[0].start,start)
  assert.equal(windows.at(-1).end,end)
  for(let i=1;i<windows.length;i++)assert.equal(windows[i].start,windows[i-1].end)
})

test('reject missing fixture stages, incomplete retirement or visibility loss',()=>{
  const log=fixture()
  assert.throws(()=>summarize({...log,build:[]}),/stages/)
  assert.throws(()=>summarize({...log,fences:[]}),/fence/)
  assert.throws(()=>summarize({...log,hidden:true}),/foreground/)
  assert.throws(()=>summarize({...log,status:'lost'}),/foreground/)
})
