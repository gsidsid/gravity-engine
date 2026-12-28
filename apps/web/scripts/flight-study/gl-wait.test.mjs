import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { recordWait,waitInit } from './gl-wait.mjs'

function fixture(shadow=false){
  let at=0,reads=0,ended=0
  const events={}
  class GL{
    bound=null
    view=[0,0,320,180]
    viewport(...v){this.view=v}
    bindFramebuffer(target,fb){if(target!==this.READ_FRAMEBUFFER)this.bound=fb}
    deleteFramebuffer(fb){if(this.bound===fb)this.bound=null}
    getParameter(p){
      reads++
      at+=p===this.VIEWPORT?8:3
      if(this.dead)return null
      return p===this.VIEWPORT?new Int32Array(this.view):this.bound
    }
    isContextLost(){return !!this.dead}
    getProgramParameter(){at+=4;return true}
    getError(){at++;return this.dead?0x9242:0}
  }
  Object.assign(GL.prototype,{VIEWPORT:1,FRAMEBUFFER_BINDING:2,FRAMEBUFFER:3,DRAW_FRAMEBUFFER:4,READ_FRAMEBUFFER:5,LINK_STATUS:6})
  const gl=new GL()
  const log={timed:true,mode:'timed',frames:[],startup:{},ready:null}
  const scene={getEngine:()=>({_gl:gl}),render(){gl.getProgramParameter({},gl.LINK_STATUS)}}
  const win={__routeLog:log,__beforeFlightFrame:s=>s,__afterFlightFrame:()=>{ended++;if(log.startup.warm)log.frames.push({})}}
  const context={window:win,performance:{now:()=>at},WebGL2RenderingContext:GL,addEventListener:(k,f)=>events[k]=f}
  runInNewContext(shadow?waitInit(true).content:'('+recordWait.toString()+')()',context)
  events.DOMContentLoaded()
  const begin=()=>assert.equal(win.__beforeFlightFrame('source',{camera:{getScene:()=>scene}}),'source')
  function end(){scene.render();win.__afterFlightFrame({})}
  function warm(){
    begin()
    gl.viewport(5,6,820,460)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.getParameter(gl.VIEWPORT)
    gl.getParameter(gl.FRAMEBUFFER_BINDING)
    end()
    log.ready=42
    log.startup.warm={}
  }
  return {gl,events,begin,end,warm,log,e:win.__waitEvidence,get reads(){return reads},get ended(){return ended}}
}

test('retains opening, inter-frame and render waits, indexed by actual submissions',()=>{
  const f=fixture(),{gl,e}=f
  assert.equal(gl.getParameter(gl.FRAMEBUFFER_BINDING),null)
  f.warm()
  gl.getError()
  f.begin()
  gl.getParameter(gl.VIEWPORT)
  gl.getParameter(gl.VIEWPORT)
  f.end()
  assert.equal(f.ended,2)
  assert.equal(e.opening.ms,3)
  assert.equal(e.frames[0].calls['between/getError'].ms,1)
  assert.equal(e.frames[0].measured,false)
  const a=e.frames[1]
  assert.equal(a.mode,'timed')
  assert.equal(a.index,0)
  assert.ok(a.measured&&a.submitted)
  assert.deepEqual([a.ms,a.max,a.n],[20,8,3])
  assert.equal(a.calls['render/getProgramParameter/LINK_STATUS'].ms,4)
  assert.equal(a.calls['before/getParameter/VIEWPORT'].n,2)
  assert.equal(e.nulls.length,0)
  assert.equal(e.state.hits,0)
})

test('shadow uses independent viewport copies and actual draw bindings only during measured preparation',()=>{
  const f=fixture(true),{gl,e}=f
  f.warm()
  assert.equal(f.reads,2)
  f.begin()
  const fb={}
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,fb)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,{})
  assert.equal(gl.getParameter(gl.FRAMEBUFFER_BINDING),fb)
  const saved=gl.getParameter(gl.VIEWPORT)
  gl.viewport(0,0,1,1)
  assert.deepEqual(Array.from(saved),[5,6,820,460])
  gl.deleteFramebuffer(fb)
  assert.equal(gl.getParameter(gl.FRAMEBUFFER_BINDING),null)
  f.end()
  assert.equal(e.state.hits,3)
  assert.equal(e.state.mismatches,0)
  assert.equal(f.reads,2)
  gl.getParameter(gl.VIEWPORT)
  assert.equal(f.reads,3)
  gl.view=[2,2,1,1] // simulate a missed state change
  gl.getParameter(gl.VIEWPORT)
  f.begin()
  assert.equal(gl.getParameter(gl.VIEWPORT)[0],2)
  assert.equal(f.reads,5)
  assert.equal(e.state.mismatches,1)
  assert.equal(e.state.hits,3)
})

test('a lost context cannot be hidden by the cache and critical nulls retain evidence',()=>{
  const f=fixture(true),{gl,e}=f
  f.warm()
  f.begin()
  gl.dead=true
  assert.equal(gl.getParameter(gl.VIEWPORT),null)
  gl.getError()
  f.events.error({message:'null r[0]',filename:'app.js',lineno:1,colno:740,error:new Error('lost')})
  f.events.webglcontextlost({statusMessage:'reset'})
  assert.equal(e.state.hits,0)
  assert.equal(e.nulls[0].lost,true)
  assert.match(e.nulls[0].stack,/Error/)
  assert.equal(e.errors.find(s=>s.kind==='error').column,740)
  assert.equal(e.errors.at(-1).kind,'webglcontextlost')
})
