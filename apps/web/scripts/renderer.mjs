// Run from apps/web against a production build. One fresh context per flight.
// Time the WebGPU submissions that target the game canvas. Keep RAF as a separate diagnostic.
import { webGPUArgs } from './gpu-observer.mjs'
import { cameraFilm } from './flight-camera.mjs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { parseArgs } from 'node:util'
import { loadavg } from 'node:os'
import { cpuBusy, cpuMeter, cpuWindow, machine, observeCanvas, rendererDevice, watchRenderer } from './renderer-webgpu.mjs'
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
import sharp from 'sharp'

const s = { type: 'string' }, flag = { type: 'boolean' }
const { values: opt, positionals } = parseArgs({ allowPositionals: true, options: {
  dist:s, out:s, compare:s, width:s, height:s, frames:s, rounds:s, ms:s, warm:s, capture:flag, inspect:flag, reload:flag, cameras:flag,
} })
assert(!opt.cameras || (opt.capture && !opt.inspect && !opt.reload), 'Use --cameras with --capture and a renderer fixture')
const width = Number(opt.width ?? 1920), height = Number(opt.height ?? 1080)
const rounds = Number(opt.rounds ?? 1), duration = Number(opt.ms ?? 5000), warm = Number(opt.warm ?? 2100)
for (const v of [width,height,rounds,duration,warm]) assert(Number.isInteger(v) && v>0)
const out = resolve(opt.out ?? 'artifacts/renderer')
mkdirSync(out,{recursive:true})
const flights = positionals.length ? positionals : ['badlands','ice','forest','snowport&stand=F1','dustport&stand=C4','ocean']
const servers = [], results = []
const builds = []
async function serve(label, dir) {
  const outDir = resolve(dir)
  const server = await preview({configFile:false,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
  servers.push(server)
  const assets = readdirSync(join(outDir,'assets')).filter(name=>/^(flight\.worker-|sandbox-|landscape\.worker-)|\.wasm$/.test(name))
  builds.push({label,assets,url:'http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='})
}
const report={width,height,duration,warm,rounds,builds,results}
function save(){ writeFileSync(join(out,'measurements.json'),JSON.stringify(report,null,2)+'\n') }
function observe(){
  const times = {}, spans = []
  window.loading = {times,spans,submissions:[]}
  let last = 0
  function update(now) {
    const canvas = document.querySelector('#space')
    if (last && !times.whole) spans.push(+(now-last).toFixed(2))
    last = now
    if (canvas) {
      const d = canvas.dataset
      times.canvas ??= Math.round(now)
      if (d.state === 'ready') times.ready ??= Math.round(now)
      if (d.scenery === 'whole' && times.whole == null) {
        times.whole = Math.round(now)
        const frames = window.__canvasFrames ?? []
        window.loading.submissions = frames.slice(1).map(({t},i) => t-frames[i].t)
      }
      if (d.detail === 'true') times.detail ??= Math.round(now)
      if (d.terrain === 'focused' || d.terrain === 'settled') times.focused ??= Math.round(now)
      if (d.terrain === 'settled') times.terrain ??= Math.round(now)
      if (d.shadows === 'ready') times.shadows ??= Math.round(now)
      if (times.ready && (!d.scenery || times.whole) &&
          (!d.terrain || d.terrain === 'inactive' || times.terrain) && (!d.shadows || times.shadows)) return
    }
    requestAnimationFrame(update)
  }
  requestAnimationFrame(update)
}
// The expanded maneuver chart is a visible 2D canvas. radar.draw sets
// data-relief after each completed full plot. Count one notification per
// drawing turn, independently of requestAnimationFrame and GPU submissions.
function watchPlot() {
  const chart = document.querySelector('#radar[data-focus]')
  const host = document.querySelector('#space').parentElement
  if (!host.hasAttribute('data-direct-plot') || !chart?.width || !chart.height)
    throw Error('Maneuver chart did not take over the display')
  const frames = window.__plotFrames = []
  const observer = new MutationObserver(records => {
    if (records.some(r => r.attributeName === 'data-relief')) frames.push(performance.now())
  })
  observer.observe(chart, { attributes: true, attributeFilter: ['data-relief'] })
}
function sample(ms) {
  const canvas = document.querySelector('#space'), root = document.querySelector('main')
  const sizes={}, callbacks=[], frames=window.__canvasFrames
  if (!frames) throw Error('WebGPU submission observer missing')
  const plot = window.__plotFrames
  const radar = plot && document.querySelector('#radar')
  let chartStart, interrupted = false
  let start, last, begin, offset, pulse
  const ticks=[], tasks=[]
  // Browser presentation can stop while JS is still servicing timers.
  // Store raw time intervals on the same monotonic clock as submissions.
  const long = PerformanceObserver.supportedEntryTypes.includes('longtask')
  const record = entries => { for (const e of entries) tasks.push([e.startTime,e.duration]) }
  const observer = long && new PerformanceObserver(list => record(list.getEntries()))
  return new Promise(done=>{
    function measure() {
      const t=performance.now()
      if (start==null) {
        begin=Number(root.dataset.clock)
        start=last=t
        offset=frames.length
        chartStart=plot?.length
        if (long) observer.observe({type:'longtask'})
        pulse=setInterval(()=>ticks.push(performance.now()),75)
      } else {
        callbacks.push(t-last)
        last=t
      }
      if (plot && (!canvas.parentElement.hasAttribute('data-direct-plot') ||
        !radar.isConnected || !radar.hasAttribute('data-focus') || !radar.width || !radar.height)) interrupted=true
      if (t-start<ms) return requestAnimationFrame(measure)
      clearInterval(pulse)
      if (long) {
        record(observer.takeRecords())
        observer.disconnect()
      }
      const pictures=frames.slice(offset)
      for(const {size} of pictures) sizes[size]=(sizes[size]??0)+1
      const intervals=pictures.slice(1).map(({t},i)=>t-pictures[i].t)
      done({intervals,callbacks,start,origin:performance.timeOrigin,firstSubmission:pictures[0]?.t,ticks,tasks:long?tasks:null,
        plot:plot && { completed:plot.slice(chartStart), interrupted, size:[radar.width,radar.height] },
        submitted:pictures.length,sizes,begin,end:Number(root.dataset.clock),
        status:root.dataset.status,elapsed:t-start,setup:canvas.dataset.graphics})
    }
    requestAnimationFrame(measure)
  })
}
function summary(values) {
  if (!values.length) return {}
  const ordered=values.toSorted((a,b)=>a-b)
  const q=f=>ordered[Math.ceil(f*ordered.length)-1]
  return {fps:+(1000*values.length/values.reduce((a,b)=>a+b,0)).toFixed(2),p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),over50:values.filter(n=>n>50).length}
}
// A near-black tile with a much brighter perimeter is suspicious. Keep images for
// visual review; silhouettes and painted markings can also trigger this detector.
async function inspect(buffer) {
  const {data,info}=await sharp(buffer).removeAlpha().greyscale().raw().toBuffer({resolveWithObject:true})
  const {width:w,height:h}=info
  let black=0,tiles=0,light=0
  const boxes=[]
  for(let i=0;i<data.length;i++){ black+=Number(data[i]<5);light+=data[i] }
  for(let y=6;y<h-10;y+=2)for(let x=6;x<w-10;x+=2){
    const k=y*w+x
    if(data[k]>6||data[k+1]>6||data[k+w]>6||data[k+w+1]>6)continue
    if(Math.min(data[k-5],data[k+6],data[k-w*5],data[k+w*6])>38){
      tiles++
      if(boxes.length<16)boxes.push([x,y])
    }
  }
  return {mean:+(light/data.length).toFixed(2),black,tiles,boxes}
}
let browser
async function run(build, flight, round) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  page.setDefaultTimeout(480000)
  const errors=[]
  const key=[build.label,flight.replace(/[^\w-]+/g,'_'),round].join('-')
  const result={key,flight,round,build:build.label,errors,load:loadavg(),pictures:{}}
  const plot=new URLSearchParams(flight).get('camera')==='maneuver'&&!opt.cameras
  results.push(result)
  let signal
  const failed=new Promise(done=>signal=done)
  const error=e=>{if(errors.length<12)errors.push(String(e).slice(0,1100));signal(new Error(errors[0]))}
  async function until(check){
    const success=await Promise.race([page.waitForFunction(check),failed])
    if(success instanceof Error)throw success
  }
  async function capture(what) {
    const path=join(out,key+'-'+what+'.png')
    const buf=await page.screenshot({path})
    const stats=await inspect(buf)
    result.pictures[what]=stats
    assert(stats.mean>3,'Nearly black output')
  }
  try{
    await watchRenderer(page,error)
    await page.addInitScript(observeCanvas)
    await page.addInitScript(observe)
    if (!opt.capture) {
      const before=cpuMeter()
      await page.waitForTimeout(400)
      result.baselineCpuPercent=cpuBusy(before)
    }
    await page.goto(build.url+flight,{waitUntil:'domcontentloaded'})
    await until(()=>window.loading.times.ready)
    if(opt.capture){
      await page.mouse.move(1,1)
      if(!plot)await page.keyboard.press('KeyH')
      await capture('first')
    }
    const ready=()=>window.loading.times.ready&&(!document.querySelector('#space').dataset.scenery||window.loading.times.whole)
    await until(ready)
    result.loading=await page.evaluate(()=>window.loading)
    result.arrival=summary(result.loading.submissions)
    result.arrivalCallbacks=summary(result.loading.spans)
    console.log(key,'loading',result.loading.times)
    if(opt.reload){
      result.beforeReload=await rendererDevice(page,errors)
      assert.deepEqual(errors,[])
      await page.reload({waitUntil:'domcontentloaded'})
      await until(ready)
      result.reload=await page.evaluate(()=>window.loading.times)
    }
    if(plot){
      await until(()=>document.querySelector('#space').parentElement.hasAttribute('data-direct-plot'))
      await page.evaluate(watchPlot)
    }
    if(opt.frames){
      const n = Number(opt.frames)
      assert(Number.isSafeInteger(n)&&n>0,'Set a positive number of warm-up frames')
      const count = await page.evaluate(()=>(window.__plotFrames??window.__canvasFrames).length)
      await page.waitForFunction(end=>(window.__plotFrames??window.__canvasFrames).length>=end,count+n)
    }
    await page.waitForTimeout(warm)
    result.steady=await page.evaluate(()=>window.loading.times)
    result.start=await page.evaluate(()=>{
      const c=document.querySelector('#space'),m=document.querySelector('main').dataset
      return {gpu:window.__flightGPU?.devices.at(-1),output:[c.width,c.height],...c.dataset,mission:m.mission,status:m.status,clock:m.clock,stand:m.stand,seed:m.seed}
    })
    assert.equal(result.start.graphics,'webgpu')
    assert.equal(result.start.mission,flight.split('&')[0])
    if(opt.capture){
      await capture('settled')
      if(opt.cameras)result.camera=await cameraFilm(page,out,key)
      if(opt.inspect){
        const x=width*.49,y=height*.45
        await page.mouse.move(x,y)
        await page.mouse.down()
        for(let j=0;j<8;j++){
          await page.mouse.move(x+(j+1)*width*.032,y+height*.05*Math.sin(j),{steps:3})
          await capture('yaw'+j)
        }
        await page.mouse.up()
      }
      console.log(key,'views',result.start.lighting,result.pictures.settled)
    }else{
      if(flight.includes('stand='))await page.getByRole('button',{name:'Auto-land',exact:true}).click()
      else if(result.start.status==='Paused')await page.keyboard.press('KeyP')
      await until(()=>Number(document.querySelector('main').dataset.clock)>.5)
      // Sample in Node so a browser stall stays inside the observed interval.
      const counters=[]
      const meter=setInterval(()=>counters.push({ms:Date.now(),v:cpuMeter()}),250)
      try {
        result.sample=await page.evaluate(sample,duration)
      } finally {
        clearInterval(meter)
      }
      const {origin,start,elapsed}=result.sample
      Object.assign(result,cpuWindow(counters,origin,start,start+elapsed))
      const {submitted,intervals,callbacks}=result.sample
      assert.equal(result.sample.setup,'webgpu')
      if(plot){
        const {completed,interrupted}=result.sample.plot
        assert(!interrupted&&completed.length>=2,'Insufficient direct chart redraws')
        assert.equal(submitted,0,'WebGPU drew underneath the direct maneuver chart')
        result.chart={redraws:completed.length,hz:1000*completed.length/result.sample.elapsed,
          metric:'completed maneuver chart draws per wall second'}
      }else{
        assert(submitted>=2,'Insufficient submitted WebGPU game frames')
        result.frames={...summary(intervals),fps:+(1000*submitted/result.sample.elapsed).toFixed(2),
          metric:'submitted flight canvas images per wall second'}
      }
      result.animationCallbacks=summary(callbacks)
      const {begin,end}=result.sample
      result.clockRate=+((end-begin)*1000/elapsed).toFixed(3)
      console.log(key,result.chart??result.frames,result.sample.sizes,'clock',result.clockRate)
      assert(end>begin,'Simulation did not advance')
      assert.notEqual(result.sample.status,'Ended','Flight ended before sample finished')
    }
    result.gpu=await rendererDevice(page,errors)
    assert.deepEqual(errors,[])
  }catch(e){
    result.gpu??=await rendererDevice(page,errors)
    result.failure=String(e).slice(0,900)
    console.error(key,result.failure)
    await page.screenshot({path:join(out,key+'-failure.png'),timeout:5000}).catch(()=>{})
    process.exitCode=1
  }finally{
    save()
    await page.close()
  }
}
try{
  if(opt.compare)await serve('base',opt.compare)
  await serve('current',opt.dist??'dist')
  const args=webGPUArgs()
  browser=await chromium.launch({headless:!process.env.GRAVITY_HEADED,channel:process.env.GRAVITY_BROWSER,args})
  report.browser=browser.version()
  report.host=machine(browser)
  for(let i=1;i<=rounds;i++)for(const flight of flights)
    for(const build of i%2?builds:builds.toReversed())await run(build,flight,i)
}finally{
  await browser?.close()
  await Promise.all(servers.map(server=>server.close()))
}
