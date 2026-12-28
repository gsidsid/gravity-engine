// Node 24. Run in apps/web, separately from instrumentation that owns timers.
// node scripts/flight-study/terrain-resolve.mjs BUILD dune NEW_DIR --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {source} from './hidden-cost.mjs'
import {saveSeed} from './terrain-rate-page.mjs'
import {captureContact,contactPrograms,resolveContact,contactError} from './terrain-resolve-page.mjs'
import {packedContact} from './terrain-resolve-packed.mjs'

export function resolveSource(options,at,rounds){
  let text=source(options,at,1)
  const loader=options.packed?'fs=>('+packedContact+')(('+contactPrograms+')(fs))':contactPrograms
  function once(marker,replacement){
    if(text.split(marker).length!==2)throw Error('Changed hidden replay anchor '+marker)
    text=text.replace(marker,()=>replacement)
  }
  const before=(marker,replacement)=>once(marker,replacement+'\n'+marker)
  before('const target=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)',
    'if(lumen.wide&&engine.getColorWrite()&&all.every((a,i)=>gl.getParameter(gl.DRAW_BUFFER0+i)===a)){gl.drawBuffers(one);lumen.wide=false}')
  before('const tap=(name,observe)=>{','let resolveHook=null')
  once('observe(...args);return original.apply(this,args)',
    'observe(...args);if(tracking&&resolveHook?.(name,original,args,program))return;return original.apply(this,args)')
  before('const pack=depthReader(gl,w,h)','const restore=('+saveSeed+')(gl,w,h,target,report);healthy()')
  before('const walls=liveWalls?signature.filter',[
    'return ('+resolveContact+')({gl,w,h,ids,target,report,all,signature,clear,restore,read,original,next,healthy,check,',
    'intercept(fn){resolveHook=fn},draw(){count=0;tracking=true;try{draw()}finally{tracking=false}',
    "check(count===signature.length&&mismatch<0,'Changed contact stream '+count+' '+mismatch)}},"+loader+','+rounds+','+contactError+')'
  ].join('\n'))
  return '('+captureContact+')();\n'+text
}

export function resolveResults(log){
  const {report:r,options:o,frame:f,at,viewport:v,rounds,gpu}=log,d=r?.resolve
  if(!r?.done||r.errors.length||log.routeErrors.length||!gpu||
     !log.software&&/swiftshader|llvmpipe|software/i.test(gpu)||
     !f?.active||!f.whole||!f.low||f.index!==at||!f.tiles?.covered||
     f.mission!==o.query.split('&')[0]||f.theme!==(o.site==='dune'?'dune':'alpine')||
     Math.abs(f.level-f.requested)>.001||!Number.isFinite(f.level+f.requested)||
     !f.projection?.every(Number.isFinite)||!f.view?.every(Number.isFinite)||
     f.output.join()!==[v.width,v.height].join()||f.output.join()!==f.render.join()||r.size.join()!==f.render.join())
    throw Error('Wrong camera, device or scene')
  if(!d?.restored||!d.winners||d.winners>r.covered||d.disjoint||d.pending!==0||
      !!d.packed!==!!o.packed||d.programs.length!==(o.packed?4:5)||d.arms.map(a=>a.key).join()!=='clone,mark,frozen,live'||
      d.warmup.map(s=>s.key).join()!=='stock,clone,mark,live,frozen,stock')throw Error('Incomplete contact proof')
  const result={}
  for(const [position,arm] of d.arms.entries()){
    if(arm.pairs.length!==rounds)throw Error('Missing pairs '+arm.key)
    const error=d.warmup.find(s=>s.key===arm.key).error
    if(arm.key==='clone'&&error.changed||arm.key==='mark'&&error.changed!==d.winners||
       arm.key!=='mark'&&error.changed>=d.winners)throw Error('Missing contact response '+arm.key)
    const pairs=arm.pairs.map((samples,i)=>{
      const reversed=(position+i)&1
      const expected=(j)=>reversed^Number(j===1||j===2)?arm.key:'stock'
      if(samples.length!==4||samples.some((s,j)=>s.key!==expected(j)||
         s.error.changed!==(s.key==='stock'?0:error.changed)||
         !(Number.isFinite(s.wall)&&s.wall>=s.submit&&s.submit>=0&&s.wall>0)||
         d.timer&&!(Number.isFinite(s.gpu)&&s.gpu>=0)))throw Error('Invalid bracket '+arm.key)
      const saving=field=>(reversed?-1:1)*(samples[0][field]+samples[3][field]-samples[1][field]-samples[2][field])*.5
      const baseline=field=>samples.filter(s=>s.key==='stock').reduce((sum,s)=>sum+s[field]*.5,0)
      return {wall:baseline('wall'),wallSaved:saving('wall'),submitSaved:saving('submit'),
        gpu:d.timer?baseline('gpu'):null,gpuSaved:d.timer?saving('gpu'):null}
    })
    result[arm.key]={error,exact:error.changed===0,pairs}
  }
  return result
}

async function main(){
  const arg={type:'string'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,steps:arg,at:arg,width:arg,warm:arg,rounds:arg,channel:arg,timeout:arg,software:{type:'boolean'},packed:{type:'boolean'},
  }})
  const query={forest:'forest&day=7',dune:'dune'}
  const mode=v.mode??'timed',steps=Number(v.steps??120),warm=Number(v.warm??45),width=Number(v.width??1280)
  const at=Number(v.at??steps/(mode==='zoom'?4:2)),rounds=Number(v.rounds??3),timeout=Number(v.timeout??480000)
  const valid=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b
  if(!out||!Object.hasOwn(query,site)||!['timed','zoom'].includes(mode)||
     !valid(steps,4,656)||steps%4||!valid(warm,1,1200)||!valid(at,1,steps)||!valid(width,320,2048)||
     !valid(rounds,1,12)||!valid(timeout,1000,3600000))throw Error('Expected BUILD forest|dune NEW_DIR [--channel chrome --rounds 3 --mode timed --at 60]')
  const options={query:query[site],site,mode,steps,warm,rate:30,speed:160,lowStreet:false,settle:true,packed:!!v.packed}
  const content=resolveSource(options,at,rounds)
  const viewport={width,height:Math.round(width*9/16)},args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const log={build,options,at,rounds,viewport,args,software:!!v.software,errors:[],
    scope:'One held opaque pass. Full-rate contact only. Stamp replaces the material with an invalid colour. Frozen repays raster and depth but reuses the captured interpolants. Live regenerates them with '+(v.packed?'one 64-byte approximate pass':'two 64-byte passes at full precision')+'. Changing any foreign pixel or depth fails. Contact colour differences are reported explicitly. Timers span the entire opaque group.'}
  const fail=e=>log.errors.push(String(e.stack||e).slice(0,2200))
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    log.browser=browser.version()
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+options.query,{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__hidden?.done||window.__routeLog?.done,null,{polling:200,timeout})
    Object.assign(log,await page.evaluate(async()=>{
      await window.__contactDrain?.()
      const {gpu,frames,launch,startup,errors,route}=window.__routeLog
      return {report:window.__hidden,gpu,launch,startup,routeErrors:errors,frame:frames.at(-1),evidence:route?.evidence}
    }))
    log.routeErrors.forEach(fail)
    log.report.errors.forEach(fail)
    if(!log.errors.length)log.results=resolveResults(log)
  }catch(e){fail(e)}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'terrain-resolve.json'),JSON.stringify(log,null,2))
    console.log(JSON.stringify({site,mode,at,gpu:log.gpu,winners:log.report?.resolve?.winners,
      quality:log.report?.resolve?.quality,warmup:log.report?.resolve?.warmup?.map(s=>[s.key,s.error]),errors:log.errors}))
    for(const [key,a] of Object.entries(log.results??{})){
      const saved=k=>a.pairs.map(s=>s[k]===null?null:Math.round(100*s[k])/100)
      console.log(key,'exact',a.exact,'wall saved',saved('wallSaved'),'gpu saved',saved('gpuSaved'))
    }
    if(log.errors.length)process.exitCode=1
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
