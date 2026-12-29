// Node 24, apps/web. Build with --matrix. Exactly one page renders at once.
// node scripts/flight-study/suite.mjs BUILD forest,dune OUT --headed --suite smoke
// Add --trial BUILD2 for both orders. Separate diagnostic replay: --work --film 8
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {randomUUID} from 'node:crypto'
import {scorerIdentity,buildIdentity} from './suite-identity.mjs'
import {cpus,totalmem,platform,release,arch} from 'node:os'
import {programme,standard,core,framing,matrixPoint,worldPath} from './suite-plan.mjs'
import {matrixPage} from './suite-page.mjs'
import {visibleTerrain,terrainExcused,sunCache} from './suite-visible.mjs'
import {planRoute} from './route-plan.mjs'
import {planStreet} from './route-street.mjs'
import {routeObstacles} from '../flight-paths.mjs'
import {observeSubmissions} from './vista-page.mjs'
import {classifyScreen,collectFeedback,installFeedback,screenBucket} from './screen-page.mjs'

export function inject(o){
  const modules=[visibleTerrain,terrainExcused,sunCache,framing,matrixPoint,worldPath,planRoute,planStreet,routeObstacles,
    ...(o.work?[observeSubmissions]:[]),...(o.screen?[classifyScreen,collectFeedback,installFeedback,screenBucket]:[])]
  return '('+matrixPage+')('+JSON.stringify(o)+',{'+modules.map(fn=>fn.name+':'+fn).join(',')+'})'
}
function save(dir,file,data){writeFileSync(join(dir,file+'.json'),JSON.stringify(data))}
export async function collect({build,o,out,headed,channel,software,timeout=240000,capacity=false,runId=randomUUID(),scorerId=scorerIdentity()}) {
  mkdirSync(out)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const args=['--enable-gpu','--mute-audio']
  if(software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(platform()==='darwin')args.push('--use-angle=metal')
  const host={build,runId,scorerId,buildId:buildIdentity(build),options:o,platform:platform(),release:release(),architecture:arch(),headed,software,args,
    cpus:cpus().length,cpu:cpus()[0]?.model,ram:totalmem(),started:Date.now()}
  if(capacity)host.capacity=true
  const finish=capacity?await (await import('./suite-capacity.mjs')).startCapacity(out,host,{maxRetry:5,align:true}):undefined
  const issues=[],files=[],films=new Map()
  let browser,page,server,log,last
  const fail=e=>{if(issues.length<16)issues.push(String(e?.stack??e).slice(0,690))}
  save(out,'host',host)
  try {
    server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
    browser=await chromium.launch({channel:channel??'chromium',headless:!headed,args})
    await finish?.attach(browser)
    host.browser=browser.version();save(out,'host',host)
    page=await browser.newPage({viewport:{width:o.width,height:o.height},deviceScaleFactor:1})
    if(finish)await page.exposeFunction('__matrixBoundary',()=>finish.boundary())
    page.on('pageerror',fail)
    if(o.lab)page.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|shader failed/i.test(m.text()))
        console.warn('lab',m.type(),m.text().slice(-560))
    })
    page.on('crash',()=>fail('Renderer crash'))
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer|shader failed/i.test(m.text()))fail(m.text())})
    await page.exposeFunction('__matrixShot',(id,pass,index,png)=>{
      if(!o.schedule.some(c=>c.id===id&&c.pass===pass)||!Number.isInteger(index)||index<0||index>o.steps)throw Error('Unknown screenshot')
      const key=id+'-'+pass+'-'+index+'.png'
      const raw=Buffer.from(png,'base64')
      if(raw.readUInt32BE(0)!==0x89504e47||raw.readUInt32BE(16)!==o.width||raw.readUInt32BE(20)!==o.height)throw Error('Invalid image')
      writeFileSync(join(out,key),raw,{flag:'wx'});films.set(key,index)
      return key
    })
    await page.exposeFunction('__matrixCell',(cell,index,state)=>{
      last=state
      if(index!==files.length||o.schedule[index]?.id!==cell.id||o.schedule[index]?.pass!==cell.pass)throw Error('Unexpected scenario')
      const file=cell.id+'-'+cell.pass
      if(o.film)for(const frame of cell.frames)if((frame.i%o.film===0||frame.i===o.steps)&&films.get(frame.image)!==frame.i)throw Error('Missing image')
      save(out,file,cell);files.push(file)
      save(out,'run',{...state,files,issues})
      const elapsed=cell.frames.at(-1).ms-cell.frames[0].ms
      console.log(o.site,file,'warm',Math.round(cell.warm.ms),'ms',o.work||o.film?'diagnostic':(elapsed/o.steps).toFixed(2)+' ms')
    })
    if(o.profile||o.durations){
      const {inspect}=await import('../flight-lab/inspect.mjs')
      await inspect({o,page,out,browser,save})
    }
    if(o.sentry){
      const {installSentry}=await import('../flight-lab/sentry.mjs')
      await page.addInitScript(installSentry,o.sentry)
    }
    const pairs=+process.env.LAB_PAIRS||0
    if(pairs){
      const {reprojectionPairs}=await import('../reprojection-pairs.mjs')
      await page.addInitScript(reprojectionPairs({count:8,images:2,ages:pairs===6?[1]:pairs>3?[1,2,3]:[pairs],skip:1,...(pairs>3?{kinds:pairs===6?['reprojected']:['partial'],fullControl:pairs===5}:{})}))
    }
    await page.addInitScript({content:inject(o)})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+o.query+(o.lab&&o.lab!=='stock'?'&renderLab='+encodeURIComponent(o.lab):'')+(process.env.LAB_VERTEX?'&vertexCheck='+encodeURIComponent(process.env.LAB_VERTEX):'')+(process.env.LAB_EYE?'&probeAnchor=eye':'')+(process.env.LAB_ANCHOR?'&anchorCheck='+encodeURIComponent(process.env.LAB_ANCHOR):'')+(process.env.LAB_VAULT_PART?'&vaultPart='+encodeURIComponent(process.env.LAB_VAULT_PART):'')+(o.lights?'&lightPair=1':'')+(o.underlay?'&underlay=1':'')+(o.rows?'&daylightRows=1':''),{waitUntil:'domcontentloaded',timeout})
    await page.bringToFront()
    await finish?.align(page)
    // Bound each individual scene, even for very long combinations.
    for(let n=0;n<o.schedule.length;n++){
      await page.waitForFunction(n=>window.__matrix?.done||window.__matrix?.completed>n,n,{timeout,polling:200})
      if(await page.evaluate(()=>window.__matrix.done))break
    }
    if(o.lights){
      const list=await page.evaluate(()=>window.__lightResults)
      for(const row of list)for(const k of ['candidate','reference'])if(row[k]){
        const file=k+'-'+row.id+'-'+row.index+'.png'
        writeFileSync(join(out,file),Buffer.from(row[k].split(',')[1],'base64'));row[k]=file
      }
      save(out,'lights',list)
      if(list.length!==o.steps*o.schedule.length)fail('Incomplete light pairs '+list.length)
    }
    if(pairs){
      const report=await page.evaluate(()=>globalThis.__labReprojectionReport)
      for(const p of report.pairs)for(const k of ['candidatePNG','referencePNG'])if(p[k]){
        const file=k+'-'+p.index+'.png'
        writeFileSync(join(out,file),Buffer.from(p[k].split(',')[1],'base64'));p[k]=file
      }
      save(out,'pairs',report)
      console.log(report.seen,'eligible',report.pairs.length,'pairs',report.rejected.length,'rejected')
    }
    if(o.profile)await page.stopInspection?.()
  }catch(e){fail(e)}finally{
    if(o.sentry&&page&&!page.isClosed()){
      const t=await page.evaluate(()=>window.__sentry).catch(fail)
      if(t)save(out,'sentry',t)
    }
    if(page&&!page.isClosed())log=await page.evaluate(()=>window.__matrix).catch(fail)
    await finish?.freeze(browser)
    await browser?.close().catch(fail)
    await server?.close().catch(fail)
    await finish?.()
  }
  log??=last??{errors:['No renderer output']}
  if(!log.done||log.completed!==o.schedule.length||files.length!==o.schedule.length)fail('Incomplete scenario set')
  if(!software&&(!log.device?.renderer||/software|llvmpipe|swiftshader/i.test(log.device.renderer)))fail('No accelerated renderer')
  const result={...log,issues,files,end:Date.now()}
  save(out,'run',result)
  console.log(JSON.stringify({folder:out,done:result.completed,errors:result.errors,issues:issues.slice(0,3)}))
  return result
}
const s={type:'string'},b={type:'boolean'}
export const options={
  capacity:b,trial:s,channel:s,headed:b,software:b,suite:s,steps:s,passes:s,warm:s,width:s,select:s,levels:s,film:s,screen:b,work:b,timeout:s,rounds:s,reverse:b,
}
export function plan(build,which,out,v){
  if(!out)throw Error('Expected BUILD MISSION[,MISSION]|core|all NEW_DIR')
  const sites=which==='all'?Object.keys(standard):which==='core'?core:which.split(',')
  const rounds=Number(v.rounds??1)
  if(v.timeout!=null&&(!Number.isSafeInteger(+v.timeout)||+v.timeout<1))throw Error('Invalid timeout')
  if(!Number.isSafeInteger(rounds)||rounds<1||rounds>12||new Set(sites).size!==sites.length)throw Error('Invalid repetitions')
  const opts=sites.map(site=>programme(site,{suite:v.suite,steps:v.steps==null?undefined:+v.steps,warm:v.warm==null?undefined:+v.warm,
    width:v.width==null?undefined:+v.width,levels:v.levels?.split(',').map(Number),select:v.select?.split(','),passes:+(v.passes??1),film:+(v.film??0),work:!!v.work,screen:!!v.screen}))
  const arms=v.trial?(v.reverse?['B','A','A','B']:['A','B','B','A']):['A']
  return {opts,arms,rounds,build,capacity:!!v.capacity,trial:v.trial??null,out,headed:!!v.headed,channel:v.channel,software:!!v.software,timeout:v.timeout?+v.timeout:undefined}
}
export async function record({opts,arms,rounds,build,trial,out,headed,channel,software,timeout,capacity=false}){
  const entries=opts.flatMap(o=>Array.from({length:rounds},(_,round)=>arms.map((arm,index)=>({
    site:o.site,arm,round,index,key:[o.site,round,index,arm].join('-')}))).flat())
  mkdirSync(out)
  const runId=randomUUID(),scorerId=scorerIdentity()
  save(out,'manifest',{schema:2,runId,scorerId,entries,opts,arms,rounds,build,trial,capacity})
  let bad=false
  for(const entry of entries){
    const o=opts.find(plan=>plan.site===entry.site)
    const variant=entry.arm==='B'?process.env.LAB_TRIAL:process.env.LAB_CONTROL
    const lab=variant||process.env.RENDER_LAB
    const r=await collect({build:entry.arm==='A'?build:trial,o:lab?{...o,lab,sentry:process.env.LAB_SENTRY,lights:process.env.LAB_LIGHTS==="1",underlay:process.env.LAB_UNDERLAY==="1",rows:process.env.LAB_ROWS==="1",pairs:+process.env.LAB_PAIRS||0,profile:process.env.LAB_PROFILE==="1",durations:process.env.LAB_CLOCK==="1"}:o,out:join(out,entry.key),headed,channel,runId,scorerId,software,timeout,capacity})
    if(r.errors?.length||r.issues.length)bad=true
  }
  return !bad
}
export async function main(args=process.argv.slice(2)){
  const {positionals:[build,which,out],values}=parseArgs({args,allowPositionals:true,options})
  if(!await record(plan(build,which,out,values)))process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
