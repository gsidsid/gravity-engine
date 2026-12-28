// One cold browser per invocation. Use a fresh output path. Default passive
// never inserts extra draws, fences or waits into the launch itself.
// DEBUG=pw:browser node scripts/flight-study/cold-launch.mjs BUILD dune OUT --channel chrome
// ... --capacity                           passive, align with cold-pressure.mjs
// ... --mode cold                         first uses, large uploads
// ... --mode strict --from 9 --to 10       all tracked commands, frame interval
// ... --mode strict --from whole           start the frame after first whole
// ... --mode cube-before                    sham drain before first TILED cube
// ... --mode cube-after                     separate the triangle and the city
// Intrusive drains can eliminate a scheduling-dependent failure. A lost
// context with multiple pending operations must not be attributed to one.
import { mkdirSync,writeFileSync,appendFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { randomUUID } from 'node:crypto'
import { coldPage,gpuCheckpoint } from './cold-page.mjs'
import { reflectedBurst,checkBurst } from './cold-burst.mjs'

export function interval(log){
  const {end,ring,programs}=log
  if(!end)return {state:'unfinished'}
  const state=log.status
  const pending=end.op-end.retired
  const tail=ring.filter(row=>row&&row.op>end.retired&&row.op<=end.op).sort((a,b)=>a.op-b.op)
  const exact=state==='lost'&&pending===1&&tail.length===1&&end.detail?.stage==='after'&&end.detail.row?.op===end.op
  const explain=r=>r&&({...r,shaders:programs[r.program]?.shaders})
  return {state,frame:end.frame,turn:end.turn,retired:end.retired,through:end.op,pending,
    missing:pending-tail.length,isolated:exact?explain(tail[0]):null,
    firstPending:tail.length===pending?explain(tail[0]):null,lastIssued:explain(end.last),
    firstUses:tail.filter(a=>a.first).map(explain),largeUploads:tail.filter(a=>a.bytes>=1048576),
    detail:end.detail}
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    mode:arg,width:arg,timeout:arg,post:arg,from:arg,to:arg,keep:arg,threshold:arg,software:flag,channel:arg,prune:flag,capacity:flag,headed:flag,
  }})
  const options={mode:v.mode??'passive',from:['covered','whole'].includes(v.from)?v.from:Number(v.from??1),
    to:Number(v.to??1000000),post:Number(v.post??3),keep:Number(v.keep??16384),threshold:Number(v.threshold??1048576)}
  const width=Number(v.width??1280),timeout=Number(v.timeout??390)*1000
  const query={city:'spaceport',forest:'forest&day=7',dune:'dune'}[site]
  const cube=['cube-before','cube-after'].includes(options.mode)
  if(v.capacity){
    if(options.mode!=='passive'||v.prune||v.software)throw Error('--capacity requires unmodified hardware passive capture')
    options.capacity=true
  }
  if(cube&&(site!=='city'||v.from||v.to||v.threshold))
    throw Error('Cube checkpoints require city and no frame or upload filters')
  if(!query||!out||!cube&&!['passive','cold','strict'].includes(options.mode)||width>4096||options.keep>100000||
    (typeof options.from==='number'&&(!Number.isInteger(options.from)||options.from<1||options.from>options.to))||
    ![options.post,options.to,options.keep,options.threshold,width,timeout].every(n=>Number.isSafeInteger(n)&&n>0))
    throw Error('Use BUILD forest|city|dune NEW_DIR [--channel chrome] [--mode passive|cold|strict|cube-before|cube-after] [--from 1|covered|whole] [--to 10]')
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  mkdirSync(out)
  const stamp=v.capacity?{startedAt:Date.now(),runId:randomUUID(),buildId:(await import('./suite-identity.mjs')).buildIdentity(build)}:undefined
  const finish=v.capacity?await (await import('./suite-capacity.mjs')).startCapacity(out,stamp,{maxRetry:5}):undefined
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const viewport={width,height:Math.round(width*9/16)}
  const log={...stamp,site,build,options,args,viewport,headed:!!v.headed,errors:[],console:[],channel:v.channel??'chromium'}
  const fail=e=>{if(log.errors.length<20)log.errors.push(String(e.stack||e).slice(0,800))}
  let browser,page
  try{
    browser=await chromium.launch({channel:log.channel,args,headless:!v.headed})
    await finish?.attach(browser)
    log.version=browser.version()
    page=await browser.newPage({viewport,deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('crash',()=>fail('Browser page crashed'))
    page.on('console',msg=>{
      if((msg.type()==='error'||/GL_INVALID|CONTEXT_LOST|WebGL:|GPU stall|context lost/i.test(msg.text()))&&log.console.length<50)
        log.console.push(msg.text().slice(0,500))
    })
    await page.exposeFunction('__coldMark',row=>{
      // Durable breadcrumbs for renderer exits, independent of the final page read.
      appendFileSync(join(out,'marks.jsonl'),JSON.stringify({wall:Date.now(),...row})+'\n')
    })
    log.prune=!!v.prune
    const extra=v.prune?','+(await import('./terrain-prune.mjs')).pruneTerrain:''
    await page.addInitScript({content:'('+coldPage.toString()+')('+JSON.stringify(options)+','+gpuCheckpoint.toString()+extra+')'})
    if(finish)log.begin=Date.now()
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+query,
      {waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__cold?.status&&window.__cold.status!=='opening',null,{timeout,polling:100})
  }catch(e){fail(e)}
  finally{
    if(finish)log.end=Date.now()
    if(page&&!page.isClosed())log.trace=await page.evaluate(()=>window.__cold).catch(fail)
    // Persist the original trace before attempting post-game calibration.
    if(finish)writeFileSync(join(out,'cold.json'),JSON.stringify(log))
    try{await finish?.freeze(browser)}
    finally{await browser?.close();await server.close();await finish?.()}
    if(log.trace){
      if(v.prune){
        const p=log.trace.prune
        console.log('Terrain programs',JSON.stringify(p))
        if(!p?.replaced||p.replaced!==p.eligible||p.errors.length)fail('No complete terrain transformation')
      }
      log.summary=interval(log.trace)
      if(cube){
        log.cube=reflectedBurst(log.trace)
        log.invalid=checkBurst(log.trace,options.mode)
        for(const problem of log.invalid)fail(problem)
        const b=log.cube
        console.log('Cube',JSON.stringify({...b,programs:undefined}))
      }
      log.trace.ring.sort((a,b)=>a.op-b.op)
      if(!v.software&&/swiftshader|llvmpipe/i.test(log.trace.renderer))fail('Unexpected software renderer')
    }
    if(log.trace?.status!=='ready'||log.errors.length)process.exitCode=1
    writeFileSync(join(out,'cold.json'),JSON.stringify(log))
    const s=log.summary
    console.log(JSON.stringify({site,mode:options.mode,renderer:log.trace?.renderer,errors:log.errors,
      state:s?.state,frame:s?.frame,retired:s?.retired,pending:s?.pending,isolated:s?.isolated,
      firstUses:s?.firstUses?.slice(-5),lastIssued:s?.lastIssued,checkpoints:log.trace?.checkpoints,
      lastFrames:log.trace?.frames.slice(-3)}))
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
