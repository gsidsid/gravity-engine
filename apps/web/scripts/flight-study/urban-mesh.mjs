// CPU attribution on the real production route. Low resolution keeps Linux
// software runs cheap. Use the same resolution and camera for comparisons.
// node scripts/flight-study/urban-mesh.mjs BUILD city OUT --software --width 480 --steps 24 --rate 6 --warm 8 --timeout 900
// Add --coverage 8 for sparse real draw queries. Never infer frame rates here.
// Separately, --paired compares disabled suppression on adjacent poses.
// With --paired --hidden also suppress invisible empty mobile port tiers.
import { mkdirSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { cpus,platform,totalmem } from 'node:os'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { runRoutes } from './route.mjs'
import { recordMeshes } from './urban-mesh-page.mjs'

const flag={type:'boolean'},string={type:'string'}
const {values,positionals:[build,site,directory]}=parseArgs({allowPositionals:true,options:{
  width:string,steps:string,warm:string,rate:string,speed:string,timeout:string,modes:string,
  software:flag,native:flag,channel:string,executablePath:string,lowStreet:flag,
  sample:string,coverage:string,paired:flag,hidden:flag,
}})
if(!directory)throw Error('Expected BUILD SITE NEW_DIRECTORY')
if(values.paired&&(values.sample||values.coverage))throw Error('--paired omits method attribution and coverage')
if(values.hidden&&!values.paired)throw Error('--hidden requires --paired')
const sample=Number(values.sample??4),coverage=Number(values.coverage??0),steps=Number(values.steps??120)
const modes=(values.modes||'timed,zoom').split(',')
if(!Number.isInteger(sample)||sample<1||sample>steps||!Number.isInteger(coverage)||coverage<0||coverage>steps||
   !modes.every(m=>['timed','zoom'].includes(m)))throw Error('Expected timed,zoom and positive integer sampling intervals within route length (coverage=0 disables queries)')
const rounded=x=>Math.round(x*100)/100
function summarize(rows){
  const ordinary=rows.filter(f=>!f.inspect&&!f.query)
  const median=key=>{
    const a=ordinary.map(f=>f[key]).sort((a,b)=>a-b)
    return a.length?rounded((a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2):null
  }
  const samples=rows.filter(f=>f.inspect),groups={},queries={}
  for(const f of samples)for(const [family,b] of Object.entries(f.groups)){
    const out=groups[family]??={}
    for(const key of ['scene','disabled','hidden','offLayer','eligible','active','always','refreshCopies','submissions','empty','work'])
      out[key]=(out[key]??0)+b[key]
    for(const [key,method] of Object.entries(b.methods)){
      out[key]=(out[key]??0)+method.ms
      out[key+'Calls']=(out[key+'Calls']??0)+method.count
    }
  }
  for(const group of Object.values(groups))for(const key of Object.keys(group))group[key]=rounded(group[key]/samples.length)
  for(const f of rows)if(f.query)for(const [family,b] of Object.entries(f.groups)){
    if(!b.submissions)continue
    const out=queries[family]??={}
    for(const key of ['submissions','queried','resolved','noSamples','work','noSampleWork'])out[key]=(out[key]??0)+b[key]
  }
  return {frames:rows.length,ordinary:ordinary.length,medianEval:median('evaluate'),medianSubmit:median('submit'),
    samples:samples.length,meanPerSample:groups,queryTotals:queries}
}
mkdirSync(directory)
const save=(key,data)=>writeFileSync(join(directory,key+'.json'),JSON.stringify(data))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const args=['--enable-gpu','--mute-audio']
if(values.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(platform()==='darwin'&&!values.native)args.push('--use-angle=metal')
const failures=[]
let browser
try{
  const executablePath=values.executablePath
  browser=await chromium.launch({args,channel:executablePath?undefined:values.channel||'chromium',executablePath})
  const width=Number(values.width??1280)
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  save('host',{build,site,args,values,platform:platform(),cores:cpus().length,cpu:cpus()[0].model,ram:totalmem(),version:browser.version()})
  page.on('pageerror',e=>failures.push(String(e).slice(0,500)))
  page.on('crash',()=>failures.push('Crash'))
  page.on('console',m=>{
    if(/context lost|CONTEXT_LOST_WEBGL|INVALID_|gpu process|uncaught|framebuffer|shader failed/i.test(m.text()))
      failures.push(m.text().slice(0,500))
  })
  await page.addInitScript(recordMeshes,{sample,coverage,paired:values.paired,hidden:values.hidden})
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,modes,steps,
    rate:Number(values.rate??30),warm:Number(values.warm??45),speed:Number(values.speed??160),
    timeout:Number(values.timeout??210)*1000,lowStreet:values.lowStreet})
  for(const log of logs)save(log.mode,log)
  const trace=await page.evaluate(async()=>{
    for(let i=0;i<5;i++){
      window.__urbanMeshPoll?.()
      if(!window.__urbanMeshes?.unresolved)break
      await new Promise(r=>requestAnimationFrame(r))
    }
    return window.__urbanMeshes
  })
  save('meshes',trace)
  if(trace.missing.length)failures.push('Absent hooks '+trace.missing.join(','))
  const summary={}
  for(const log of logs){
    const frames=trace.frames.filter(f=>f.mode===log.mode)
    if(log.errors.length)failures.push(...log.errors)
    if(frames.length!==steps||frames.some((f,i)=>f.index!==i+1||!f.active))
      failures.push('Incomplete main camera trace '+log.mode+' '+frames.length+'/'+steps)
    if(values.paired){
      const control=frames.filter(f=>!f.trial),trial=frames.filter(f=>f.trial)
      if(control.length!==trial.length||!trial.length||trial.some(f=>!Number.isInteger(f.skipped)))
        failures.push('Missing candidate calls '+log.mode)
      const skipped=trial.reduce((n,f)=>n+f.skipped,0)/trial.length
      const idle=trial.reduce((n,f)=>n+f.idle,0)/trial.length
      summary[log.mode]={control:summarize(control),trial:summarize(trial),skipped,idle}
      console.log(log.mode,summary[log.mode])
      continue
    }
    const s=summary[log.mode]=summarize(frames)
    if(!s.samples||!Object.values(s.meanPerSample).some(g=>g.submissions&&g.renderCalls&&g.readyCalls))
      failures.push('Missing mesh calls '+log.mode)
    if(coverage&&!Object.values(s.queryTotals).some(g=>g.resolved))failures.push('No coverage responses '+log.mode)
    console.log(log.mode,s.medianEval,s.medianSubmit,s.samples,log.issues)
    console.table(Object.entries(s.meanPerSample).map(([family,g])=>({family,scene:g.scene,disabled:g.disabled,
      hidden:g.hidden+g.offLayer,active:g.active,copiesRefit:g.refreshCopies,ready:g.ready,world:g.world,
      bounds:g.bounds,activate:g.activate,render:g.render,draws:g.submissions,empty:g.empty,zero:s.queryTotals[family]?.noSamples})))
  }
  save('summary',summary)
  if(failures.length){
    console.error(failures.slice(0,4))
    process.exitCode=1
  }
}finally{
  save('failures',failures)
  await browser?.close()
  await server.close()
}
