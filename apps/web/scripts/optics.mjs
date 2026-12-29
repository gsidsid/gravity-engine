// From apps/web, run node scripts/optics.mjs [--compare /path/to/old/dist]
// [--gallery] [--check] [--rounds 3] [--floor 40] [spaceport 'snowport&stand=F1'].
// Build in scratch space. Reuse the installed worker, never repack it here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { arch, availableParallelism, cpus, platform, totalmem } from 'node:os'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import sharp from 'sharp'
import { build, preview } from 'vite'

const root=fileURLToPath(new URL('../',import.meta.url))
const string={type:'string'},bool={type:'boolean'}
const {values:opt,positionals}=parseArgs({allowPositionals:true,options:{
  width:string,height:string,dpr:string,out:string,dist:string,compare:string,
  rounds:string,warm:string,duration:string,floor:string,gallery:bool,check:bool,land:bool,service:bool,photos:bool,
}})
const viewport={width:Number(opt.width??1920),height:Number(opt.height??1080)}
const dpr=Number(opt.dpr??1)
const rounds=Number(opt.rounds??1),warm=Number(opt.warm??2400),duration=Number(opt.duration??5000)
if(opt.floor!==undefined)assert.ok(Number.isFinite(+opt.floor)&&+opt.floor>0)
for (const n of [rounds,warm,duration,...Object.values(viewport)])
  assert.ok(Number.isSafeInteger(n)&&n>0)
assert.ok(dpr>0&&dpr<=4)
const scratch=resolve(root,'../../.local/optics')
mkdirSync(scratch,{recursive:true})
const out=opt.out?resolve(opt.out):mkdtempSync(join(scratch,'flight-'))
mkdirSync(out,{recursive:true})
console.log(out)
const dist=opt.dist?resolve(opt.dist):mkdtempSync(join(out,'dist-'))
const baseline=opt.compare&&resolve(opt.compare)
if(!opt.dist){
  process.chdir(root)
  await build({root,logLevel:'error',build:{outDir:dist}})
}
const flights=positionals.length?positionals:['spaceport','snowport&stand=F1','dustport&stand=C4']
const report={viewport,dpr,rounds,warm,duration,builds:{},runs:[],checks:[],
  machine:{platform:platform(),arch:arch(),cpu:cpus()[0]?.model,logicalCPUs:cpus().length,
    availableCPUs:availableParallelism(),memoryBytes:totalmem()}}
const save=()=>writeFileSync(join(out,'flights.json'),JSON.stringify(report,null,2)+'\n')
const servers=[]
async function serve(label,directory){
  const assets=join(directory,'assets')
  const files=readdirSync(assets).filter(n=>/\.wasm$|^(sandbox|flight\.worker)-.*\.js$/.test(n))
  report.builds[label]=Object.fromEntries(files.map(n=>[n,createHash('sha256').update(readFileSync(join(assets,n))).digest('hex')]))
  const server=await preview({root,configFile:false,logLevel:'error',build:{outDir:directory},preview:{host:'127.0.0.1',port:0,strictPort:false}})
  servers.push(server)
  return {label,url:'http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='}
}

// The browser can keep delivering RAF callbacks while Babylon waits for
// a free frame slot. Count only callbacks with a new swap-chain texture
// for the flight canvas, without reading any pixels in the timed section.
function observeFlight(mode){
  if(mode==='unsupported'){
    Object.defineProperty(navigator,'gpu',{value:undefined})
    return
  }
  if(!navigator.gpu)return
  const observation=window.__optics={frames:0,devices:[]}
  let previous
  const get=GPUCanvasContext.prototype.getCurrentTexture
  GPUCanvasContext.prototype.getCurrentTexture=function(){
    const result=get.call(this)
    if(this.canvas.id==='space'&&result!==previous){
      previous=result
      observation.frames++
    }
    return result
  }
  const request=GPUAdapter.prototype.requestDevice
  GPUAdapter.prototype.requestDevice=async function(...args){
    const device=await request.apply(this,args)
    const {vendor,architecture,description,isFallbackAdapter}=device.adapterInfo
    observation.devices.push({vendor,architecture,description,software:isFallbackAdapter,
      features:[...device.features],browserCPUs:navigator.hardwareConcurrency})
    device.addEventListener('uncapturederror',event=>console.error('GPUValidationError',event.error.message))
    if(mode==='restore'&&observation.devices.length===1){
      // Native destroy() is the only portable, isolated way to lose a test
      // device. Inject the unexpected reason only for this one loss, since
      // flight deliberately ignores teardown of a disposed scene.
      let intentional=false
      observation.lose=()=>{intentional=true;device.destroy()}
      const loss=device.lost.then(info=>{
        if(!intentional)return info
        observation.lost=true
        return {reason:'unknown',message:'Optics test interrupted the device'}
      })
      Object.defineProperty(device,'lost',{value:loss})
    }else device.lost.then(info=>{
      if(info.reason!=='destroyed')console.error('Device lost',info.message)
    })
    return device
  }
}

async function sample({ms,service=false}){
  const canvas=document.querySelector('#space'),state=document.querySelector('main').dataset
  let frame=window.__optics.frames,callbacks=0,waiting=performance.now()
  const tick=()=>new Promise((resolve,reject)=>{
    function presented(time){
      callbacks++
      if(frame!==window.__optics.frames){
        frame=window.__optics.frames
        waiting=time
        resolve(time)
      }else if(time-waiting>10000)reject(Error('No flight canvas draws for ten seconds'))
      else requestAnimationFrame(presented)
    }
    requestAnimationFrame(presented)
  })
  const sizes={},intervals=[],seconds=[],slow=[]
  const start=await tick()
  const begin=Number(state.clock),clearance=Number(state.clearance)
  let last=start,clock=begin,updates=0
  // The simulation stops at touchdown. The lift, shutters and the
  // atmosphere keep moving on a separate clock while the ship is serviced.
  const running=service
    ?()=>document.querySelector('.arrival-controls [data-phase]')?.dataset.phase!=='Secured'
    :()=>state.status!=='Ended'&&state.status!=='Paused'
  while(last-start<ms && running()){
    const now=await tick()
    intervals.push(+(now-last).toFixed(2))
    // Attribute each complete present to a wall-clock second. Empty
    // seconds count, and the final partial second is omitted below.
    const bin=Math.max(0,Math.ceil((now-start)/1000)-1)
    while(seconds.length<=bin)seconds.push(0)
    seconds[bin]++
    const size=canvas.dataset.renderSize??canvas.width+'x'+canvas.height
    sizes[size]=(sizes[size]??0)+1
    if(now-last>=70&&slow.length<64){
      slow.push({at:Math.round(now-start),ms:Math.round(now-last),size,
        clock:Number(state.clock),clearance:Number(state.clearance),detail:canvas.dataset.detail})
    }
    if(Number(state.clock)>clock)updates++
    clock=Number(state.clock)
    last=now
  }
  const sorted=intervals.toSorted((a,b)=>a-b)
  const p=q=>sorted[Math.ceil(q*sorted.length)-1]
  seconds.length=Math.floor((last-start)/1000)
  return {fps:+(1000*intervals.length/(last-start)).toFixed(2),p50:p(.5),p95:p(.95),p99:p(.99),max:p(1),
    clockRatio:service?null:+((clock-begin)*1000/(last-start)).toFixed(3),
    below40:seconds.filter(n=>n<40).length,over50ms:intervals.filter(ms=>ms>50).length,
    elapsed:Math.round(last-start),count:intervals.length,callbacks,updates,begin,end:clock,clearance,
    finalClearance:Number(state.clearance),status:state.status,approach:state.approach,sizes,seconds,slow,intervals}
}

let browser
async function run(build,flight,round,mode='flight'){
  const page=await browser.newPage({viewport,deviceScaleFactor:dpr,...(['sun','switch'].includes(mode)?{reducedMotion:'reduce'}:{})})
  page.setDefaultTimeout(90000)
  const errors=[]
  const id=[build.label,flight.replace(/[^a-zA-Z0-9-]/g,'-'),mode,round].join('-')
  const data={build:build.label,flight,round,mode,errors}
  if(mode==='flight')report.runs.push(data)
  else report.checks.push(data)
  let fail
  const failure=new Promise(resolve=>{fail=resolve})
  page.on('pageerror',e=>{errors.push(e.message.slice(0,500));fail(e)})
  page.on('console',m=>{
    if (/GPUValidationError|unhandled GLSL|must only be called from uniform|^line:\d+:|invalid (bind group|render pipeline)|Device lost|ERROR:/i.test(m.text())) {
      errors.unshift(m.text().slice(0,900))
      fail(new Error(m.text().slice(0,900)))
    } else if(errors.length<8&&m.type()==='error')
      errors.push(m.text().slice(0,500))
  })
  async function capture(suffix){
    const buf=await page.screenshot({path:join(out,id+suffix+'.jpg'),type:'jpeg',quality:96})
    const rgb=await sharp(buf).resize(64,48,{fit:'fill'}).removeAlpha().raw().toBuffer()
    assert.ok(rgb.filter(c=>c>12).length>rgb.length*.08,'blank output')
  }
  try {
    await page.addInitScript(observeFlight,mode)
    const t0=performance.now()
    await page.goto(build.url+flight)
    if(mode==='unsupported'){
      const problem=page.locator('.fault[role="alert"]')
      await problem.waitFor()
      data.message=await problem.innerText()
      assert.match(data.message,/WebGPU/i)
      assert.ok(await problem.getByRole('button',{name:'Reload'}).isVisible())
      assert.equal(await page.locator('#space[data-state=ready]').count(),0)
      assert.deepEqual(errors,[])
      console.log(id,'reported WebGPU unavailable')
      return
    }
    const ready=await Promise.race([page.waitForSelector('#space[data-state=ready]'),failure])
    if(ready instanceof Error)throw ready
    data.readyMs=Math.round(performance.now()-t0)
    if(/^(spaceport|snowport|dustport)\b/.test(flight)){
      // First terrain can precede the terminal by seconds. Include its
      // cost in the load report and keep it present for the whole flight.
      const complete=await Promise.race([page.waitForSelector('#space[data-scenery=whole]',{timeout:90000}),failure])
      if(complete instanceof Error)throw complete
      data.wholeMs=Math.round(performance.now()-t0)
    }
    await page.mouse.move(1,1)
    if(mode==='sun'){
      const x=viewport.width*.5,y=viewport.height*.5
      await page.mouse.move(x,y)
      await page.mouse.down()
      await page.mouse.move(x-122,y-25,{steps:3})
      await page.mouse.up()
    }
    await page.waitForTimeout(warm)
    data.start=await page.evaluate(()=>{
      const canvas=document.querySelector('#space')
      if(!window.__optics?.devices.length||!window.__optics.frames)throw Error('No WebGPU flight frames')
      const state=document.querySelector('main').dataset
      return {gpu:window.__optics.devices.at(-1),
        output:[canvas.width,canvas.height],...canvas.dataset,band:state.band,mission:state.mission,
        stand:state.stand,seed:state.seed,status:state.status}
    })
    if(build.label==='current'){
      assert.equal(data.start.graphics,'webgpu')
      assert.equal(data.start.lighting,'hybrid')
      assert.equal(data.start.quality,undefined)
      if(/^(spaceport|snowport|dustport)/.test(flight))assert.equal(data.start.optics,'temporal')
    }
    if(opt.photos&&mode==='still'){
      await page.keyboard.press('KeyH')
      await page.waitForTimeout(450)
    }
    if(round===1)await capture('')
    if(mode==='switch'){
      // Travel through the actual optical stops with the pointer over
      // the world. The renderer must survive repeated descents and orbits.
      await page.mouse.move(.43*viewport.width,.46*viewport.height)
      data.switches=[]
      async function move(direction,band,path){
        const reached=([b,p])=>document.querySelector('main').dataset.band===b &&
          document.querySelector('#space').dataset.optics===p
        for(let i=0;i<27;i++){
          await page.mouse.wheel(0,direction*170)
          if(await page.evaluate(reached,[band,path]))break
        }
        await page.waitForFunction(reached,[band,path],{timeout:14000})
        await page.waitForTimeout(550)
        data.switches.push(await page.evaluate(()=>{
          const c=document.querySelector('#space')
          return {band:document.querySelector('main').dataset.band,optics:c.dataset.optics,size:c.dataset.renderSize}
        }))
      }
      await move(1,'orbit','temporal')
      await capture('-orbit')
      await move(-1,'ship','temporal')
      await move(1,'orbit','temporal')
      await move(-1,'ship','temporal')
      await capture('-surface')
    }
    if(mode==='restore'){
      const nextWidth=viewport.width===877?903:877
      data.resizes=await page.evaluate(async()=>{
        // Exercise true scene rebuilds, not only the CSS size of a canvas.
        const canvas=document.querySelector('#space')
        const observed=new Set()
        const originalWidth=canvas.style.width,originalHeight=canvas.style.height
        for(let i=0;i<24;i++){
          canvas.style.width=(801+13*i)+'px'
          canvas.style.height=(495+9*i)+'px'
          await new Promise(requestAnimationFrame)
          observed.add(canvas.width+'x'+canvas.height)
        }
        canvas.style.width=originalWidth
        canvas.style.height=originalHeight
        await new Promise(requestAnimationFrame)
        return observed.size
      })
      assert.ok(data.resizes>=20,'canvas did not follow repeated resizes')
      await page.setViewportSize({width:nextWidth,height:623})
      await page.waitForFunction(old=>document.querySelector('#space').width!==old,data.start.output[0])
      await page.waitForTimeout(800)
      await capture('-resized')
      await page.evaluate(()=>window.__optics.lose())
      await page.waitForFunction(()=>window.__optics.lost&&window.__optics.devices.length>=2)
      await page.waitForSelector('#space[data-state=ready][data-optics=temporal]')
      await page.waitForTimeout(1400)
      data.afterLoss=await page.evaluate(()=>window.__optics.devices)
      assert.equal(data.afterLoss.length,2,'expected exactly one replacement device')
      await capture('-restored')
      await page.setViewportSize(viewport)
      await page.waitForFunction(old=>document.querySelector('#space').width===old,data.start.output[0])
      await page.waitForTimeout(600)
      await capture('-back')
    }
    if(mode==='flight'||mode==='landing'){
      if(flight.includes('stand='))await page.getByRole('button',{name:'Auto-land',exact:true}).click()
      else if(data.start.status==='Paused')await page.keyboard.press('KeyP')
      await page.waitForFunction(()=>Number(document.querySelector('main').dataset.clock)>.5)
      const landing=mode==='landing'
      data.result=await page.evaluate(sample,{ms:landing?180000:duration})
      const r=data.result
      console.log(id,r.fps+' FPS',r.p95+' ms p95',r.clockRatio+'× sim time',r.below40+'/'+r.seconds.length+' seconds below 40 FPS',r.status,r.sizes)
      assert.ok(r.end>r.begin&&r.updates>0,'simulation did not advance')
      assert.notEqual(r.status,'Paused','flight paused or autopilot disengaged during sample')
      assert.ok((r.end-r.begin)*1000>=.75*r.elapsed,'simulation clock lagged behind wall time')
      if(landing)await page.waitForSelector('[aria-label=Touchdown]',{timeout:5000})
      else {
        assert.notEqual(r.status,'Ended','flight ended during sample')
        if(flight.includes('stand='))assert.equal(r.approach,'coupled')
      }
      if(round===1)await capture('-end')
      if(landing&&opt.service&&/\bstand=[FC][1-4]\b/.test(flight)){
        await page.waitForSelector('.arrival-controls [data-phase="Servicing"]')
        data.service=await page.evaluate(sample,{ms:90000,service:true})
        await page.waitForSelector('.arrival-controls [data-phase="Secured"]',{timeout:1500})
        assert.ok(data.service.count>0,'no frames captured during lift')
        console.log(id,'service',data.service.fps+' FPS',data.service.p95+' ms p95',data.service.max+' ms max')
        await page.waitForTimeout(650)
        await capture('-secured')
        data.secured=await page.evaluate(()=>{
          const canvas=document.querySelector('#space')
          return {optics:canvas.dataset.optics,size:canvas.dataset.renderSize,phase:document.querySelector('.arrival-controls [data-phase]').dataset.phase}
        })
        assert.equal(data.secured.optics,'temporal')
        assert.equal(data.secured.phase,'Secured')
        if(opt.photos){
          await page.keyboard.press('KeyH')
          await page.waitForTimeout(800)
          await capture('-deck')
        }
        console.log(id,'secured',data.secured)
      }
    }else console.log(id,data.start.optics,data.start.renderSize)
    assert.deepEqual(errors,[])
  } catch(error) {
    errors.push(error.message.slice(0,500))
    await capture('-error').catch(()=>{})
    console.error(id,errors.slice(0,2))
    process.exitCode=1
  } finally {save();await page.close()}
}

try {
  const current=await serve('current',dist)
  const builds=baseline?[await serve('before',baseline),current]:[current]
  const args=process.env.GRAVITY_SOFTWARE
    ? ['--enable-unsafe-webgpu','--use-vulkan=swiftshader','--enable-unsafe-swiftshader']
    : ['--enable-gpu']
  browser=await chromium.launch({channel:process.env.GRAVITY_BROWSER??'chrome',
    headless:!process.env.GRAVITY_HEADED,args:['--mute-audio',...args]})
  report.browser=browser.version()
  for(let i=1;i<=rounds;i++){
    for(const flight of flights)for(const b of builds)await run(b,flight,i)
    builds.reverse()
  }
  if(opt.check)for(const m of ['unsupported','restore','switch'])await run(current,'snowport&stand=F1',1,m)
  if(opt.gallery)for(const [mission,mode] of [
    ['spaceport&watch=night'],['spaceport&follow=tanker'],['spaceport&camera=cockpit'],
    ['spaceport','sun'],['snowport'],['dustport'],['dune'],['forest'],['station']
  ])for(const b of builds)await run(b,mission,1,mode??'still')
  if(opt.land||opt.service)for(const flight of flights){
    const stand=flight==='spaceport'?'spaceport&stand=R1-A':flight
    if(stand.includes('stand='))await run(current,stand,1,'landing')
  }
  save()
  for(const r of [...report.runs,...report.checks])if(r.build==='current'&&opt.floor&&['flight','landing'].includes(r.mode)){
    assert.ok(r.result?.fps>=Number(opt.floor),r.flight+' below '+opt.floor+' FPS')
    if(r.service)assert.ok(r.service.fps>=Number(opt.floor),r.flight+' service below '+opt.floor+' FPS')
  }
} finally {
  await browser?.close()
  for(const server of servers)await server.close()
}
