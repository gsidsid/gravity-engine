// node scripts/flight-study/adjacent.mjs BUILD NEW_DIR --steps 120 --at 60 --rounds 4
// --lowStreet uses the lower route. --ceiling omits the live readiness check.
// No scene changes escape the single disposable terminal frame.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source,estimate} from './hidden-cost.mjs'
import {installAdjacent} from './adjacent-page.mjs'

export function result(report){
  const {adjacent:a,samples,queues}=report
  const paired=estimate(report)
  if(!a||a.queue!==queues.opaque||a.parts<a.eligible||a.eligible<a.followers||
    a.parts<=0||a.parts+a.reason.other!==a.queue||a.passes.length!==samples.length||
    a.passes.some(({arm,used},i)=>arm!==(samples[i].arm==='primed'?'adjacent':'stock')||
      !Number.isInteger(used)||used<0||used>(arm==='stock'?0:a.followers)))throw Error('Invalid adjacent accounting')
  const trials=a.passes.filter(p=>p.arm==='adjacent')
  if(!a.followers||!trials.every(p=>p.used>0))throw Error('No eligible adjacent treatment')
  const saved=paired.pairs.map(p=>p.submitDifferenceMs)
  return {pairs:paired.pairs.map(({clearMs,primedMs,savedMs,submitDifferenceMs})=>({
    stockMs:clearMs,adjacentMs:primedMs,savedMs,submitDifferenceMs})),
    submitSavedMs:saved.reduce((x,y)=>x+y,0)/saved.length,elapsedSavedMs:paired.meanSavedMs,
    minFollowers:Math.min(...trials.map(p=>p.used)),maxFollowers:Math.max(...trials.map(p=>p.used))}
}

async function run(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,out]}=parseArgs({allowPositionals:true,options:{
    width:arg,warm:arg,steps:arg,at:arg,mode:arg,rounds:arg,channel:arg,timeout:arg,rate:arg,
    lowStreet:flag,software:flag,ceiling:flag,settle:flag,
  }})
  const mode=v.mode??'timed',steps=Number(v.steps??120),at=Number(v.at??steps/(mode==='zoom'?4:2))
  const width=Number(v.width??1280),rounds=Number(v.rounds??4),warm=Number(v.warm??24)
  const timeout=Number(v.timeout??480000),rate=Number(v.rate??steps/4)
  if(!build||!out||!['timed','zoom'].includes(mode)||![steps,at,width,rounds,warm,timeout]
    .every(n=>Number.isInteger(n)&&n>0)||steps%4||at>steps||rounds>20||width<320||width>4096||
    !(rate>0&&Number.isFinite(rate)))throw Error('Use BUILD NEW_DIR [--steps 120 --at 60 --lowStreet --ceiling]')
  const options={site:'city',query:'spaceport',steps,mode,rate,speed:160,warm,lowStreet:!!v.lowStreet,settle:!!v.settle}
  const viewport={width,height:Math.round(width*9/16)}
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const log={build,options,viewport,at,rounds,args,ceiling:!!v.ceiling,errors:[],
    scope:'Fixed-pose main opaque and alpha-test queue following production selection. No prior depth on either replay. Guard classification learned on the warm control. Ceiling also assumes unchanged readiness. Submission may include GPU waits. Elapsed ends after readback. Neither is page CPU or game FPS. Hidden-cost clear is stock and primed is adjacent.'}
  const fail=e=>{if(log.errors.length<10)log.errors.push(String(e.stack??e).slice(0,1400))}
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    log.browser=browser.version()
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop/i.test(m.text()))fail(m.text())})
    await page.addInitScript(installAdjacent,!!v.ceiling)
    await page.addInitScript({content:source(options,at,rounds)})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight=spaceport',{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:250,timeout})
    Object.assign(log,await page.evaluate(()=>{
      const {frames,launch,route,startup,gpu,errors}=window.__routeLog
      return {frame:frames.at(-1),launch,evidence:route?.evidence,startup,gpu,routeErrors:errors,report:window.__hidden}
    }))
    const {frame:f,report:r,gpu}=log
    for(const e of [...r.errors,...log.routeErrors])fail(e)
    if(!r.done||!f?.active||f.index!==at||!f.whole||!f.low||!f.tiles?.covered||f.mission!=='spaceport'||
      f.theme!=='alpine'||!f.projection?.every(Number.isFinite)||!f.view?.every(Number.isFinite)||
      f.render.join()!==r.size?.join()||f.output.join()!==[width,viewport.height].join()||
      Math.abs(f.level-f.requested)>.001||v.lowStreet&&!(f.cameraHeight>5&&f.clearance>5))
      fail('Missing pose or incomplete terrain')
    if(!gpu||!v.software&&/swiftshader|software|llvmpipe/i.test(gpu))fail('Missing hardware GPU')
    if(!log.errors.length)log.summary=result(r)
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'adjacent.json'),JSON.stringify(log,null,2))
    console.log(JSON.stringify({gpu:log.gpu,evidence:log.report?.adjacent,summary:log.summary,errors:log.errors}))
  }
  if(log.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
