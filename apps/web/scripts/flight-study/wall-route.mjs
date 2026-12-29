// node scripts/flight-study/wall-route.mjs BUILD forest NEW_DIR --modes live --headed --session UUID
// Use --software --width 320 for smoke checks only. No readback or GL probes
// in standard runs. --terminal stock|opaque runs an isolated native diagnostic.
// Timed and zoom follow a common surveyed track with paused physics. Live
// runs on a fresh page with normal physics and native inputs from actual spawn.
import { existsSync,mkdirSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { cpus,totalmem } from 'node:os'
import { preview } from 'vite'
import { chromium } from 'playwright'
import { wallHarness,summarizeWall } from './wall-clock.mjs'

const flag={type:'boolean'},arg={type:'string'}
const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
  headed:flag,session:arg,capacity:flag,software:flag,width:arg,channel:arg,modes:arg,timeout:arg,warm:arg,seconds:arg,lowStreet:flag,settle:flag,probe:arg,terminal:arg,
}})
const modes=(v.modes||'timed,zoom').split(','),seconds=Number(v.seconds??4),width=Number(v.width??1280)
const warm=Number(v.warm??45),timeout=Number(v.timeout??240000)
if(v.terminal!==undefined&&(!['stock','opaque'].includes(v.terminal)||site!=='city'||modes.join()!=='live'||v.probe||warm<6))
  throw Error('--terminal stock|opaque requires city --modes live --warm >=6 without --probe')
if(v.probe==='terminal'&&site!=='city')throw Error('--probe terminal requires the city site')
if(v.probe&&(!/^(stock|blank|lean|city|terminal|ground|forest|screen|cube|world|primary|tiny-world|tiny-city|tiny-forest)$/.test(v.probe)||
   modes.join()!=='live'))throw Error('Use a single live diagnostic and an explicit --modes live')
if(!out||!['city','forest','dune'].includes(site)||v.lowStreet&&site!=='city'||
  ![4,8,12].includes(seconds)||!Number.isInteger(width)||width<320||width>4096||
  !Number.isInteger(warm)||warm<1||!Number.isInteger(timeout)||timeout<=0||
  new Set(modes).size!==modes.length||modes.some(m=>!['timed','zoom','live'].includes(m)))
  throw Error('Expected BUILD city|forest|dune NEW_DIR [--seconds 4|8|12] [--modes timed,zoom,live] [--lowStreet]')
const {runRoutes}=await wallHarness()
const tracking=modes.includes('live')&&!v.probe&&!v.terminal&&existsSync(join(build,'sandbox.html'))&&
  existsSync(new URL('./suite-live.mjs',import.meta.url))?await import('./native-entry.mjs'):null
const stamp=await tracking?.liveStamp(build,v.channel||'chromium',v)
mkdirSync(out)
const finish=v.capacity?await (await import('./suite-capacity.mjs')).startCapacity(out,stamp,{maxRetry:5,align:!!stamp}):undefined
const save=(file,data)=>writeFileSync(join(out,file+'.json'),JSON.stringify(data))
const viewport={width,height:Math.round(width*9/16)}
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const url='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  browser=await chromium.launch({channel:v.channel||'chromium',args,...(v.headed?{headless:false}:{})})
  await finish?.attach(browser)
  const host={...stamp,cpu:cpus()[0]?.model,cores:cpus().length,ram:totalmem(),platform:process.platform,
    version:browser.version(),args,build,site,viewport,options:v,modes,warm,seconds}
  save('host',host)
  const report=log=>{
    if(log.mode==='live'&&stamp){tracking.finishLive(host,log);save('host',host)}
    save(log.mode,log)
    console.log(log.mode,JSON.stringify({gpu:log.gpu,errors:log.errors,issues:log.issues,wall:log.wall,cost:log.cost?.active,terminal:log.terminal}))
    if(log.errors.length)process.exitCode=1
  }
  const fresh=()=>browser.newPage({viewport,deviceScaleFactor:1})
  const surveyed=modes.filter(mode=>mode!=='live')
  if(surveyed.length){
    const page=await fresh()
    await runRoutes({page,url,site,modes:surveyed,steps:seconds*30,speed:160,rate:30,warm,timeout,
      lowStreet:v.lowStreet,settle:v.settle,onLog:log=>{
        log.clock='wall / paused physics / submission'
        log.wall=summarizeWall(log)
        report(log)
      }})
    await page.close()
  }
  if(modes.includes('live')){
    const {runLive}=await import('./wall-live.mjs')
    const page=await fresh(),onDone=stamp?await tracking.watchForeground(page):undefined
    const onArmed=finish?()=>finish.align(page):undefined
    report(await runLive({page,site,url,warm,timeout,duration:seconds*1000,probe:v.probe,terminal:v.terminal,onDone,onArmed}))
  }
}finally{try{await finish?.freeze(browser);await browser?.close();await server.close()}finally{await finish?.()}}
