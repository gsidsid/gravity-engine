// node scripts/flight-study/urban-regions.mjs BUILD OUT --lowStreet --channel chrome
// One fresh browser per direction. Add --reverse for counterbalanced controls.
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'
import {cpus} from 'node:os'
import {preview} from 'vite'
import {chromium} from 'playwright'
import {runRoutes} from './route.mjs'
import {recordCuts} from './ablate-page.mjs'
import {recordRegions} from './regions-page.mjs'
import {urbanBundles} from './urban-regions-source.mjs'
import {recordUrban} from './urban-regions-page.mjs'
import {variant,summarize} from './urban-regions-report.mjs'

const arg={type:'string'},flag={type:'boolean'}
const {values:v,positionals:[build,out]}=parseArgs({allowPositionals:true,options:{
  arms:arg,width:arg,warm:arg,steps:arg,rate:arg,channel:arg,timeout:arg,modes:arg,
  software:flag,reverse:flag,lowStreet:flag,
}})
const width=Number(v.width??1280),steps=Number(v.steps??40),warm=Number(v.warm??18)
const modes=(v.modes??'timed,zoom').split(',')
const arms=(v.arms??'stock,blank,boroughs-blank,selection-blank,stream-blank,land-blank,district-blank,blank,stock').split(',')
if(!out||modes.length>2||new Set(modes).size!==modes.length||modes.some(m=>!['timed','zoom'].includes(m))||
   arms.length>24||!Number.isInteger(width)||width<320||width>4096)throw Error('Use BUILD NEW_DIR [--lowStreet] [--arms stock,blank,selection-blank,blank,stock]')
if(v.reverse)arms.reverse()
const variants=modes.flatMap(()=>arms.map(variant)),bundles=urbanBundles(build)
const draws=variants.map(v=>v.draw)
const args=['--enable-gpu','--mute-audio']
if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(process.platform==='darwin')args.push('--use-angle=metal')
mkdirSync(out)
const save=(key,data)=>writeFileSync(join(out,key+'.json'),JSON.stringify(data))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
let browser
try{
  browser=await chromium.launch({channel:v.channel||'chromium',args})
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  save('host',{cpu:cpus()[0]?.model,cores:cpus().length,platform:process.platform,build,args,version:browser.version(),v,
    width,steps,warm,modes,arms,hooks:bundles.map(({file,hooks})=>({file,hooks}))})
  for(const {file,source} of bundles)await page.route('**/assets/'+file,route=>route.fulfill({contentType:'text/javascript',body:source}))
  await page.addInitScript({content:'('+recordUrban.toString()+')('+JSON.stringify(variants)+','+recordRegions.toString()+');('+
    recordCuts.toString()+')('+JSON.stringify(draws)+')'})
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site:'city',
    modes:modes.flatMap(m=>arms.map(()=>m)),steps,rate:Number(v.rate??steps/4),warm,settle:true,
    lowStreet:!!v.lowStreet,timeout:Number(v.timeout??390)*1000,
    onLog(log){
      save('pass-'+log.sequence,log)
      console.log(log.sequence,log.mode,variants[log.sequence].key,log.timing?.fps,log.errors.slice(0,2))
    }})
  const trace=await page.evaluate(()=>window.__cuts)
  save('trace',trace)
  const result=summarize(logs,variants,trace)
  save('urban',result)
  if(result.errors.length){console.error(result.errors.slice(0,6));process.exitCode=1}
  else for(const r of result.rows){
    const top=Object.entries(r.calls).filter(([k])=>k!=='chart').sort((a,b)=>b[1].ms-a[1].ms).slice(0,7)
      .map(([k,t])=>[k,Math.round(t.ms*10)/10])
    console.log(JSON.stringify({i:r.i,key:r.key,mode:r.mode,ms:r.ms,chart:r.chartMs,uploads:r.uploadMs,
      callbacks:r.callbacks,top,queue:r.queue,delta:r.delta?.chartMs}))
  }
}finally{await browser?.close();await server.close()}
