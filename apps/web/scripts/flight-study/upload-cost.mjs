// Broken-image causal diagnostic. --blank cancels the draw calls in every
// measured arm so a stale texture cannot change the shading workload.
// node scripts/flight-study/upload-cost.mjs BUILD forest NEW_DIR --channel chrome --blank
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {cpus,platform} from 'node:os'
import {runRoutes} from './route.mjs'
import {recordCuts} from './ablate-page.mjs'
import {compareCuts} from './ablate-results.mjs'
import {recordUploads} from './upload-page.mjs'

export function verifyUploads(log,arm,info){
  if(!info?.done||arm!==info.arm||log.frames[0].cut.upload||!['stock','atlas','links','both'].includes(arm))
    throw Error('Missing restore or invalid first frame')
  let restored=0,restoredBytes=0,bytes=0
  const totals={}
  for(const frame of log.frames.slice(1)){
    for(const phase of ['chart','gap']){
      const t=frame.cut.upload[phase]
      for(const [key,[n,b,ms,held]] of Object.entries(t)){
        const atlas=key==='body'||key==='branch'
        const hide=arm==='both'||arm===(atlas?'atlas':'links')
        if(!['body','branch','root','slot'].includes(key)||!(n>0&&b>0&&ms>=0)||!Number.isFinite(ms)||
            !Number.isInteger(n)||!Number.isInteger(b)||held!==(hide?n:0))throw Error('Unexpected '+key+' upload')
        const a=totals[key]??={calls:0,bytes:0,held:0,chartMs:0,gapMs:0}
        a.calls+=n;a.bytes+=b;a.held+=held;a[phase+'Ms']+=ms/log.steps
        bytes+=b
        restored+=held
        if(hide)restoredBytes+=b
      }
    }
  }
  if(!totals.body||!totals.branch||!totals.slot||!totals.root)throw Error('Inactive upload path')
  if(info.bytes!==bytes||info.restored!==restored||info.restoredBytes!==restoredBytes||
    !Number.isFinite(info.restoreMs)||info.restoreMs<0)throw Error('Unbalanced restoration')
  return totals
}

export function summarize(logs,arms,trace,blank,software){
  const {errors,rows}=compareCuts(logs,arms.map(()=>blank?'blank':'stock'),trace,{bracket:false})
  if(trace?.uploads?.length!==arms.length)errors.push('Incomplete uploads')
  for(const row of rows){
    const log=logs[row.i],arm=row.treatment=arms[row.i]
    if(!log.gpu||!software&&/swiftshader|llvmpipe|software/i.test(log.gpu))errors.push('Unexpected GPU')
    try{row.textures=verifyUploads(log,arm,trace.uploads[row.i])}
    catch(e){errors.push(row.i+' '+e.message)}
    row.replacements=log.frames.at(-1).woods.grown-log.frames[0].woods.grown
  }
  if(!errors.length)for(const r of rows){
    if(r.treatment==='stock')continue
    const controls=rows.filter(c=>c.mode===r.mode&&c.treatment==='stock')
    const left=controls.findLast(c=>c.i<r.i),right=controls.find(c=>c.i>r.i)
    if(!left||!right){errors.push('Missing stock bracket');continue}
    r.controls=[left.i,right.i]
    r.delta={}
    const w=(r.i-left.i)/(right.i-left.i)
    for(const k of ['ms','cpu','prepare','outside','draws','indices','replacements']){
      const a=left[k]-r[k],b=right[k]-r[k]
      r.delta[k]={left:a,right:b,mix:(1-w)*a+w*b}
    }
  }
  return {errors,rows,description:'Broken-image intervention. Positive delta means less wall time or work than stock. Both arms copied every observed Woods subimage. Deferred writes are replayed before the next warmup. Chart and gap are milliseconds per frame inside the engine upload method, calls and bytes are totals. Worker demand and drawn coverage can vary. Never sum the arms.'}
}

async function main(){
  const flag={type:'boolean'},arg={type:'string'}
  const {values:v,positionals:[build,site,dir]}=parseArgs({allowPositionals:true,options:{
    software:flag,channel:arg,steps:arg,rate:arg,width:arg,warm:arg,modes:arg,timeout:arg,reverse:flag,blank:flag,
  }})
  if(!dir||site!=='forest')throw Error('Use BUILD forest NEW_DIR')
  const width=Number(v.width??1280),steps=Number(v.steps??60),warm=Number(v.warm??24)
  const modes=(v.modes||'timed,zoom').split(',')
  if(modes.some(x=>!['timed','zoom'].includes(x))||new Set(modes).size!==modes.length)throw Error('Invalid modes')
  const order=['stock','atlas','links','both','stock']
  if(v.reverse)order.reverse()
  const arms=modes.flatMap(()=>order)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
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
    save('host',{cpu:cpus()[0].model,cores:cpus().length,platform:platform(),version:browser.version(),
      args,build,site,v,arms,modes,width,steps,warm})
    await page.addInitScript(recordUploads,arms)
    await page.addInitScript(recordCuts,arms.map(()=>v.blank?'blank':'stock'))
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,
      modes:modes.flatMap(mode=>order.map(()=>mode)),steps,rate:Number(v.rate??steps/4),warm,
      timeout:Number(v.timeout??360)*1000,settle:true,onLog(log){
        save('pass-'+log.sequence,log)
        console.log(log.sequence,log.mode,arms[log.sequence],log.timing?.p50,log.errors.slice(0,1))
      }})
    const trace=await page.evaluate(()=>window.__cuts)
    save('trace',trace)
    const report=summarize(logs,arms,trace,v.blank,v.software)
    save('cuts',report)
    if(report.errors.length){console.log(report.errors.slice(0,8));process.exitCode=1}
    else for(const r of report.rows)console.log(r.mode,r.treatment,r.ms,r.delta?.ms)
  }finally{
    await browser?.close()
    await server.close()
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
