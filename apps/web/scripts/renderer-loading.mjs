// Pair with renderer-fixture.mjs --stages. Each sample is an actual
// delivered frame. The paused pilot never advances the clock or camera.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const s={type:'string'}
const {values,positionals}=parseArgs({allowPositionals:true,options:{dist:s,out:s,width:s,height:s,timeout:s,stalls:{type:'boolean'}}})
const width=+(values.width||1280),height=+(values.height||720),timeout=+(values.timeout||180000)
for(const n of [width,height,timeout])assert(Number.isSafeInteger(n)&&n>0)
assert(values.dist&&values.out&&positionals.length)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(values.dist)},preview:{host:'127.0.0.1',port:0}})
const run={width,height,source:values.dist,results:[]}
function observe(stalls){
  const p=window.times={events:[],frames:[],marks:{},stages:[]}
  window.__buildStep=e=>{
    p.events.push(e)
    let stage=p.stages.find(s=>s.total===e.total&&s.id===e.id)
    if(!stage)p.stages.push(stage={total:e.total,id:e.id,cpu:0,longest:0,steps:0})
    if(e.event!=='slice')stage[e.event]??=Math.round(e.now)
    if(e.delta>0){
      stage.cpu+=e.delta
      stage.longest=Math.max(stage.longest,e.delta)
      stage.steps++
    }
  }
  // Optional instrumentation for an already instrumented build. Keep
  // actual nested costs so a blocking WebGL upload can be distinguished
  // from a builder or the entire frame it held up.
  function track(scene, lumen) {
    const e = scene.getEngine()
    p.stalls=[]
    p.geometry={allocations:0,wholeBytes:0,patches:0,patchBytes:0}
    for(const [tag, target, methods] of [
      ['scene',scene,['render','_evaluateActiveMeshes','_renderForCamera','_renderTargets']],
      ['rays',lumen.web,['update','install','pack','send','refreshMovers']],
      ['light',lumen,['prepare','render','update','prepass','compose','finish','bind']],
      ['engine',e,['createEffect','createShaderProgram','createRawTexture','updateRawTexture',
        'createVertexBuffer','createIndexBuffer','updateDynamicVertexBuffer','_compileRawShader','_finalizePipelineContext']],
      ['gl',e._gl,['clientWaitSync','getShaderParameter','getProgramParameter','readPixels',
        'texImage2D','texStorage2D','texSubImage2D','bufferData','fenceSync','finish','flush']],
    ]){
      for(const name of methods){
        const run=target?.[name]
        if(typeof run!=='function') continue
        target[name]=function(...args){
          const start=performance.now()
          const original=tag==='rays'&&name==='pack'?this.texture:null
          if(tag==='rays'&&name==='send'){
            const [offset,length]=args, width=this.texture.getSize().width
            const rows=Math.ceil((offset+length)/width)-Math.floor(offset/width)
            p.geometry.patches++
            p.geometry.patchBytes+=16*(rows===1?length:width*rows)
          }
          try{return run.apply(this,args)}
          finally{
            const t=performance.now(),elapsed=t-start
            if(tag==='rays'&&name==='pack'&&original!==this.texture){
              p.geometry.allocations++
              p.geometry.wholeBytes+=this.data.byteLength
            }
            if(elapsed>=5)p.stalls.push({t,elapsed,source:tag+'.'+name,at:p.frames.length})
          }
        }
      }
    }
  }
  let previous,begin,prior=0,good=0
  window.__beforeFlightFrame=()=>{begin=performance.now()}
  window.__afterFlightFrame=({canvas,lumen,planetScene,scene,describe})=>{
    const t=performance.now(),g=planetScene?.auditTiles,c=canvas.dataset
    const f={t,dt:previous?t-previous:0,cpu:t-begin,draws:scene.getEngine()._drawCalls.current-prior,meshes:scene.meshes.length,active:scene.getActiveMeshes().length,triangles:lumen.web.triangles}
    prior+=f.draws
    previous=t
    if(stalls&&!p.stalls)track(scene,lumen)
    p.frames.push(f)
    const mark=(k,v)=>{if(v)p.marks[k]??=Math.round(t);return v}
    mark('covered',g?.covered)
    mark('focused',g?.focused)
    mark('port',planetScene?.auditPort)
    mark('retired',planetScene?.auditPort&&!planetScene?.auditSketch)
    const ready=mark('ready',c.state==='ready')
    const whole=mark('whole',planetScene?.whole)
    const terrain=mark('terrain',g?.settled&&!g.moving&&!g.waiting)
    const shadows=mark('shadows',planetScene?.auditPort&&lumen.web.ready&&(!lumen.sunPlane||lumen.mapped))
    const settled=ready&&whole&&terrain&&(!planetScene?.auditPort||shadows)
    if(settled)good++;else good=0
    if(good===48){
      p.fullyDrawn=describe()
      window.__holdFlight=true
    }
  }
}
let browser
try{
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
  for(const flight of positionals){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop/i.test(m.text()))errors.push(m.text().slice(0,340))})
    try{
      await page.addInitScript(observe,!!values.stalls)
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+flight,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>window.times?.fullyDrawn||document.querySelector('.fault'),null,{timeout})
    }catch(e){
      errors.push(e.message)
    }finally{
      const p=await page.evaluate(()=>window.times).catch(()=>undefined)
      if(!p?.fullyDrawn||!p.stages.length||errors.length)process.exitCode=1
      const stages=p?.stages?.map(q=>[q.total,q.id,q.start,q.built,q.check,q.show,Math.round(q.cpu),Math.round(q.longest),q.steps])
      console.log(flight,JSON.stringify(p?.marks),'Errors',errors.length,errors[0]??'')
      console.log('total/id/start/built/check/show/cpu/longest/slices',JSON.stringify(stages))
      const frames=p?.frames.filter(x=>x.t>=p.marks.ready).sort((a,b)=>b.dt-a.dt)
      console.log('five longest frames [time,interval,cpu,mesh count]',JSON.stringify(frames?.slice(0,5).map(f=>[Math.round(f.t),Math.round(f.dt),Math.round(f.cpu),f.meshes])))
      run.results.push({flight,...p,errors})
      writeFileSync(values.out,JSON.stringify(run,null,2)+'\n')
      await page.close()
    }
  }
}finally{await browser?.close(); await server.close()}
