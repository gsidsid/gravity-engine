// node scripts/flight-study/vista.mjs BUILD forest|dustport|spaceport NEW_DIR --inspect --queries --headed
// Repeat without --inspect for submission times. No camera replays during launch.
import {writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {cpus,totalmem} from 'node:os'
import {observeSubmissions,observeVista} from './vista-page.mjs'
import {installCityGeometry} from './city-geometry-page.mjs'
import {installFeedback,collectFeedback,classifyScreen,screenBucket} from './screen-page.mjs'

export function vistaPlan({pace=12,hold=16,walk='returns'}={}){
  const points={
    returns:[[2,0],[2.55,0],[2.8,0],[3,0],[3,0,.26],[3,Math.PI,.94],[2.55,Math.PI,.94],[2,0]],
    crowns:[[2.34,0],[2.48,0],[2.55,0],[2.61,0],[2.67,0],[2.76,0],[2.9,0],[3,0],[3,Math.PI,.35],[2.55,0]],
    scale:[[2,0],[2.4,0],[2.55,0],[2.72,0],[2.8,0],[2.9,0],[3,0],[3,Math.PI,.26],[2.9,Math.PI],[2,0]],
    quick:[[2,0],[2.55,0],[2.85,0],[3,0],[3,Math.PI,.38],[2,0]],
    far:[[3,0],[3,0,.26],[3,Math.PI,.94]],
    pitch:[[2.75,0,.35],[2.75,Math.PI/2,1.15],[3,Math.PI/2,.35],[2.75,0,.35]],
    turns:[[1.72,0],[3,0],[2,Math.PI],[3,Math.PI],[1.72,0],[3,0],[1.72,0]],
    pads:[[2,0],[2,Math.PI/2],[2,Math.PI],[2,-Math.PI/2],[2,0,.4]],
  }[walk]
  if(!points||![pace,hold].every(n=>Number.isInteger(n)&&n>0&&n<=150))throw Error('Bad sweep')
  const result=[]
  for(const [k,[level,yaw,beta]] of points.entries()){
    const [last,turn,pitch]=points[k-1]??points[k]
    for(let i=1;i<=pace&&k;i++){
      const t=i/pace
      result.push({key:k,moving:true,level:last+(level-last)*t,yaw:turn+(yaw-turn)*t,
        beta:pitch!=null&&beta!=null?pitch+(beta-pitch)*t:beta})
    }
    for(let i=1;i<=hold;i++)result.push({key:k,moving:false,level,yaw,beta,shot:i===hold})
  }
  return result
}
export function evaluate(log,o,files) {
  const errors=log.errors
  if(!log.done||log.frames.length!==o.plan.length)errors.push('Incomplete camera sweep')
  if(log.launch?.mission!==o.site)errors.push('Wrong mission '+log.launch?.mission)
  if(!o.software&&(!log.device?.renderer||/swiftshader|llvmpipe|software/i.test(log.device.renderer)))errors.push('No hardware renderer')
  const out=[],all=[],moves=[]
  let held=[]
  for(const [i,f] of log.frames.entries()){
    const k=o.plan[i]
    if(!k||f.index!==i||Math.abs(f.level-k.level)>1e-6||f.sim!==log.frames[0].sim||!f.low||
      o.clear&&f.cloud!==0||!f.target?.active||!f.whole||!f.lighting||!f.view?.every(Number.isFinite)||!f.target.observer?.every(Number.isFinite)||
      f.output[0]!==o.width||f.output[1]!==o.height||o.city&&!f.port)errors.push('Incomplete view at '+i)
    if(f.dt>0){
      if(i>=o.hold)all.push(f.dt)
      if(k.moving)moves.push(f.dt)
      else held.push(f.dt)
    }
    if(!k.shot)continue
    if(o.inspect&&(!files.has(i)||!f.draw?.passes.main?.triangles||!o.cityGeometry&&f.cityGeometry||
      o.queries&&!f.draw?.total.asked||o.cityGeometry&&!(f.cityGeometry?.indices>0)))errors.push('Missing capture or main draw at '+i)
    const r=f.draw
    out.push({key:k.key,index:i,level:k.level,range:Math.round(f.range),fov:f.fov,
      height:Math.round(f.target?.observer?.[1]-f.target?.floor?.[0]),
      calls:f.calls,draws:r?.total.calls,triangles:r?.total.triangles,main:r?.passes.main?.triangles,
      cube:r?.passes.cube?.triangles??(r?0:undefined),aux:r?.passes.aux?.triangles,
      zeroSampleTriangles:r?.total.rejected,zeroSampleDraws:r?.total.empty,queries:r?.total.asked,
      held:o.inspect?undefined:stats(held),image:o.inspect?files.get(i):undefined})
    held=[]
  }
  return {samples:out,afterWarmup:o.inspect?undefined:stats(all),moving:o.inspect?undefined:stats(moves)}
}
function stats(list){
  const v=list.slice().sort((a,b)=>a-b)
  if(!v.length)return
  const ms=v.reduce((t,x)=>t+x,0)/v.length
  return {n:v.length,ms,fps:1000/ms,p50:v[Math.ceil(v.length*.5)-1],p95:v[Math.ceil(v.length*.95)-1],under33:v.filter(t=>t<=1000/30).length}
}

async function run(){
  const str={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{walk:str,pace:str,hold:str,query:str,screen:str,
    width:str,timeout:str,headed:flag,channel:str,software:flag,inspect:flag,queries:flag,noGeometry:flag,clear:flag}})
  if(!out||!['forest','dustport','spaceport','snowport','dune'].includes(site)||v.queries&&!v.inspect)throw Error('Expected BUILD SITE NEW_DIR, optional --inspect --queries')
  const width=+(v.width??1280),height=Math.round(width*9/16),timeout=+(v.timeout??520)*1000
  const city=site.endsWith('port')
  const opts={site,clear:!!v.clear,query:v.query??(site==='forest'?'forest&day=7':site),width,height,walk:v.walk??'returns',pace:+(v.pace??12),
    hold:+(v.hold??16),inspect:!!v.inspect,cityGeometry:!!v.inspect&&city&&!v.noGeometry,queries:!!v.queries,city,software:!!v.software}
  if(opts.query.split('&')[0]!==site||!Number.isInteger(width)||width<320||width>3072)throw Error('Bad scene')
  opts.plan=vistaPlan(opts)
  if(v.screen!=null){
    const keys=[...new Set(opts.plan.map(k=>k.key))]
    opts.screen=v.screen==='all'?keys:v.screen.split(',').map(Number)
    if(!opts.inspect||!v.screen||opts.screen.some(k=>!keys.includes(k)))throw Error('Invalid screen measurement')
  }
  mkdirSync(out)
  const save=(name,o)=>writeFileSync(join(out,name+'.json'),JSON.stringify(o))
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  let browser,page,log
  const issues=[],files=new Map(),fail=e=>{if(issues.length<12)issues.push(String(e?.stack??e).slice(0,620))}
  const host={build,args,v,opts,cpus:cpus().length,cpu:cpus()[0]?.model,ram:totalmem()}
  try {
    browser=await chromium.launch({args,channel:v.channel??'chromium',headless:!v.headed})
    host.browser=browser.version();save('host',host)
    page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.exposeFunction('__saveVista',(i,png)=>{
      const file='view-'+i+'.png'
      writeFileSync(join(out,file),Buffer.from(png,'base64'));files.set(i,file)
    })
    const feedback='()=>{const programs=('+installFeedback+')();return gl=>('+collectFeedback+')(gl,programs,'+classifyScreen+','+screenBucket+')}'
    await page.addInitScript({content:'('+observeVista+')('+JSON.stringify(opts)+','+observeSubmissions+','+installCityGeometry+','+feedback+')'})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+opts.query,{waitUntil:'domcontentloaded',timeout})
    await page.bringToFront()
    await page.waitForFunction(()=>window.__vista?.done,null,{timeout,polling:250})
  }catch(e){fail(e)}finally{
    if(page&&!page.isClosed())log=await page.evaluate(()=>window.__vista).catch(fail)
    await browser?.close();await server.close()
  }
  log??={errors:['No view'],frames:[]}
  log.errors.push(...issues)
  const result=evaluate(log,opts,files)
  save('vista',log)
  const summary={...result,errors:log.errors,device:log.device,launch:log.launch}
  save('summary',summary);console.log(JSON.stringify(summary))
  if(log.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
