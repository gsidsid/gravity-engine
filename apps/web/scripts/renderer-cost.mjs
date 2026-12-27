// Estimate marginal GPU work on a paused, settled scene. This intentionally
// repeats a pass, so these are not frame-rate measurements. Interleave the
// unmodified draw to catch drift. Do not capture or read pixels during a run.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const s={type:'string'}
const {values,positionals}=parseArgs({allowPositionals:true,options:{dist:s,out:s,width:s,height:s,rounds:s,frames:s,passes:s,repeats:s}})
const width=+(values.width||1280),height=+(values.height||720)
const rounds=+(values.rounds||2),frames=+(values.frames||24),repeats=+(values.repeats||9)
const names=(values.passes||'trace,soak,gather,smooth,shade,resolve,shrink,grow').split(',')
for(const n of [width,height,rounds,frames,repeats])assert(Number.isSafeInteger(n)&&n>0)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(values.dist)},preview:{host:'127.0.0.1',port:0}})
const run={width,height,rounds,frames,repeats,source:values.dist,results:[]}
const queue=[]
for(let i=0;i<rounds;i++){
  queue.push('')
  const order=i%2?names.toReversed():names
  for(const [j,p] of order.entries()){queue.push(p);if(j%3===2||j===order.length-1)queue.push('')}
}
function observe({frames,repeats,queue}){
  let stable=0,previous=0,since=0,draw=0,index=-1,readyAt
  const intervals=[],results=[],cpu=[]
  globalThis.__beforeFlightFrame=()=>{since=performance.now()}
  globalThis.__afterFlightFrame=({canvas,lumen,planetScene,describe})=>{
    const now=performance.now()
    const c=canvas.dataset,tiles=planetScene?.auditTiles
    if(index<0){
      if(!planetScene?.whole||!lumen.web.ready||lumen.sunPlane&&!lumen.mapped||!lumen.frame.sky?.isReady()||planetScene?.auditRubble?.waiting||
        tiles&&(!(tiles.settled??(!tiles.stale&&!tiles.waiting&&!tiles.wanted))||tiles.moving)||c.state!=='ready') {stable=0;return}
      if(++stable<72)return
      readyAt=now
      index=0
      globalThis.__ready={...describe(),timeMs:readyAt}
    }else if(++draw>6){
      intervals.push(now-previous);cpu.push(now-since)
      if(intervals.length===frames){
        results.push({pass:queue[index]||'control',intervals:intervals.splice(0),cpu:cpu.splice(0),size:[lumen.targets.w,lumen.targets.h],age:now-readyAt})
        index++
        draw=0
        if(index===queue.length){globalThis.__received=results;globalThis.__holdFlight=true;return}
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
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER||'chromium',args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
  for(const flight of positionals){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop/i.test(m.text()))errors.push(m.text().slice(0,340))})
    try{
      await page.addInitScript(observe,{queue,frames,repeats})
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+flight,{waitUntil:'domcontentloaded'})
      await page.waitForFunction(()=>!!window.__ready,null,{timeout:180000})
      const settled=await page.evaluate(()=>window.__ready)
      console.log('Settled',flight,settled.timeMs,settled.render,settled.triangles)
      await page.waitForFunction(()=>!!window.__received,null,{timeout:210000})
      const series=await page.evaluate(()=>window.__received)
      assert.deepEqual(errors,[])
      for(const r of series)assert.deepEqual(r.size,settled.render)
      const costs={}
      for(const [j,r] of series.entries()){
        const a=series.slice(0,j+1).findLast(x=>x.pass==='control'),b=series.slice(j).find(x=>x.pass==='control')
        const reference=(clean(a.intervals)+clean(b.intervals))*.5
        ;(costs[r.pass]??=[]).push(r.pass==='control'?+reference.toFixed(2):+((clean(r.intervals)-reference)/repeats).toFixed(2))
      }
      console.log(flight,JSON.stringify(costs),'cpu',clean(series.filter(r=>r.pass==='control').flatMap(r=>r.cpu)).toFixed(2))
      run.results.push({flight,settled,series,costs})
    }catch(e){
      console.error(flight,e.message,errors.slice(0,3))
      run.results.push({flight,failed:e.message,errors})
      process.exitCode=1
    }finally{
      writeFileSync(values.out,JSON.stringify(run,null,2)+'\n')
      await page.close()
    }
  }
}finally{await browser?.close();await server.close()}
