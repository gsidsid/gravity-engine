import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {retirement} from './retirement-page.mjs'

function init(strategy){
  class Context{
    useProgram(){}
    shaderSource(){}
    attachShader(){}
    linkProgram(){}
    isContextLost(){return false}
    fenceSync(){return {}}
    clientWaitSync(){return 1}
    deleteSync(){this.deleted++}
    flush(){}
    getParameter(){return null}
    getError(){return 0}
    readPixels(){this.reads++}
    deleted=0
    reads=0
  }
  const window={}
  runInNewContext('('+retirement.toString()+')(strategy)',{
    performance,window,strategy,WebGL2RenderingContext:Context,addEventListener(){},setTimeout,
  })
  const probe=window.__isolateFlight,d=window.__retirement,gl=new Context()
  probe.install(gl)
  const p={},s={}
  gl.shaderSource(s,'#define SHADER_NAME City\n#define WALL_PANES\n')
  gl.attachShader(p,s)
  gl.linkProgram(p)
  gl.useProgram(p)
  function at(seq,n){
    probe.launch({frames:Array(n),sequence:seq})
    const a=probe.intercept('main','city',6)
    const b=probe.intercept('cube','tiles',9)
    probe.submitted()
    return [a,b]
  }
  return {probe,d,gl,at,window}
}

test('only the specified work on the return pass is suppressed',()=>{
  const {at,d,probe,gl}=init('city')
  for(const args of [[0,50],[1,39],[1,59]])assert.deepEqual(at(...args),[false,false])
  assert.deepEqual(at(1,51),[true,false])
  probe.poll()
  assert.equal(d.pending.length,0)
  assert.equal(gl.deleted,4)
  assert.equal(d.frames[3].calls,2)
  assert.equal(d.frames[3].skip,1)
  assert.equal(d.frames[3].stream[0][2],0)
  assert.equal(d.programs[0].sources[0].flags[0],'WALL_PANES')
})
test('a read control keeps all work and releases its hold',()=>{
  const {at,gl,window,d}=init('read')
  assert.deepEqual(at(1,52),[false,false])
  assert.equal(gl.reads,2)
  assert.equal(window.__holdFlight,false)
  assert.equal(d.errors.length,0)
})
test('fail closed for an unrecognized category',()=>{
  assert.throws(()=>init('all'),/Unknown isolation/)
  assert.throws(()=>init('flush-bogus'),/Unknown isolation/)
})

test('split after the first city group exactly once, retaining every draw',()=>{
  for(const kind of ['read','flush','fence']){
    const {d,probe,gl}=init(kind+'-city')
    for(const seq of [0,1]){
      probe.launch({frames:Array(48),sequence:seq})
      for(const key of ['city','city','plants','city','tiles']){
        assert.equal(probe.intercept('main',key,6),false)
      }
      probe.submitted()
    }
    assert.deepEqual(d.frames.map(x=>x.cuts.length).join(','),'0,1')
    assert.equal(d.frames[1].cuts[0].tag,'after 2 before main/plants')
    assert.equal(gl.reads,kind==='read'?1:0)
    probe.poll()
    assert.equal(gl.deleted,kind==='fence'?3:2) // two frame tickets plus the optional boundary
  }
})
test('main-only controls preserve reflections and isolate panes by program',()=>{
  const {d,probe}=init('walls')
  probe.launch({frames:Array(48),sequence:1})
  assert.equal(probe.intercept('cube','city',3),false)
  assert.equal(probe.intercept('main','city',3),true)
  assert.equal(probe.intercept('main','city',3,99),false)
  assert.equal(d.frames[0].skip,1)
})
