// node scripts/flight-study/wood-scatter.mjs BUILD forest NEW_DIR --channel chrome
// Add --verify for an untimed proof against both full resident textures.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {cpus,platform} from 'node:os'
import {runRoutes} from './route.mjs'
import {recordCuts} from './ablate-page.mjs'
import {compareCuts} from './ablate-results.mjs'
import {recordScatter} from './wood-scatter-page.mjs'
import {woodStaging} from '../../src/sandbox/genesis/woodStaging.ts'

export function auditAtlas(log,trace,arm,verify){
  if(trace?.arm!==arm||trace.shapes?.length!==2||log.frames[0].cut.atlas)throw Error('Invalid overlay')
  const expected=trace.shapes.reduce((s,[w,h],i)=>s+w*h*(i?16:4),0)
  if(!Number.isSafeInteger(expected)||expected<=0)throw Error('Invalid dimensions')
  const totals={frames:0,body:0,limb:0,bytes:0,gap:0,flushes:0,uploads:0,subimages:0,draws:0,
    staging:0,copyMs:0,flushMs:0,checked:0,consumers:{}}
  for(const f of log.frames.slice(1)){
    const t=f.cut.atlas
    const n=t.writes[0]+t.writes[1],bytes=t.bytes[0]+t.bytes[1]
    if(![...t.writes,...t.bytes,t.gap,t.flushes,t.uploads,t.subimages,t.draws,t.checked,t.staging]
        .every(x=>Number.isSafeInteger(x)&&x>=0)||t.checked!==(verify?expected:0)||t.gap>n||
      ![t.copyMs,t.flushMs].every(x=>Number.isFinite(x)&&x>=0)||t.consumers.length!==t.flushes||
      (!!n!==!!bytes)||t.flushes>n||!!t.flushes!==(!!n&&arm!=='stock')||
      t.uploads!==(['pbo','scatter','early'].includes(arm)?t.flushes:n)||
      t.subimages!==(arm==='scatter'?0:n)||t.staging<(['pbo','scatter','early'].includes(arm)?bytes:0)||
      arm==='early'&&(t.staging!==bytes||t.gap!==n||t.consumers.some(c=>!['entry','capacity'].includes(c)))||
      (arm==='scatter'?(t.draws<t.flushes||t.draws>t.flushes*2):t.draws!==0))throw Error('Unbalanced atlas turn '+f.index)
    if(n)totals.frames++
    totals.body+=t.writes[0];totals.limb+=t.writes[1];totals.bytes+=bytes
    for(const k of ['gap','flushes','uploads','subimages','staging','draws','checked','copyMs','flushMs'])totals[k]+=t[k]
    for(const c of t.consumers)totals.consumers[c]=(totals.consumers[c]??0)+1
  }
  if(!totals.body||!totals.limb||!totals.gap)throw Error('No real worker updates for both atlases')
  return totals
}
export function summarize(logs,arms,trace,verify,software){
  const {errors,rows}=compareCuts(logs,arms.map(()=>'stock'),trace,{bracket:false})
  if(trace?.scatter?.length!==arms.length)errors.push('Incomplete atlas interventions')
  for(const r of rows){
    const log=logs[r.i],arm=r.treatment=arms[r.i]
    if(!log.gpu||!software&&/swiftshader|llvmpipe|software/i.test(log.gpu))errors.push('Unexpected GPU')
    try{r.atlas=auditAtlas(log,trace.scatter[r.i],arm,verify)}
    catch(e){errors.push(r.i+' '+e.message)}
    r.replacements=log.frames.at(-1).woods.grown-log.frames[0].woods.grown
    if(verify)for(const key of ['ms','p50','p95','cpu','turnsPerSecond','prepare','renderCall','after','outside','budget30'])delete r[key]
  }
  if(!errors.length&&!verify)for(const r of rows){
    if(r.treatment==='stock')continue
    const local=rows.filter(c=>c.mode===r.mode&&c.treatment==='stock')
    const l=local.findLast(c=>c.i<r.i),h=local.find(c=>c.i>r.i)
    if(!l||!h){errors.push('Missing stock bracket');continue}
    r.controls=[l.i,h.i]
    r.delta={}
    const w=(r.i-l.i)/(h.i-l.i)
    for(const k of ['ms','cpu','prepare','renderCall','outside','draws','indices','replacements']){
      const a=l[k]-r[k],b=h[k]-r[k]
      r.delta[k]={left:a,right:b,mix:(1-w)*a+w*b}
    }
  }
  return {errors,rows,verify,description:verify?
    'Untimed proof. Both full resident atlases are checked against the initial readback updated from original source views after each turn. RG is expanded to RGBA on read. Worker arrivals can differ. Ignore all timing fields in raw logs.':
    'Full draws and live workers. Positive delta is less work or wall time than bracketing controls. Atlas counters and copy/flush milliseconds are pass totals. Uploads count host transfers. Subimages count resident patch calls. Private scatter draws are additional to scene calls. No readbacks in measured turns. Worker arrivals, the visible workload and GPU queue depth may vary.'}
}

async function main(){
  const flag={type:'boolean'},arg={type:'string'}
  const {values:v,positionals:[build,site,dir]}=parseArgs({allowPositionals:true,options:{
    software:flag,channel:arg,steps:arg,rate:arg,width:arg,warm:arg,modes:arg,timeout:arg,reverse:flag,verify:flag,arms:arg,
  }})
  if(!dir||site!=='forest')throw Error('Use BUILD forest NEW_DIR')
  const verify=!!v.verify,width=Number(v.width??1280),steps=Number(v.steps??60),warm=Number(v.warm??24)
  const modes=(v.modes||'timed,zoom').split(',')
  if(modes.some(x=>!['timed','zoom'].includes(x))||new Set(modes).size!==modes.length)throw Error('Invalid modes')
  const order=(v.arms||'queued,pbo,scatter').split(',')
  if(order.some(x=>!['queued','pbo','scatter','early'].includes(x))||new Set(order).size!==order.length)throw Error('Invalid arms')
  if(v.reverse)order.reverse()
  order.unshift('stock')
  if(!verify)order.push('stock')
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
    await page.addInitScript({content:'('+recordScatter.toString()+')('+JSON.stringify({arms,verify})+','+woodStaging.toString()+')'})
    await page.addInitScript(recordCuts,arms.map(()=>'stock'))
    page.on('pageerror',e=>{
      console.error(String(e).slice(0,600))
      // An uncaught draw or proof failure can interrupt Babylon's next
      // animation callback. Invalidate this pass without waiting minutes.
      void page.evaluate(()=>{
        const log=window.__routeLog
        if(log&&!log.done){log.errors.push('Aborted on page error');log.done=true}
      }).catch(()=>{})
    })
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,
      modes:modes.flatMap(mode=>order.map(()=>mode)),steps,rate:Number(v.rate??steps/4),warm,
      timeout:Number(v.timeout??360)*1000,settle:true,onLog(log){
        save('pass-'+log.sequence,log)
        console.log(log.sequence,log.mode,arms[log.sequence],verify?'proof':log.timing?.p50,log.errors.slice(0,1))
      }})
    const trace=await page.evaluate(()=>window.__cuts)
    save('trace',trace)
    const report=summarize(logs,arms,trace,verify,v.software)
    save('cuts',report)
    if(report.errors.length){console.log(report.errors.slice(0,8));process.exitCode=1}
    else for(const r of report.rows)console.log(r.mode,r.treatment,verify?r.atlas.checked:r.ms,r.delta?.ms)
  }finally{
    await browser?.close()
    await server.close()
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
