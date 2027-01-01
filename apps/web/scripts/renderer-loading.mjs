// Pair with renderer-fixture.mjs --stages. Record CPU submissions under
// the launch cover and stop at the first unlocked picture. Use the moving
// flight probe for film, terrain and GPU evidence after control passes.
import { webGPUArgs } from './gpu-observer.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { machine, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'
import { observeLaunch } from './renderer-launch.mjs'
const s={type:'string'}
const {values,positionals}=parseArgs({allowPositionals:true,options:{dist:s,out:s,width:s,height:s,timeout:s,stalls:{type:'boolean'}}})
const width=+(values.width||1280),height=+(values.height||720),timeout=+(values.timeout||180000)
for(const n of [width,height,timeout])assert(Number.isSafeInteger(n)&&n>0)
assert(values.dist&&values.out&&positionals.length)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(values.dist)},preview:{host:'127.0.0.1',port:0}})
const run={width,height,source:values.dist,results:[]}
let browser
try{
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:webGPUArgs()})
  run.host=machine(browser)
  for(const flight of positionals){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    try{
      await watchRenderer(page,e=>{if(errors.length<20)errors.push(String(e).slice(0,500))})
      await page.addInitScript(observeLaunch,!!values.stalls)
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+flight,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>window.times?.firstControl||document.querySelector('.fault'),null,{timeout})
    }catch(e){
      errors.push(e.message)
    }finally{
      const p=await page.evaluate(()=>window.times).catch(()=>undefined)
      const gpu=await rendererDevice(page,errors)
      if(p?.firstControl?.backend!=='webgpu')errors.push('Expected WebGPU flight instrument')
      if(!p?.firstControl||!p.stages.length||errors.length)process.exitCode=1
      const stages=p?.stages?.map(q=>[q.total,q.id,q.start,q.built,q.check,q.show,Math.round(q.cpu),Math.round(q.longest),q.steps])
      console.log(flight,JSON.stringify(p?.marks),'Errors',errors.length,errors[0]??'')
      console.log('total/id/start/built/check/show/cpu/longest/slices',JSON.stringify(stages))
      const frames=p?.frames.slice().sort((a,b)=>b.dt-a.dt)
      console.log('five longest startup submissions [time,interval,cpu,mesh count]',JSON.stringify(frames?.slice(0,5).map(f=>[Math.round(f.t),Math.round(f.dt),Math.round(f.cpu),f.meshes])))
      run.results.push({flight,...p,gpu,errors})
      writeFileSync(values.out,JSON.stringify(run,null,2)+'\n')
      await page.close()
    }
  }
}finally{await browser?.close(); await server.close()}
