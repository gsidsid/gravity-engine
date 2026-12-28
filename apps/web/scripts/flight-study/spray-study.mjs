// Untimed same-draw proof on the untouched game:
// node scripts/flight-study/spray-study.mjs BUILD OUT --software --steps 16 --sample 4
// Separate warm runs on hardware: --time --treatment stock|share|foot|both
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {runRoutes} from './route.mjs'
import {sprayScript} from './spray-page.mjs'

const str={type:'string'},flag={type:'boolean'}
const {values:v,positionals:[build,dir]}=parseArgs({allowPositionals:true,options:{
  treatment:str,width:str,steps:str,rate:str,speed:str,sample:str,timeout:str,warm:str,channel:str,modes:str,
  software:flag,time:flag,settle:flag,
}})
const treatment=v.treatment??'both',steps=Number(v.steps??(v.time?120:16))
const sample=v.time?0:Number(v.sample??4),width=Number(v.width??320)
const modes=(v.modes??'timed,zoom').split(',')
if(!dir||!Number.isInteger(steps)||steps<1||!modes.every(m=>m==='timed'||m==='zoom')||
   new Set(modes).size!==modes.length||(v.time?v.sample!=null:sample<1||steps%sample))
  throw Error('Supply BUILD NEW_DIRECTORY with --time or an interval dividing the route')
const hook=sprayScript(treatment,sample)
mkdirSync(dir)
const save=(name,value)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(value,null,2))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const args=['--enable-gpu','--mute-audio']
if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(process.platform==='darwin')args.push('--use-angle=metal')
let browser
try{
  browser=await chromium.launch({channel:v.channel??'chromium',args})
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  await page.addInitScript(hook)
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site:'forest',
    steps,modes,rate:Number(v.rate??steps/4),speed:Number(v.speed??160),settle:!!v.settle,
    warm:Number(v.warm??(v.time?45:8)),timeout:Number(v.timeout??900)*1000})
  const trace=await page.evaluate(()=>window.__spray)
  save('spray',trace)
  const errors=trace.errors.slice()
  const summary={treatment,sample,errors,recognized:trace.recognized,planted:trace.planted,
    browser:browser.version(),args,modes:{},limits:sample?
      'Blocked same-draw point replay. Counts are source-level calls per referenced quad corner, before compiler or cache effects. No timing or image approval.':
      'Warm frame callbacks with shader-only treatment. Different runs can have different prepared vegetation and internal resolution.'}
  for(const log of logs){
    save(log.mode,log)
    errors.push(...log.errors)
    const rows=trace.rows.filter(r=>r.mode===log.mode)
    const result=summary.modes[log.mode]={gpu:log.gpu,issues:log.issues,draws:{}}
    if(v.time)result.timing=log.timing
    for(let i=sample||1;i<=steps;i+=sample||1){
      const woods=log.frames[i]?.woods,rings=rows.filter(r=>r.index===i&&r.category==='Woods')
      if(rings.length!==woods?.branchDraws||rings.reduce((n,r)=>n+r.count*r.copies/3,0)!==woods?.triangles)
        errors.push('Unmatched Woods at '+log.mode+' '+i)
    }
    for(const category of ['Woods','Grove','Meadow','Leaves','All']){
      const draws=rows.filter(r=>category==='All'||r.category===category)
      const sum=fn=>draws.reduce((n,r)=>n+fn(r),0)
      const report=result.draws[category]={draws:draws.length,indices:sum(r=>r.count*r.copies)}
      if(!sample||!draws.length)continue
      for(const k of ['vertices','clip','fields','early','queries','shared','skipped','remaining'])
        report[k]=sum(r=>r[k]??0)
      if(category!=='All'&&!trace.planted[category]||report.vertices*6!==report.indices*4||
         report.fields||report.clip)errors.push('Failed feedback '+log.mode+' '+category)
    }
  }
  if(!trace.rows.some(r=>r.category==='Woods'))errors.push('No sampled Woods')
  if(sample&&treatment!=='stock'&&!trace.rows.some(r=>r.shared||r.skipped))errors.push('No eligible lookup')
  save('summary',summary)
  console.log(JSON.stringify(summary))
  if(errors.length)process.exitCode=1
}finally{await browser?.close();await server.close()}
