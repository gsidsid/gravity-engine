import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { coldPage } from './cold-page.mjs'
import { interval } from './cold-launch.mjs'

function scene(mode,from=1,keep=20){
  let lost=false,attempts=0,listener,loseDuring=false
  const operation=()=>{if(loseDuring)lost=true}
  const gl={
    TEXTURE0:30,SCISSOR_TEST:50,COLOR_ATTACHMENT0:40,TIMEOUT_EXPIRED:1,CONDITION_SATISFIED:2,
    ALREADY_SIGNALED:3,WAIT_FAILED:4,getExtension:()=>null,getParameter:()=>null,isContextLost:()=>lost,
    shaderSource(){},attachShader(){},createProgram:()=>({}),linkProgram(){},useProgram(){},
    drawElements:operation,bufferData:operation,bufferSubData(){},bindBuffer(){},bindFramebuffer(){},
    drawBuffers(){},enable(){},disable(){},scissor(){},fenceSync:()=>({}),clientWaitSync:(_t,v)=>v,
  }
  class Canvas{
    id='space'
    dataset={state:'preparing'}
    getContext(){return gl}
    addEventListener(k,cb){if(k==='webglcontextlost')listener=cb}
  }
  const window={}
  const probe=()=>()=>{attempts++;if(lost)throw Error('nonce lost')}
  runInNewContext('('+coldPage.toString()+')(options,probe)',{probe,window,HTMLCanvasElement:Canvas,performance,
    options:{mode,from,to:3,post:1,threshold:50000,keep}})
  const canvas=new Canvas()
  canvas.getContext('webgl2')
  const p=gl.createProgram(),s={}
  gl.shaderSource(s,'#define SHADER_NAME fragment:Ground\n#define DUNE_TILE\n')
  gl.attachShader(p,s)
  gl.linkProgram(p)
  gl.useProgram(p)
  gl.bindFramebuffer(30,{})
  gl.drawBuffers([40,41,42,43])
  return {gl,report:window.__cold,draw:(count=6)=>gl.drawElements(4,count,2,0),
    frame:(whole=false)=>window.__afterFlightFrame({canvas,planetScene:{whole}}),
    lose:()=>{lost=true},next:()=>{loseDuring=true},event:()=>listener({statusMessage:'lost'}),attempts:()=>attempts}
}
test('passive reports the full unretired queue, including uploads after the pending launch fence',()=>{
  const s=scene('passive'),{gl}=s
  s.draw()
  const t=gl.fenceSync()
  s.frame()
  gl.clientWaitSync(t,gl.TIMEOUT_EXPIRED)
  gl.bufferSubData(1,0,new Float32Array(6),2,2)
  gl.clientWaitSync(t,gl.CONDITION_SATISFIED)
  gl.enable(gl.SCISSOR_TEST)
  gl.scissor(0,0,1,1)
  s.draw(3)
  s.event()
  const i=interval(s.report)
  assert.equal(s.attempts(),0)
  assert.equal(i.isolated,null)
  assert.equal(i.retired,2)
  assert.equal(i.pending,2)
  assert.equal(i.firstPending.bytes,8)
  assert.equal(i.lastIssued.shaders[0].flags[0],'DUNE_TILE')
  assert.equal(i.lastIssued.target,'mrt')
  assert.equal(i.lastIssued.count,3)
})
test('cold isolates a first full draw after a successful small rehearsal',()=>{
  const s=scene('cold')
  s.draw(3)
  s.next()
  s.draw()
  const i=interval(s.report)
  assert.equal(i.pending,1)
  assert.equal(i.isolated.name,'drawElements')
  assert.equal(i.isolated.count,6)
  assert.equal(i.isolated.shaders[0].name,'fragment:Ground')
})
test('older pending failure cannot be assigned to the next candidate',()=>{
  const s=scene('cold')
  s.draw(3)
  s.draw(3)
  s.lose()
  s.draw()
  const i=interval(s.report)
  assert.equal(i.detail.stage,'before')
  assert.equal(i.isolated,null)
  assert.equal(i.lastIssued.count,3)
})
test('strict admits every draw and upload only inside the requested range',()=>{
  const s=scene('strict','whole')
  s.draw()
  s.frame(true)
  assert.equal(s.attempts(),0)
  s.draw()
  s.draw()
  s.next()
  s.gl.bufferData(1,500,0)
  const i=interval(s.report)
  assert.equal(i.isolated.name,'bufferData')
  assert.equal(i.isolated.bytes,500)
  assert.equal(i.frame,2)
})
test('ring overflow records missing pending entries without identifying a spurious culprit',()=>{
  const s=scene('passive',1,2)
  s.draw()
  s.draw()
  s.event()
  const i=interval(s.report)
  assert.equal(i.missing,1)
  assert.equal(i.firstPending,null)
  assert.equal(i.isolated,null)
})
