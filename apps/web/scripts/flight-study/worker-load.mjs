// node scripts/flight-study/worker-load.mjs BUILD forest FRESH_DIR --settle --channel chrome
// Passive instrumentation for a real rendered route, without suppressing
// updates or replacing replies. Browser clocks count waits and can overlap.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { cpus, totalmem, platform } from 'node:os'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { runRoutes } from './route.mjs'
import { installWorkerLoad } from './worker-load-page.mjs'
import { workerReport } from './worker-load-report.mjs'

const flag={type:'boolean'},string={type:'string'}
const {values,positionals:[build,site,directory]}=parseArgs({allowPositionals:true,options:{
  software:flag,native:flag,settle:flag,channel:string,width:string,steps:string,rate:string,
  warm:string,speed:string,timeout:string,modes:string,mib:string
}})
if(!build||site!=='forest'||!directory)throw Error('Expected BUILD forest NEW_DIR')
const modes=(values.modes??'timed,zoom').split(',')
if(!modes.every(m=>['timed','zoom'].includes(m)))throw Error('Expected timed or zoom')
const budget=Number(values.mib??8)*1024*1024
if(!Number.isSafeInteger(budget)||budget<0||budget>64*1024*1024)throw Error('Expected 0–64 MiB')
mkdirSync(directory)
const save=(name,obj)=>writeFileSync(join(directory,name+'.json'),JSON.stringify(obj))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  const args=['--enable-gpu','--mute-audio']
  if(values.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(platform()==='darwin'&&!values.native)args.push('--use-angle=metal')
  browser=await chromium.launch({channel:values.channel||'chromium',args})
  const width=Number(values.width??1280)
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  save('host',{cpu:cpus()[0].model,cores:cpus().length,ram:totalmem(),platform:platform(),
    version:browser.version(),args,build,site,values})
  await page.addInitScript(installWorkerLoad,{budget})
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,modes,
    steps:Number(values.steps??120),rate:Number(values.rate??30),speed:Number(values.speed??160),
    warm:Number(values.warm??45),timeout:Number(values.timeout??420)*1000,settle:values.settle,
    onLog:r=>save('pass-'+r.sequence,r)})
  const data=JSON.parse(await page.evaluate(()=>JSON.stringify(window.__workerLoad)))
  save('jobs',data)
  const result=workerReport(data,logs)
  for(const route of logs)result.errors.push(...route.errors)
  if(!data.observed.charts||!data.observed.orders)result.errors.push('No matched chart/order uploads')
  for(const r of result.reports){
    if(!r.groups.survey?.jobs||!r.groups.far?.jobs)result.errors.push('Missing measured plantation traffic on '+r.mode)
    console.log(JSON.stringify(r))
  }
  save('report',result)
  console.log(JSON.stringify({workers:data.workers,timing:data.timing,peak:data.peak,evictions:data.evictions,
    observed:data.observed,errors:result.errors.slice(0,5)}))
  if(result.errors.length)process.exitCode=1
}finally{
  await browser?.close()
  await server.close()
}
