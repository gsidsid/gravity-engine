// node scripts/flight-study/profile.mjs BUILD SITE NEW_DIR [--webkit] [--plain] [--lowStreet] [--syncPhase]
// Collect submission and GPU work separately from the uninstrumented FPS runs.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { cpus, totalmem, platform } from 'node:os'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'
import { recordProfile } from './profile-page.mjs'
import { runRoutes } from './route.mjs'

const flag={type:'boolean'}, string={type:'string'}
const {values,positionals:[build,site,directory]}=parseArgs({allowPositionals:true,options:{
  cpu:flag,noise:flag,skip:string,native:flag,webkit:flag,plain:flag,steps:string,modes:string,monitor:flag,probe:flag,queues:flag,lowStreet:flag,syncPhase:flag,
  width:string,warm:string,rate:string,speed:string,timeout:string,every:string,software:flag,targets:string,radiance:flag,channel:string,
  submit:string,frontend:flag,settle:flag,openGL:flag,axis:flag,alpine:flag,urbanOcc:flag,reflection:string,families:flag,
  waits:flag,shadow:flag,blank:flag,arcades:flag,wood:flag,lawn:flag,
}})
if(values.submit&&(!['flush','queued','layouts'].includes(values.submit)||!values.plain||values.probe||values.queues||values.monitor))
  throw Error('Use --plain --submit flush|queued|layouts without GL observers')
if(values.frontend&&(!values.plain||values.probe||values.cpu))throw Error('Use --plain --frontend without other probes')
if(values.alpine&&values.probe)throw Error('Two sample queries cannot overlap')
if(values.urbanOcc&&(!values.plain||site!=='city'))throw Error('Use a plain city view for the occlusion study')
if(values.arcades&&(!values.plain||site!=='city'||values.urbanOcc||values.blank))throw Error('Use a plain city view for --arcades')
if(values.wood&&(!values.plain||site!=='forest'||values.blank))throw Error('Use --plain forest for --wood')
if(values.lawn&&(!values.plain||site!=='forest'||values.blank))throw Error('Use --plain forest for --lawn')
if(values.reflection&&!['stock','freeze','split'].includes(values.reflection))throw Error('Unknown reflection experiment')
if(values.families&&(values.plain||values.probe))throw Error('Use --families without other GPU instrumentation')
if(values.shadow&&!values.waits)throw Error('Shadow requires the two-sided wait probe')
if(values.blank&&(!values.plain||!values.waits))throw Error('Blank frame is only for CPU wait diagnostics')
if(!directory)throw Error('Expected BUILD SITE NEW_DIR')
if(values.webkit&&(values.cpu||values.monitor||values.channel||values.software||values.openGL))
  throw Error('WebKit cannot use Chromium launch options')
if(values.openGL&&(values.software||values.native))throw Error('Select one graphics backend')
mkdirSync(directory)
const save=(name,obj)=>writeFileSync(join(directory,name+'.json'),JSON.stringify(obj))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const args=values.webkit?[]:['--enable-gpu','--mute-audio']
if(values.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(values.openGL)args.push('--use-angle=gl')
else if(!values.webkit&&platform()==='darwin'&&!values.native)args.push('--use-angle=metal')
let browser,watch
try{
  browser=values.webkit?await webkit.launch():await chromium.launch({channel:values.channel||'chromium',args})
  const width=Number(values.width??1280)
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  const host={cpu:cpus()[0].model,cores:cpus().length,ram:totalmem(),platform:platform(),
    browser:browser.browserType().name(),version:browser.version(),args,build,site,values}
  save('host',host)
  const failures=[]
  page.on('pageerror',e=>failures.push(String(e).slice(0,500)))
  page.on('crash',()=>failures.push('Crash'))
  page.on('console',m=>{
    if(/context lost|CONTEXT_LOST_WEBGL|INVALID_|gpu process|uncaught|error|framebuffer|shader failed/i.test(m.text()))
      failures.push(m.text().slice(0,500))
  })
  if(values.submit)await page.addInitScript((await import('./launch-submit.mjs')).launchSubmit,values.submit)
  if(values.frontend)await page.addInitScript((await import('./frontend.mjs')).recordFrontend)
  if(values.axis)await page.addInitScript((await import('./axis-study.mjs')).recordAxis)
  if(values.alpine)await page.addInitScript((await import('./terrain-alpine.mjs')).recordAlpine)
  if(values.urbanOcc)await page.addInitScript((await import('./urban-occ.mjs')).recordUrbanOcclusion,{sample:4})
  if(values.arcades)await page.addInitScript((await import('./arcades.mjs')).recordArcades)
  if(values.wood)await page.addInitScript((await import('./wood-capture.mjs')).recordWood)
  if(values.lawn)await page.addInitScript((await import('./wood-lawn-capture.mjs')).recordLawn)
  if(values.reflection)await page.addInitScript((await import('./reflection-page.mjs')).recordReflection,values.reflection)
  if(values.waits)await page.addInitScript((await import('./gl-wait.mjs')).waitInit(!!values.shadow))
  if(values.blank)await page.addInitScript((await import('./ablate-page.mjs')).recordCuts,(values.modes||'timed,zoom').split(',').map(()=>'blank'))
  if(!values.plain)await page.addInitScript(recordProfile,{skip:values.skip,families:values.families})
  if(values.probe)await page.addInitScript((await import('./probe-page.mjs')).recordProbe)
  if(values.queues)await page.addInitScript((await import('./urban-queues.mjs')).recordQueues)
  if(values.noise)await page.addInitScript((await import('./terrain-noise.mjs')).terrainNoise)
  if(values.radiance)await page.addInitScript((await import('./terrain-radiance.mjs')).terrainRadiance)
  if(values.targets)await page.addInitScript((await import('./terrain-targets.mjs')).terrainTargets,values.targets)
  if(values.monitor){
    const session=await browser.newBrowserCDPSession()
    const samples=[]
    let sampling=false
    watch=setInterval(async()=>{
      if(sampling)return
      sampling=true
      try{
        const {processInfo}=await session.send('SystemInfo.getProcessInfo')
        const sample={time:Date.now(),processes:processInfo.filter(p=>['GPU','renderer','browser'].includes(p.type)),
          status:await page.evaluate(()=>{
            const s=window.__flightStudy,f=s?.frames?.at(-1)
            return [performance.now(),f?.i,s?.programs.length,f?.meshes,s?.events?.at(-1)?.[2],performance.memory?.usedJSHeapSize]
          }).catch(()=>null)}
        samples.push(sample)
        save('status',samples)
      }catch{}finally{sampling=false}
    },650)
  }
  let session
  if(values.cpu){
    session=await page.context().newCDPSession(page)
    await session.send('Performance.enable')
    await session.send('Profiler.enable')
    await session.send('Profiler.setSamplingInterval',{interval:1000})
    await session.send('Profiler.start')
  }
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,
    modes:(values.modes||'timed,zoom').split(','),steps:Number(values.steps??120),rate:Number(values.rate??30),
    speed:Number(values.speed??160),warm:Number(values.warm??45),timeout:Number(values.timeout??210)*1000,lowStreet:values.lowStreet,syncPhase:values.syncPhase,settle:values.settle,
    every:values.every==null?undefined:Number(values.every),saveShot:({index,png},mode)=>{
      const file=mode+'-'+index+'.png'
      writeFileSync(join(directory,file),Buffer.from(png,'base64'))
      return file
    }})
  if(watch)clearInterval(watch)
  save('failures',failures)
  if(values.waits){
    const evidence=await page.evaluate(()=>window.__waitEvidence).catch(e=>({failure:String(e)}))
    save('waits',evidence)
    console.log('Measured wait calls',evidence?.state,'loss or error',evidence?.errors?.slice(0,2))
    if(!evidence?.frames?.some(f=>f.measured&&f.submitted)||evidence?.state?.mismatches||
       values.shadow&&!evidence?.state.hits||values.blank&&logs.some(l=>l.frames.some(f=>!f.cut?.calls||f.cut.calls!==f.cut.changed)))process.exitCode=1
  }
  if(values.submit){
    const metadata=await page.evaluate(()=>window.__launchSubmit).catch(e=>({error:String(e)}))
    save('submit',metadata)
    console.log('Submissions',metadata?.draws,metadata?.groups?.length,metadata?.lost,metadata?.end)
    if(!metadata?.groups?.length||!metadata?.end||metadata?.lost)process.exitCode=1
  }
  if(values.frontend)save('frontend',await page.evaluate(()=>window.__flightFrontend))
  if(values.wood){
    const data=JSON.parse(await page.evaluate(()=>JSON.stringify(window.__woodEvidence)))
    save('wood',data)
    const totals=(await import('./wood-capture.mjs')).woodSummary(data)
    console.log('Wood packets',JSON.stringify(totals),data.errors)
    if(data.errors.length||!Object.values(totals).some(r=>r.bodies&&r.limbs))process.exitCode=1
  }
  if(values.lawn){
    const data=JSON.parse(await page.evaluate(()=>JSON.stringify(window.__lawnEvidence)))
    save('lawn',data)
    const totals=(await import('./wood-lawn-capture.mjs')).lawnSummary(data)
    console.log('Pasture packets',JSON.stringify(totals),data.errors)
    if(data.errors.length||!data.rises.length||!data.jobs.some(j=>j.slot!=null))process.exitCode=1
  }
  if(values.axis)save('axis',await page.evaluate(()=>window.__axisStudy))
  if(values.arcades){
    const data=await page.evaluate(()=>window.__arcades)
    save('arcades',data)
    const summary=(await import('./arcades.mjs')).summarizeArcades(data)
    console.log('Arcade depth support',JSON.stringify(summary))
    if(data.errors.length||!summary.exact||data.frames.length!==logs.reduce((n,l)=>n+l.frames.length,0))process.exitCode=1
  }
  if(values.reflection)save('reflection',await page.evaluate(()=>window.__reflectionStudy))
  if(values.urbanOcc){
    const occ=await page.evaluate(()=>window.__urbanOcclusion)
    save('occlusion',occ)
    console.log(JSON.stringify((await import('./urban-occ.mjs')).summarizeUrbanOcclusion(occ)))
    if(occ.errors.length)process.exitCode=1
  }
  if(session){
    const metrics=await session.send('Performance.getMetrics').catch(()=>null)
    if(metrics)save('clock',Object.fromEntries(metrics.metrics.map(v=>[v.name,v.value])))
    const result=await session.send('Profiler.stop').catch(()=>undefined)
    if(result)save('cpu',result.profile)
  }
  for(const log of logs){
    save(log.mode,log)
    console.log(log.mode,log.errors.slice(0,2),log.issues,Math.round(log.ready),log.frames.length)
    if(log.errors.length)process.exitCode=1
  }
  const trace=await page.evaluate(async()=>{
    const deadline=performance.now()+30000
    for(let i=0;i<3||((window.__terrainAlpine?.pending||window.__flightStudy?.byFamily&&window.__flightStudy.pending)&&performance.now()<deadline);i++){
      await new Promise(r=>requestAnimationFrame(r))
      window.__studyPoll?.()
      window.__probePoll?.()
      window.__alpinePoll?.()
    }
    const assets=performance.getEntriesByType('resource').map(({name,startTime,responseEnd,encodedBodySize})=>
      [name.split('/').at(-1),startTime,responseEnd,encodedBodySize])
    return {...window.__flightStudy,noise:window.__terrainNoise,targets:window.__terrainTargets,radiance:window.__terrainRadiance,probe:window.__flightProbe,assets}
  }).catch(e=>({failure:String(e)}))
  save('trace',trace)
  if(values.families&&(!trace.timer||trace.disjoint||trace.pending||!trace.gpu?.length||!trace.frames?.some(f=>f.scheme==='family')))
    process.exitCode=1
  if(values.alpine){
    const terrain=await page.evaluate(()=>window.__terrainAlpine)
    save('alpine',terrain)
    console.log(JSON.stringify((await import('./terrain-alpine.mjs')).summarizeAlpine(terrain)))
    if(terrain.errors.length||terrain.pending||!terrain.draws.length)process.exitCode=1
  }
  if(values.queues){
    const log=await page.evaluate(()=>window.__urbanQueues)
    save('queues',log)
    console.log(JSON.stringify((await import('./urban-queues.mjs')).countQueues(log)))
  }
  if(trace.failure||values.noise&&(!trace.noise?.replaced||trace.noise.candidates!==trace.noise.replaced))process.exitCode=1
  console.log(JSON.stringify({frames:trace.frames?.length,queries:trace.gpu?.length,programs:trace.programs?.length,disjoint:trace.disjoint,
    noise:trace.noise,failures:failures.slice(0,2),failure:trace.failure}).slice(0,800))
}finally{
  clearInterval(watch)
  await browser?.close()
  await server.close()
}
