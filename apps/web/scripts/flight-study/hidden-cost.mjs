// One terminal, disposable camera pose. Compare stock vs oracle depth using
// the same shaders, geometry, ordering, target, uploads and readback endpoint.
// This estimates recoverable time without paying to build a real prepass.
// It is NOT frame duration or FPS, and is specific to this GPU, pose and size.
// node scripts/flight-study/hidden-cost.mjs BUILD forest NEW_DIR --mode zoom --steps 120 --at 30
// node scripts/flight-study/hidden-cost.mjs BUILD city NEW_DIR --mode timed --steps 120 --at 60 --lowStreet
import { mkdirSync,writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { join,resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { lensGrid,routeObstacles } from '../flight-paths.mjs'
import { planRoute } from './route-plan.mjs'
import { planStreet } from './route-street.mjs'
import { recordRoute,photoWarm,terrainWarm } from './route-page.mjs'
import { hiddenPage,depthReader,compareSurfaces } from './hidden-page.mjs'

export function estimate(report){
  const {errors,exact,rounds,samples,calls,covered}=report
  if(!exact||errors?.length||!(calls>0&&covered>0)||!Number.isInteger(rounds)||rounds<=0||samples?.length!==2+4*rounds)
    throw Error('Unverified terminal frame')
  for(const [i,s] of samples.entries()){
    const arm=i<2?['clear','primed'][i]:['clear','primed','primed','clear'][(i-2)%4]
    if(s.arm!==arm||s.warm!==(i<2)||s.calls!==calls||s.mismatch!==-1||
      !Array.isArray(s.differing)||s.differing.length!==5||s.differing.some(n=>n!==0)||
      !Number.isFinite(s.elapsedMs)||!(s.elapsedMs>0&&s.submitMs>=0&&s.submitMs<=s.elapsedMs))
      throw Error('Invalid paired replay at '+i)
  }
  const avg=a=>a.reduce((v,x)=>v+x,0)/a.length
  const pairs=[]
  for(let i=2;i<samples.length;i+=4){
    const [a,b,c,d]=samples.slice(i,i+4)
    const clearMs=avg([a.elapsedMs,d.elapsedMs]),primedMs=avg([b.elapsedMs,c.elapsedMs])
    pairs.push({clearMs,primedMs,savedMs:clearMs-primedMs,
      submitDifferenceMs:avg([a.submitMs,d.submitMs])-avg([b.submitMs,c.submitMs])})
  }
  return {pairs,meanClearMs:avg(pairs.map(p=>p.clearMs)),meanPrimedMs:avg(pairs.map(p=>p.primedMs)),
    meanSavedMs:avg(pairs.map(p=>p.savedMs)),minSavedMs:Math.min(...pairs.map(p=>p.savedMs)),
    maxSavedMs:Math.max(...pairs.map(p=>p.savedMs))}
}

export function source(options,at,rounds){
  return '('+recordRoute.toString()+')('+JSON.stringify(options)+','+
    (options.lowStreet?planStreet:planRoute).toString()+','+routeObstacles.toString()+','+lensGrid.toString()+','+
    photoWarm.toString()+','+terrainWarm.toString()+');\n('+
    hiddenPage.toString()+')('+JSON.stringify({at,rounds,site:options.site})+','+
    depthReader.toString()+','+compareSurfaces.toString()+')'
}

async function main(){
  const flag={type:'boolean'},arg={type:'string'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,steps:arg,at:arg,rounds:arg,width:arg,channel:arg,timeout:arg,warm:arg,software:flag,lowStreet:flag,settle:flag,
  }})
  const mode=v.mode||'timed',steps=Number(v.steps??120),at=Number(v.at??steps/(mode==='zoom'?4:2))
  const rounds=Number(v.rounds??3),width=Number(v.width??1280),warm=Number(v.warm??45),timeout=Number(v.timeout??360000)
  const query={forest:'forest&day=7',city:'spaceport',dune:'dune'}
  const valid=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
  if(!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||v.lowStreet&&site!=='city'||
    !valid(steps,4,656)||steps%4||!valid(at,1,steps)||!valid(rounds,1,20)||!valid(width,320,4096)||
    !valid(timeout,1,3600000)||!valid(warm,1,1200))throw Error('Expected BUILD city|dune|forest NEW_DIR --steps multiple-of-4 --at 1..steps [--lowStreet]')
  const options={query:query[site],site,mode,steps,warm,rate:30,speed:160,lowStreet:!!v.lowStreet,settle:!!v.settle}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const viewport={width,height:Math.round(width*9/16)}
  const log={options,at,rounds,build,viewport,args,platform:process.platform,cpu:cpus()[0]?.model,errors:[]}
  const fail=e=>{if(log.errors.length<12)log.errors.push(String(e.stack||e).slice(0,1200))}
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    log.browser=browser.version()
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content:source(options,at,rounds)})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+options.query,{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:250,timeout})
    const result=await page.evaluate(()=>{
      const {frames,gpu,errors,route,launch,startup}=window.__routeLog
      return {report:window.__hidden,gpu,launch,startup,evidence:route?.evidence,frame:frames.at(-1),routeErrors:errors}
    })
    await page.close()
    Object.assign(log,result)
    const {report,frame,gpu,routeErrors}=result
    routeErrors.forEach(fail)
    report.errors.forEach(fail)
    if(!report.done||frame?.index!==at||!frame.active||!frame.low||frame.mission!==options.query.split('&')[0]||
      frame.theme!==(site==='dune'?'dune':'alpine')||!frame.tiles?.covered||!frame.whole||
      frame.render.join()!==report.size.join()||frame.output.join()!==[viewport.width,viewport.height].join()||
      !frame.projection?.every(Number.isFinite)||!frame.view?.every(Number.isFinite)||
      Math.abs(frame.level-frame.requested)>.001||v.lowStreet&&!(frame.cameraHeight>5&&frame.clearance>5))
      fail('Missing target pose or incomplete terrain')
    if(!gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(gpu))fail('Missing hardware GPU. Use --software only for smoke checks.')
    if(!log.errors.length)log.estimate=estimate(report)
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'hidden.json'),JSON.stringify(log,null,2))
    console.log(JSON.stringify({site,mode,at,gpu:log.gpu,size:log.report?.size,families:log.report?.families,
      covered:log.report?.covered,estimate:log.estimate,errors:log.errors}))
    if(log.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
