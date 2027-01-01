// Estimate marginal GPU work on a paused, settled scene. This intentionally
// repeats a pass, so these are not frame-rate measurements. Interleave the
// unmodified draw to catch drift. Do not capture or read pixels during a run.
import { webGPUArgs } from './gpu-observer.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { flightTimer } from './flight-paths.mjs'
import { machine, pairedCosts, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'
const s={type:'string'}
const {values,positionals}=parseArgs({allowPositionals:true,options:{dist:s,out:s,width:s,height:s,rounds:s,frames:s,passes:s,repeats:s}})
const width=+(values.width||1280),height=+(values.height||720)
const rounds=+(values.rounds||2),frames=+(values.frames||24),repeats=+(values.repeats||9)
const names=(values.passes||'trace,soak,gather,smooth,shade,resolve,shrink,grow').split(',')
assert(values.dist&&values.out&&positionals.length,'Supply --dist, --out and at least one flight')
assert(names.every(name=>/^[a-zA-Z]+$/.test(name)&&name!=='control'),'Use named light stages')
for(const n of [width,height,rounds,frames,repeats])assert(Number.isSafeInteger(n)&&n>0)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(values.dist)},preview:{host:'127.0.0.1',port:0}})
const run={width,height,rounds,frames,repeats,source:values.dist,results:[]}
const queue=[]
for(let i=0;i<rounds;i++){
  queue.push('')
  const order=i%2?names.toReversed():names
  for(const [j,p] of order.entries()){queue.push(p);if(j%3===2||j===order.length-1)queue.push('')}
}
function observe({frames,repeats,queue},timer){
  let stable=0,previous=0,since=0,draw=0,index=-1,readyAt
  const intervals=[],results=[],cpu=[],measurements=[]
  let gpu,hits=0
  const report=globalThis.__costTimer={}
  globalThis.__repeatFlightStage=(name,count)=>{
    if(name!==queue[index]||count!==repeats)throw Error('Unexpected repeated stage '+name)
    hits++
  }
  globalThis.__beforeFlightFrame=()=>{
    since=performance.now()
    hits=0
    if(index>=0&&draw>=6)gpu?.begin()
  }
  globalThis.__afterFlightFrame=({canvas,lumen,planetScene,describe,scene})=>{
    const now=performance.now()
    const c=canvas.dataset,tiles=planetScene?.auditTiles
    if(index<0){
      if(!planetScene?.whole||!lumen.web.ready||lumen.sunPlane&&!lumen.mapped||!lumen.frame.sky?.isReady()||planetScene?.auditRubble?.waiting||
        tiles&&(!(tiles.settled??(!tiles.stale&&!tiles.waiting&&!tiles.wanted))||tiles.moving)||c.state!=='ready') {stable=0;return}
      if(++stable<72)return
      readyAt=now
      index=0
      gpu=timer(scene.getEngine(),report)
      globalThis.__ready={...describe(),timeMs:readyAt}
    }else if(++draw>6){
      const sample={hits}
      gpu?.end(sample)
      measurements.push(sample)
      intervals.push(now-previous);cpu.push(now-since)
      if(lumen.targets.w!==globalThis.__ready.render[0]||lumen.targets.h!==globalThis.__ready.render[1])
        throw Error('Resolution changed within a sample. Use renderer-fixture.mjs --native')
      if(intervals.length===frames){
        results.push({pass:queue[index]||'control',intervals:intervals.splice(0),cpu:cpu.splice(0),
          activeFrames:measurements.filter(x=>x.hits).length,measurements:measurements.splice(0),
          size:[lumen.targets.w,lumen.targets.h],age:now-readyAt})
        index++
        draw=0
        if(index===queue.length){
          globalThis.__holdFlight=true
          Promise.resolve(gpu?.close()).then(()=>{
            for(const r of results){
              r.gpuMs=r.measurements.map(x=>x.gpuMs??null)
              r.activations=r.measurements.map(x=>x.hits)
              delete r.measurements
            }
            globalThis.__received=results
          })
          return
        }
      }
    }
    lumen.extra.stage=queue[index]
    lumen.extra.times=repeats
    previous=now
  }
}
function average(a){return a.reduce((x,y)=>x+y,0)/a.length}
const clean=a=>average(a.toSorted((x,y)=>x-y).slice(Math.floor(a.length*.1),Math.ceil(a.length*.9)))
let browser
try{
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:webGPUArgs()})
  run.host=machine(browser)
  for(const flight of positionals){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    try{
      await watchRenderer(page,e=>{if(errors.length<20)errors.push(String(e).slice(0,500))})
      await page.addInitScript({content:'('+observe.toString()+')('+JSON.stringify({queue,frames,repeats})+','+flightTimer.toString()+')'})
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+flight,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>!!window.__ready,null,{timeout:180000})
      const settled=await page.evaluate(()=>window.__ready)
      console.log('Settled',flight,settled.timeMs,settled.render,settled.triangles)
      await page.waitForFunction(()=>!!window.__received,null,{timeout:210000})
      const series=await page.evaluate(()=>window.__received)
      const timer=await page.evaluate(()=>window.__costTimer)
      const gpu=await rendererDevice(page,errors)
      assert.equal(settled.backend,'webgpu')
      assert.deepEqual(errors,[])
      for(const r of series)assert.deepEqual(r.size,settled.render)
      const costs=pairedCosts(series,repeats)
      const gpuCosts=timer.supported?pairedCosts(series,repeats,'gpuMs'):undefined
      // A missing conditional path is "not measured", never a cheap result.
      if(!series.some(r=>r.activeFrames))throw Error('No repeated stage observed. Use an active stage on a current renderer fixture.')
      console.log(flight,JSON.stringify(costs),'cpu',clean(series.filter(r=>r.pass==='control').flatMap(r=>r.cpu)).toFixed(2))
      run.results.push({flight,settled,series,costs,gpuCosts,timer,gpu,
        units:'ms per complete pass chain or control frame. costs use wall intervals, gpuCosts require timestamps. null = unmeasured.'})
    }catch(e){
      console.error(flight,e.message,errors.slice(0,3))
      const gpu=await rendererDevice(page,errors)
      run.results.push({flight,failed:e.message,errors,gpu})
      process.exitCode=1
    }finally{
      writeFileSync(values.out,JSON.stringify(run,null,2)+'\n')
      await page.close()
    }
  }
}finally{await browser?.close();await server.close()}
