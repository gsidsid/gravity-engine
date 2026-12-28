import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { coldPage } from './cold-page.mjs'
import { interval } from './cold-launch.mjs'
import { reflectedBurst,checkBurst,verifyPair } from './cold-burst.mjs'

function scene(mode,from=1,keep=20,capacity=false){
  let lost=false,attempts=0,listener,loseDuring=false
  const operation=()=>{if(loseDuring)lost=true}
  const gl={
    TEXTURE0:30,SCISSOR_TEST:50,COLOR_ATTACHMENT0:40,TEXTURE_CUBE_MAP_POSITIVE_X:60,TIMEOUT_EXPIRED:1,CONDITION_SATISFIED:2,
    ALREADY_SIGNALED:3,WAIT_FAILED:4,getExtension:()=>null,getParameter:()=>null,isContextLost:()=>lost,
    shaderSource(){},attachShader(){},createProgram:()=>({}),linkProgram(){},useProgram(){},
    drawElements:operation,bufferData:operation,bufferSubData(){},bindBuffer(){},bindFramebuffer(){},
    drawBuffers(){},enable(){},disable(){},scissor(){},viewport(){},framebufferTexture2D(){},
    fenceSync:()=>({}),clientWaitSync:(_t,v)=>v,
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
    options:{mode,from,to:3,post:1,threshold:50000,keep,capacity}})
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
    frame:(whole=false,scene)=>window.__afterFlightFrame({canvas,planetScene:{whole},scene}),
    lose:()=>{lost=true},next:()=>{loseDuring=true},event:()=>listener({statusMessage:'lost'}),attempts:()=>attempts}
}
test('passive capacity keeps upload boundaries beyond ring rollover without a checkpoint',()=>{
  const s=scene('passive',1,1,true)
  s.gl.bufferData(1,56000,0)
  s.draw()
  s.event()
  const {uploads,first,end,origin,ring}=s.report
  assert.equal(s.attempts(),0)
  assert.equal(uploads.length,1)
  assert.equal(uploads[0].bytes,56000)
  assert.equal(ring[0].op,first[0].op)
  assert.ok(uploads[0].returned>=uploads[0].entered&&first[0].entered>=uploads[0].returned)
  assert.ok(first[0].returned<=end.ms)
  assert.ok(Number.isFinite(end.epoch-origin))
})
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

function burst(mode,lose=false){
  const s=scene(mode),{gl}=s
  class Mesh{
    getClassName(){return 'Mesh'}
    _draw(sub,count){s.draw(count)}
  }
  const mesh=new Mesh()
  const material=(name,uniqueId)=>({getMaterial:()=>({name,uniqueId})})
  function program(flags){
    const p=gl.createProgram(),shader={}
    gl.shaderSource(shader,'#define SHADER_NAME fragment:Fixture\n'+flags.map(k=>'#define '+k+'\n').join(''))
    gl.attachShader(p,shader)
    gl.linkProgram(p)
    return p
  }
  const tile=program(['GLOBE','TILED','SURVEY_AXIS'])
  const a=program(['PORT_FINISH 1']),b=program(['CITY_INTERIOR']),c=program(['PORT_FINISH 3'])
  gl.useProgram(a)
  s.draw(3)
  s.frame(false,{meshes:[mesh]})
  gl.bindFramebuffer(30,{})
  gl.framebufferTexture2D(30,40,60,{})
  gl.viewport(0,0,128,128)
  gl.scissor(0,0,1,1)
  gl.enable(gl.SCISSOR_TEST)
  gl.useProgram(tile)
  if(lose)s.next()
  mesh._draw(material('Ground',1),3)
  if(!lose){
    gl.bindFramebuffer(30,{})
    gl.drawBuffers([40,41,42,43])
    gl.disable(gl.SCISSOR_TEST)
    for(const p of [a,b,c]){
      gl.useProgram(p)
      mesh._draw(material('Wall',p===c?3:2),300)
    }
    const ticket=gl.fenceSync()
    s.frame()
    gl.clientWaitSync(ticket,gl.CONDITION_SATISFIED)
    s.report.status='ready'
  }
  return {options:{mode,post:3},trace:s.report,site:'city',viewport:{width:1280,height:720}}
}
test('both arms bracket exactly the same reflected first use, including the same wall sequence',()=>{
  const a=burst('cube-before'),b=burst('cube-after')
  assert.deepEqual(verifyPair(a,b),[])
  for(const log of [a,b]){
    const t=log.trace,summary=reflectedBurst(t)
    assert.equal(t.checkpoints,2)
    assert.equal(summary.checks[0].through,summary.op-1)
    assert.equal(summary.checks[1].through,summary.op-Number(log===a))
    assert.equal(summary.firstFull,3)
    assert.equal(summary.newMrtPrograms,2)
    assert.equal(summary.previouslyRehearsed,1)
    assert.equal(summary.totalCityMaterials,2)
    assert.equal(summary.totalCityPrograms,3)
    assert.equal(summary.totalCityDraws,3)
  }
  b.trace.burst.batch.compiles=1
  assert.match(verifyPair(a,b).join(),/concurrent/)
})
test('a failed isolated draw is distinct from missing or malformed probes',()=>{
  const b=burst('cube-after',true)
  assert.deepEqual(checkBurst(b.trace,b.options.mode),[])
  assert.equal(interval(b.trace).isolated.target,'cube')
  assert.equal(reflectedBurst(b.trace).failure.stage,'isolated')
  assert.ok(checkBurst(b.trace,'cube-before').length)
  b.trace.end.retired--
  assert.match(checkBurst(b.trace,b.options.mode).join(),/isolated/)
  assert.match(checkBurst(scene('passive').report,'cube-before').join(),/No recorded/)
})
test('equal first-use counts do not excuse changed rehearsal history or simultaneous loads',()=>{
  const a=burst('cube-before'),b=burst('cube-after')
  const t=b.trace
  t.first[0].program=t.first.at(-1).program
  assert.match(verifyPair(a,b).join(),/prior port rehearsals/)
  t.burst.batch.draws.push(t.burst.batch.draws.at(-1))
  assert.match(verifyPair(a,b).join(),/concurrent port workload/)
  t.status='lost'
  t.end={frame:t.burst.frame+1,ms:t.gates[0].completed+104}
  assert.equal(reflectedBurst(t).failure.stage,'next-frame')
  t.end.frame+=2
  assert.equal(reflectedBurst(t).failure.stage,'later')
})
