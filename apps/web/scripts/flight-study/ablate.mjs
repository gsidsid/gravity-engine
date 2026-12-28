// A deliberately broken image measures how much removing work might buy.
// Real FPS and image comparisons must come from independent normal builds.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {cpus,totalmem,platform} from 'node:os'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {runRoutes} from './route.mjs'
import {recordCuts} from './ablate-page.mjs'
import {compareCuts} from './ablate-results.mjs'
import {surveySurface,surfaceSource,choice} from './surface-page.mjs'
import {summarizeSurface} from './surface-report.mjs'

const flag={type:'boolean'},string={type:'string'}
const {values:v,positionals:[build,site,dir]}=parseArgs({allowPositionals:true,options:{
  software:flag,channel:string,steps:string,rate:string,width:string,warm:string,modes:string,
  arms:string,lowStreet:flag,timeout:string,reverse:flag,unsettled:flag,surface:flag,isolate:string,regions:flag,
}})
if(!dir||!v.arms)throw Error('Use BUILD SITE NEW_DIR --arms raw,stock,blank,stock,raw')
const width=Number(v.width??1280),steps=Number(v.steps??60),warm=Number(v.warm??16)
const arms=v.arms.split(','),modes=(v.modes||'timed,zoom').split(',')
if(v.reverse)arms.reverse()
if(modes.some(x=>!['timed','zoom'].includes(x))||new Set(modes).size!==modes.length)throw Error('Invalid motion')
const keys=modes.flatMap(()=>arms)
if(v.regions&&(v.surface||v.isolate||v.unsettled||site!=='forest'))throw Error('Use --regions with settled forest passes')
const study=v.regions?await import('./regions-report.mjs'):null
const regions=study?keys.map(study.regionVariant):null
const variants=v.surface?keys.map(choice):null
mkdirSync(dir)
const save=(name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(platform()==='darwin')args.push('--use-angle=metal')
  browser=await chromium.launch({channel:v.channel||'chromium',args})
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  const host={cpu:cpus()[0].model,cores:cpus().length,ram:totalmem(),platform:platform(),
    browser:browser.browserType().name(),version:browser.version(),args,build,site,v,arms,modes,width,steps,warm}
  save('host',host)
  if(v.isolate){
    if(variants||arms.some(a=>a!=='stock'))throw Error('Use stock arms exclusively for crash isolation')
    const {retirement}=await import('./retirement-page.mjs')
    await page.addInitScript(retirement,v.isolate)
  }
  if(regions){
    const {regionBundle}=await import('./regions-source.mjs')
    const {recordRegions}=await import('./regions-page.mjs')
    const {file,source,extra}=regionBundle(build)
    for(const {omit} of regions)if(extra[omit]===false)throw Error('No '+omit+' hook')
    save('region-hooks',{file,extra,regions})
    await page.route('**/assets/'+file,r=>r.fulfill({contentType:'text/javascript',body:source}))
    await page.addInitScript(recordRegions,regions)
    await page.addInitScript(recordCuts,regions.map(r=>r.draw))
  }else if(variants){
    const arg={variants,inject:variants.some(x=>x.knob!==0)}
    await page.addInitScript({content:'('+surveySurface.toString()+')('+JSON.stringify(arg)+','+surfaceSource.toString()+')'})
  } else await page.addInitScript(recordCuts,keys)
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,
    modes:modes.flatMap(mode=>arms.map(()=>mode)),steps,rate:Number(v.rate??steps/4),warm,lowStreet:v.lowStreet,
    timeout:Number(v.timeout??360)*1000,settle:!v.unsettled,async onLog(log){
      const key=keys[log.sequence]
      save('pass-'+log.sequence,log)
      if(v.isolate){
        const data=await page.evaluate(()=>window.__retirement)
        save('retirement',data)
        console.log('Isolate',log.sequence,data.strategy,data.lost.slice(0,2),data.pending.slice(-4),
          data.frames.filter(r=>r.seq===log.sequence&&r.skip>0).length,data.errors.slice(0,2))
      }
      console.log(JSON.stringify([log.sequence,log.mode,key,log.timing&&Math.round(log.timing.elapsed/log.steps*10)/10,
        log.frames[1]?.cut?.calls??log.frames[1]?.render,log.frames[1]?.cut?.changed??log.frames[1]?.treatment?.draws,log.issues,log.errors.slice(0,2)]))
    }})
  const trace=await page.evaluate(()=>window.__cuts??window.__surfaceStudy)
  save('trace',trace)
  // Use a separate schema. No timing assessment on these GPU probes.
  if(v.isolate){
    const d=await page.evaluate(()=>window.__retirement)
    if(logs.some(l=>l.errors.length)||!d||!d.frames.length||d.errors.length||d.lost.length||
       d.frames.some(r=>!r.calls||!r.sent)||!['trace','read','drain'].includes(v.isolate)&&
       !d.frames.some(r=>r.skip||r.cuts?.length))process.exitCode=1
  }else{
    const report=regions?study.regionReport(logs,regions,trace):variants?summarizeSurface(logs,variants,trace):compareCuts(logs,keys,trace)
    save('cuts',report)
    console.log('Errors',report.errors.slice(0,8))
    if(report.errors.length)process.exitCode=1
  }
}finally{
  await browser?.close()
  await server.close()
}
