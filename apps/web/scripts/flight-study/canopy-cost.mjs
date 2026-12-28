// node scripts/flight-study/canopy-cost.mjs BUILD NEW_DIR --steps 48 --sample 2 --width 1280
// Add --proof for the untimed attachment comparison. --software requires --proof.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes} from './route.mjs'
import {entrySource,replayOrder,installCost,crownControl} from './canopy-cost-page.mjs'
import {canopyVariant} from './canopy-variant.mjs'
import {compareSurfaces,depthReader} from './hidden-page.mjs'

export function costScript(o){
  return '('+installCost+')('+JSON.stringify(o)+','+
    [entrySource,canopyVariant,replayOrder,depthReader,compareSurfaces,crownControl].join(',')+')'
}

function stats(a){
  const n=a.length,s=a.slice().sort((x,y)=>x-y)
  return {n,mean:a.reduce((x,y)=>x+y,0)/n,median:s[Math.ceil(.5*n)-1],p95:s[Math.ceil(.95*n)-1]}
}

export function summarize(logs,trace,o){
  const rows={},errors=[...(trace?.errors??[])]
  if(!trace?.programs?.length||trace.pending!==0||trace.warm<logs.length)errors.push('Missing programs, warmup or unretired timers')
  if(trace?.frames?.length!==logs.length*o.steps/o.sample)errors.push('Incomplete or extra canopy replays')
  const lanes=o.hull?['control','prior','entry','bound']:['control','root','entry','both']
  for(const route of logs){
    errors.push(...route.errors)
    const {mode,sequence}=route
    const gpu=route.gpu
    if(!gpu||!o.software&&/swiftshader|llvmpipe|software/i.test(gpu))errors.push('Wrong GPU '+gpu)
    const samples=trace?.frames?.filter(f=>f.sequence===sequence&&f.mode===mode)??[]
    const row=rows[mode]={n:samples.length,gpu}
    if(samples.length!==o.steps/o.sample){errors.push(mode+' missing samples');continue}
    for(const [j,f] of samples.entries()){
      const index=(j+1)*o.sample,real=route.frames[index]
      if(f.index!==index||f.cards!==real?.woods?.drawn||!(f.cards>1)||
        f.w!==real?.render?.[0]||f.h!==real?.render?.[1])
        errors.push(mode+' unmatched live draw '+index)
    }
    row.cards=stats(samples.map(f=>f.cards))
    if(o.proof){
      if(samples.some(f=>!(f.writes>0)||Object.keys(f.ms).length))errors.push(mode+' invalid canopy proof')
      for(const name of [...lanes,'marker']){
        const all=samples.map(f=>f.changed[name])
        if(all.some(s=>s?.length!==5||s.some(n=>!Number.isSafeInteger(n)||n<0))){
          errors.push(mode+' missing attachments '+name)
          continue
        }
        row[name]=all[0].map((_,i)=>all.reduce((n,a)=>n+a[i],0))
        if(name!=='marker'&&row[name].some(Boolean))errors.push(mode+' changed attachments in '+name)
      }
      if(!row.marker?.some(Boolean))errors.push(mode+' no visible optimized fragment')
    }else{
      const names=o.hull?['stock','repeat',...lanes]:['stock','onePixel',...lanes]
      if(samples.some(f=>names.some(k=>!Number.isFinite(f.ms[k])||!(f.ms[k]>0))||
        Object.keys(f.ms).length!==names.length||Object.keys(f.changed).length)){
        errors.push(mode+' missing or nonpositive timer')
        continue
      }
      for(const name of names){
        const times=samples.map(f=>f.ms[name])
        const delta=samples.map(f=>(o.hull?f.ms.prior:f.ms.stock)-f.ms[name])
        row[name]={gpuMs:stats(times),savedMs:stats(delta),
          controlSavedMs:stats(samples.map(f=>(o.hull?f.ms.repeat:f.ms.control)-f.ms[name])),
          firstHalf:stats(samples.filter(f=>f.order.indexOf(name)<3).map(f=>f.ms[name])),
          lastHalf:stats(samples.filter(f=>f.order.indexOf(name)>=3).map(f=>f.ms[name]))}
      }
    }
  }
  return {rows,errors}
}

async function main(){
  const number={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,out]}=parseArgs({allowPositionals:true,options:{
    steps:number,sample:number,rate:number,width:number,timeout:number,warm:number,modes:number,
    channel:number,proof:flag,software:flag,hull:flag,
  }})
  const steps=Number(v.steps??48),width=Number(v.width??1280),height=Math.round(width*9/16)
  const sample=Number(v.sample??2),warm=Number(v.warm??24),rate=Number(v.rate??steps/4)
  const modes=(v.modes??'timed,zoom').split(',')
  if(!out||![steps,sample,warm,width].every(n=>Number.isInteger(n)&&n>0)||steps%sample||
    !v.proof&&steps/sample%12!==0||v.software&&!v.proof||new Set(modes).size!==modes.length||
    modes.some(m=>!['timed','zoom'].includes(m)))throw Error('Expected BUILD NEW_DIR, full sample intervals and 12 paired samples per timing block')
  const options={steps,width,height,sample,warm,rate,modes,proof:!!v.proof,software:!!v.software,hull:!!v.hull}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  mkdirSync(out)
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data,null,2))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  const report={options,args,errors:[],scope:'Repeated private canopy draws on identical live geometry, bindings, camera and pre-canopy depth. Original draw still runs. Private colors clear to zero, blending disabled. '+
    (v.hull?'Stock and control use the live candidate. Prior and repeat reconstruct the previous fragment path. Bound uses only the rejection and entry uses only the coarse hit specialization. '+
      (v.proof?'Exact differences per attachment including depth32f, marker paints rejected fragments. No timing.':
      'Paired GPU replay deltas use prior and repeat as their baselines, never a scissor. No FPS or image claims.'):
    v.proof?'Differences count pixels per attachment in RGBA16F, RGBA8 x3 and depth32f. Marker deliberately removes fast-path fragments. No timing.'
      :'GPU timer brackets a single replay only. Arms rotate in both orders. Control relinks the original. One-pixel scissor constrains raster and is not a pure vertex timer. No FPS or image claims.')}
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    report.browser=browser.version()
    await page.addInitScript({content:costScript(options)})
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,
      site:'forest',steps,rate,modes,warm,timeout:Number(v.timeout??900)*1000})
    for(const log of logs)save(log.mode,log)
    const trace=await page.evaluate(async()=>{
      const end=performance.now()+30000
      while(window.__canopyCost?.pending&&performance.now()<end){
        await new Promise(requestAnimationFrame)
        window.__pollCanopy()
      }
      return window.__canopyCost
    })
    if(trace)save('draws',trace)
    Object.assign(report,summarize(logs,trace,options))
    if(logs.length!==modes.length)report.errors.push('Missing route')
  }catch(e){report.errors.push(String(e.stack??e))}
  finally{
    save('summary',report)
    await browser?.close()
    await server.close()
  }
  console.log(JSON.stringify(report))
  if(report.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
