// One terminal, disposable camera pose. Compare stock vs oracle depth using
// the same shaders, geometry, ordering, target, uploads and readback endpoint.
// This estimates recoverable time without paying to build a real prepass.
// It is NOT frame duration or FPS, and is specific to this GPU, pose and size.
// node scripts/flight-study/hidden-cost.mjs BUILD forest NEW_DIR --mode zoom --steps 120 --at 30
// node scripts/flight-study/hidden-cost.mjs BUILD city NEW_DIR --mode timed --steps 120 --at 60 --lowStreet
// --prepass walls|profiles|opaqueCity|skyline pays for the actual city depth
// seed. Each scope is a separate experiment, with a fresh browser and proof.
// --prepass liveWalls replays the release helper itself, with no shader
// substitution. It requires a real seed in the original, untouched frame.
// --wallMaterial tags or --wallMaterial all,stock,panes,skin,grain,fabric,lighting,finish
// classifies the actual surviving wall pixels and times deliberately broken
// treatments one at a time in the same linked program.
// --order tiles|canopy|foliage|mixed instead compares two full depth clears.
// Both timed arms sort the real queues. Planning the alternate ranks is untimed.
import { mkdirSync,writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { join,resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { lensGrid,routeObstacles } from '../flight-paths.mjs'
import { planRoute } from './route-plan.mjs'
import { planStreet } from './route-street.mjs'
import { recordRoute,photoWarm,terrainWarm } from './route-page.mjs'
import { hiddenPage,depthReader,compareSurfaces,orderPlan,tileNear } from './hidden-page.mjs'

export function estimate(report){
  const {errors,exact,rounds,samples,calls,covered,order,ordering}=report
  if(!exact||errors?.length||!(calls>0&&covered>0)||!Number.isInteger(rounds)||rounds<=0||samples?.length!==2+4*rounds)
    throw Error('Unverified terminal frame')
  if(report.liveWalls&&(order||!Number.isInteger(report.productionSeeds?.walls)||!(report.productionSeeds.walls>0&&
      report.productionSeeds.walls<=report.families?.WALL_PANES)||report.productionSeeds.contact!==0))
    throw Error('Invalid live wall reference')
  const sorted=(ids)=>Array.isArray(ids)&&ids.every((id,i)=>Number.isSafeInteger(id)&&id>=0&&(!i||id>ids[i-1]))
  const admission=report.wallAdmission
  function wallProof(sample,full){
    const {newlyReady,submitted,missing}=sample?.proof??{}
    if(!sorted(newlyReady)||!sorted(submitted)||!Array.isArray(missing)||missing.length||
      newlyReady.some(id=>!admission.rejected.some(row=>row.id===id))||
      sample.wallSeeds!==submitted.length||submitted.length>report.families.WALL_PANES||
      submitted.join()!==[...admission.initial,...(full?newlyReady:[])].sort((a,b)=>a-b).join()||
      !full&&newlyReady.join()!==admission.full.proof.newlyReady.join())
      throw Error('Invalid wall identity or readiness evidence')
  }
  if(report.liveWalls){
    const {initial,rejected,instances,full}=admission??{}
    if(!sorted(initial)||initial.length!==report.productionSeeds.walls||!Number.isSafeInteger(instances)||
      instances<initial.length||!Array.isArray(rejected)||!sorted(rejected.map(row=>row.id))||
      rejected.some(row=>initial.includes(row.id))||full?.arm!=='primed'||full.warm!==true||full.calls!==calls||
      full.mismatch!==-1||!Array.isArray(full.differing)||full.differing.length!==5||full.differing.some(n=>n!==0))
      throw Error('Invalid full wall proof')
    wallProof(full,true)
  }
  if(order||ordering){
    const {stock,trial,movedDraws}=ordering??{}
    const {opaque,alpha}=report.queues??{}
    if(!Array.isArray(stock)||!Array.isArray(trial)||trial.length!==stock.length||opaque+alpha!==stock.length||
      new Set(stock.map(p=>p.id)).size!==stock.length||stock.some((p,i)=>!Number.isInteger(p.id)||p.id<0||
        p.id>=stock.length||!Number.isInteger(p.calls)||p.calls<0||(p.id<opaque)!==(i<opaque)||
        i>=opaque&&trial[i]!==p.id)||
      orderPlan(order,stock).some((id,i)=>trial[i]!==id)||
      stock.reduce((n,p)=>n+p.calls,0)!==calls||!(movedDraws>0)||
      stock.reduce((n,p,i)=>n+(p.id===trial[i]?0:p.calls),0)!==movedDraws)
      throw Error('Invalid order evidence')
  }
  const trial=order?'ordered':'primed',ms=trial+'Ms'
  for(const [i,s] of samples.entries()){
    const arm=i<2?['clear',trial][i]:['clear',trial,trial,'clear'][(i-2)%4]
    if(report.liveWalls&&arm==='primed')wallProof(s,false)
    if(s.arm!==arm||s.warm!==(i<2)||s.calls!==calls||s.mismatch!==-1||order&&s.parts!==ordering.stock.length||
      s.wallSeeds!==(report.liveWalls?(arm==='clear'?0:report.productionSeeds.walls):undefined)||
      !Array.isArray(s.differing)||s.differing.length!==5||s.differing.some(n=>n!==0)||
      !Number.isFinite(s.elapsedMs)||!(s.elapsedMs>0&&s.submitMs>=0&&s.submitMs<=s.elapsedMs))
      throw Error('Invalid paired replay at '+i)
  }
  const avg=a=>a.reduce((v,x)=>v+x,0)/a.length
  const pairs=[]
  for(let i=2;i<samples.length;i+=4){
    const [a,b,c,d]=samples.slice(i,i+4)
    const clearMs=avg([a.elapsedMs,d.elapsedMs]),trialMs=avg([b.elapsedMs,c.elapsedMs])
    pairs.push({clearMs,[ms]:trialMs,savedMs:clearMs-trialMs,
      submitDifferenceMs:avg([a.submitMs,d.submitMs])-avg([b.submitMs,c.submitMs])})
  }
  return {pairs,meanClearMs:avg(pairs.map(p=>p.clearMs)),[order?'meanOrderedMs':'meanPrimedMs']:avg(pairs.map(p=>p[ms])),
    meanSavedMs:avg(pairs.map(p=>p.savedMs)),minSavedMs:Math.min(...pairs.map(p=>p.savedMs)),
    maxSavedMs:Math.max(...pairs.map(p=>p.savedMs))}
}

export function source(options,at,rounds){
  return '('+recordRoute.toString()+')('+JSON.stringify(options)+','+
    (options.lowStreet?planStreet:planRoute).toString()+','+routeObstacles.toString()+','+lensGrid.toString()+','+
    photoWarm.toString()+','+terrainWarm.toString()+');\n('+
    hiddenPage.toString()+')('+JSON.stringify({at,rounds,site:options.site,order:options.order,liveWalls:options.liveWalls})+','+
    depthReader.toString()+','+compareSurfaces.toString()+','+orderPlan.toString()+','+tileNear.toString()+')'
}

async function main(){
  const flag={type:'boolean'},arg={type:'string'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,steps:arg,at:arg,rounds:arg,width:arg,channel:arg,timeout:arg,warm:arg,software:flag,lowStreet:flag,settle:flag,order:arg,prepass:arg,wallMaterial:arg,
  }})
  const cityDepth=['walls','profiles','opaqueCity','skyline'].includes(v.prepass),liveWalls=v.prepass==='liveWalls'
  if((cityDepth||liveWalls)&&(site!=='city'||v.order))throw Error('Use a city depth seed on city without --order')
  if(v.wallMaterial!==undefined){
    if(site!=='city'||v.order||v.prepass)throw Error('Wall study requires city without other treatments')
    const {installWallStudy}=await import('./city-material.mjs')
    installWallStudy(v.wallMaterial)
  }
  const mode=v.mode||'timed',steps=Number(v.steps??120),at=Number(v.at??steps/(mode==='zoom'?4:2))
  const rounds=Number(v.rounds??3),width=Number(v.width??1280),warm=Number(v.warm??45),timeout=Number(v.timeout??360000)
  const query={forest:'forest&day=7',city:'spaceport',dune:'dune'}
  if(v.order!==undefined&&!['tiles','canopy','foliage','mixed'].includes(v.order))throw Error('Expected --order tiles|canopy|foliage|mixed')
  const valid=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
  if(!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||v.lowStreet&&site!=='city'||
    !valid(steps,4,656)||steps%4||!valid(at,1,steps)||!valid(rounds,1,20)||!valid(width,320,4096)||
    !valid(timeout,1,3600000)||!valid(warm,1,1200))throw Error('Expected BUILD city|dune|forest NEW_DIR --steps multiple-of-4 --at 1..steps [--lowStreet]')
  const options={query:query[site],site,mode,steps,warm,rate:30,speed:160,lowStreet:!!v.lowStreet,settle:!!v.settle,order:v.order,liveWalls}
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
    if(v.wallMaterial){
      const {installWallStudy}=await import('./city-material.mjs')
      await page.addInitScript(installWallStudy,v.wallMaterial)
    }else if(cityDepth){
      const {installCityDepth}=await import('./city-depth.mjs')
      await page.addInitScript({content:'('+installCityDepth.toString()+')('+JSON.stringify(v.prepass)+','+depthReader.toString()+')'})
    }else if(v.prepass&&!liveWalls){
      if(v.order||!['ground','tiles','contact'].includes(v.prepass))throw Error('Use --prepass ground|tiles|contact without --order')
      const {installPrepass}=await import('./depth-pass.mjs')
      await page.addInitScript(installPrepass,v.prepass)
    }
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
    if(!report.done||report.order!==v.order||frame?.index!==at||!frame.active||!frame.low||frame.mission!==options.query.split('&')[0]||
      frame.theme!==(site==='dune'?'dune':'alpine')||!frame.tiles?.covered||!frame.whole||
      frame.render.join()!==report.size.join()||frame.output.join()!==[viewport.width,viewport.height].join()||
      !frame.projection?.every(Number.isFinite)||!frame.view?.every(Number.isFinite)||
      Math.abs(frame.level-frame.requested)>.001||v.lowStreet&&!(frame.cameraHeight>5&&frame.clearance>5))
      fail('Missing target pose or incomplete terrain')
    if(!gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(gpu))fail('Missing hardware GPU. Use --software only for smoke checks.')
    if(liveWalls){
      if(!report.liveWalls)fail('Missing live wall evidence')
    }else if(cityDepth)(await import('./city-depth.mjs')).verifyCityDepth(report,v.prepass)
    else if(v.prepass)(await import('./depth-pass.mjs')).verifyDepth(report,v.prepass)
    if(!log.errors.length)log.estimate=v.wallMaterial
      ?(await import('./city-material.mjs')).estimateWall(report,v.wallMaterial)
      :estimate(report)
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'hidden.json'),JSON.stringify(log,null,2))
    console.log(JSON.stringify({site,mode,at,order:v.order,movedDraws:log.report?.ordering?.movedDraws,gpu:log.gpu,size:log.report?.size,families:log.report?.families,
      covered:log.report?.covered,productionSeeds:log.report?.productionSeeds,prepass:v.prepass,wallMaterial:v.wallMaterial,estimate:log.estimate,errors:log.errors}))
    if(log.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
