// Ordinary instrumented renderer fixture. No extra build flags required.
// node scripts/flight-study/street-pass.mjs BUILD NEW_DIR --headed --channel chrome --lowStreet --proof
// Omit --proof to measure a warm ABBA sweep. Add --reverse for BAAB or
// --trace for a separate renderer task CPU measurement.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source,estimate} from './hidden-cost.mjs'
import {runRoutes,matchRoutes} from './route.mjs'
import {taskTrace} from './spawn-cpu.mjs'
import {taskReport} from './spawn-cpu-report.mjs'

export function proof(){
  window.__terrainDepth=({lumen,group,report})=>{
    const pass=lumen.streetPass,draw=group._renderOpaque
    if(!pass||pass.enabled)throw Error('Missing unarmed street pass')
    const evidence=report.street=[]
    group._renderOpaque=function(...args){
      const {enabled,passes,reused}=pass
      try{return draw.apply(this,args)}
      finally{
        evidence.push({enabled,passes:pass.passes-passes,reused:pass.reused-reused})
        pass.enabled=false
      }
    }
    return ()=>{pass.enabled=true}
  }
}

export function moving(plan){
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame,pass,a,b
  function enter(...args){
    const sample=before?.(...args),log=window.__routeLog
    if(sample&&pass){
      pass.enabled=plan[log.sequence]
      a=pass.passes;b=pass.reused
    }
    return sample
  }
  function leave(f){
    const log=window.__routeLog,n=log.frames.length
    pass=f.lumen.streetPass
    const ret=after?.(f)
    if(log.frames.length===n+1){
      const frame=log.frames[n]
      frame.street={enabled:pass.enabled,passes:pass.passes-a,reused:pass.reused-b}
      if(!n||n===log.steps){
        const label='flight-matrix-'+log.sequence+'-'+(n?'stop':'start')
        frame.mark=performance.mark(label).startTime
      }
    }
    return ret
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:f=>{before=f}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:f=>{after=f}})
}

export function check(rows,plan){
  if(!rows.length||rows.length!==plan.length)throw Error('Missing observations')
  let total=0
  for(const [i,r] of rows.entries()){
    if(!r||r.enabled!==plan[i]||!Number.isInteger(r.reused)||r.reused<0||
      r.passes!==+plan[i]||!plan[i]&&r.reused)throw Error('Incorrect arm or missed opaque pass at '+i)
    total+=r.reused
  }
  if(plan.some(Boolean)&&!total)throw Error('No verified live instance runs')
  return total
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,out]}=parseArgs({allowPositionals:true,options:{
    proof:flag,trace:flag,reverse:flag,mode:arg,steps:arg,rate:arg,warm:arg,width:arg,at:arg,rounds:arg,
    headed:flag,lowStreet:flag,software:flag,channel:arg,timeout:arg,settle:flag,
  }})
  const width=Number(v.width??1280),timeout=Number(v.timeout??360)*1000,steps=Number(v.steps??60)
  const mode=v.mode??'timed',at=Number(v.at??steps/(mode==='zoom'?4:2)),rounds=Number(v.rounds??3)
  const options={site:'city',query:'spaceport',mode,steps,rate:Number(v.rate??30),warm:Number(v.warm??24),
    speed:160,lowStreet:!!v.lowStreet,settle:!!v.settle}
  if(!out||!['timed','zoom'].includes(mode)||![width,timeout,steps,at,rounds,options.warm]
      .every(n=>Number.isInteger(n)&&n>0)||steps%4||at>steps||!(options.rate>0)||v.trace&&v.proof)
    throw Error('Use BUILD NEW_DIR [--lowStreet --headed --proof --mode zoom --steps 60]')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port,args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const report={build,options,v,args,rows:[],errors:[]}
  const fail=e=>{if(report.errors.length<12)report.errors.push(String(e.stack??e).slice(0,900))}
  let browser
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',args,headless:!v.headed})
    report.browser=browser.version()
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    await page.bringToFront()
    if(v.proof){
      page.on('pageerror',fail)
      page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop/i.test(m.text()))fail(m.text())})
      await page.addInitScript(proof)
      await page.addInitScript({content:source(options,at,rounds)})
      await page.goto(url+'/sandbox.html?flight=spaceport',{waitUntil:'domcontentloaded',timeout})
      await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:250,timeout})
      const {frame:f,trace,errors,gpu}=await page.evaluate(()=>({
        frame:window.__routeLog.frames.at(-1),errors:window.__routeLog.errors,gpu:window.__routeLog.gpu,trace:window.__hidden}))
      save('proof',{frame:f,trace,errors,gpu})
      report.gpu=gpu
      for(const error of [...errors,...trace.errors])fail(error)
      if(!f?.active||!f.whole||!f.low||!f.tiles?.covered||f.index!==at||f.mission!=='spaceport'||
        f.theme!=='alpine'||f.render.join()!==trace.size?.join()||Math.abs(f.level-f.requested)>.001||
        !f.projection?.every(Number.isFinite)||!f.view?.every(Number.isFinite)||
        v.lowStreet&&!(f.cameraHeight>5&&f.clearance>5))throw Error('Unproven city pose')
      report.reused=check(trace.street,trace.samples.map(s=>s.arm==='primed'))
      report.evidence=estimate(trace)
      report.scope='Single held terminal queue after actual travel. Exact draw signatures and all four targets plus depth. Includes readback. No FPS.'
    }else{
      const s=!!v.reverse,plan=[false,s,!s,!s,s]
      await page.addInitScript(moving,plan)
      let drain,navigation
      const logs=await runRoutes({...options,page,url,timeout,modes:plan.map(()=>mode),onLog:async log=>{
        save('pass-'+log.sequence,log)
        if(!log.sequence&&v.trace){
          const cdp=await page.context().newCDPSession(page)
          await cdp.send('Performance.enable')
          navigation=(await cdp.send('Performance.getMetrics')).metrics.find(m=>m.name==='NavigationStart').value
          drain=await taskTrace(browser,true)
        }
      }})
      const events=await drain?.()
      if(events)save('tasks',events)
      for(const [i,log] of logs.entries()){
        report.gpu??=log.gpu
        for(const err of [...log.errors,...matchRoutes(logs[0],log)])fail(err)
        if(log.frames.some((f,j)=>f.render.join()!==logs[0].frames[j]?.render?.join()))fail('Different internal dimensions')
        const rows=log.frames.slice(1),n=rows.length
        const reused=check(rows.map(f=>f.street),rows.map(()=>plan[i]))
        const avg=k=>rows.reduce((a,f)=>a+f[k],0)/n
        const row={sequence:i,cold:i===0,trial:plan[i],ms:avg('dt'),callbackMs:avg('cpu'),p95:log.timing.p95,
          calls:avg('calls'),active:avg('activeMeshes'),reused:reused/n,issues:log.issues}
        if(events&&i){
          const prefix='flight-matrix-'+i+'-'
          const marks=events.map(e=>e.name.startsWith(prefix)?{...e,name:e.name.replace(prefix,'flight-cpu-')}:e)
          const start=log.frames[0].mark,end=rows.at(-1).mark
          const tasks=taskReport(marks,{before:{NavigationStart:navigation},start,stop:end},
            {start,end,frames:n,windows:[{phase:'route',start,end}]})
          row.threadMs=tasks.cpuMs==null?null:tasks.cpuMs/n
          row.tasks=tasks.tasks;row.ticks=tasks.wholeWithTicks
        }
        report.rows.push(row)
      }
      report.scope='Cold reference then four warm passes, same browser. Thread ticks only for wholly contained page tasks with ticks. Ongoing streaming can change draw counts. Submission clocks include waits.'
    }
    if(!report.gpu||!v.software&&/swiftshader|llvmpipe|software/i.test(report.gpu))fail('Unexpected renderer')
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    save('street-pass',report)
    console.log(JSON.stringify(report))
  }
  if(report.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
