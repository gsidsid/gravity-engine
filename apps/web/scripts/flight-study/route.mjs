// Run against a production renderer-fixture build. One fresh page per site.
// node scripts/flight-study/route.mjs BUILD_DIR forest timed NEW_DIRECTORY
// node scripts/flight-study/route.mjs BUILD_DIR city timed,zoom,pictures NEW_DIRECTORY 120 1
import { mkdirSync,writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { lensGrid,routeObstacles } from '../flight-paths.mjs'
import { planRoute } from './route-plan.mjs'
import { recordRoute } from './route-page.mjs'

const sites={
  city:{query:'spaceport',world:'alpine',radius:61,fov:.75},
  forest:{query:'forest&day=7',world:'alpine',radius:56,fov:.82},
  dune:{query:'dune',world:'dune',radius:61,fov:.75},
}
const finite=Number.isFinite
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite)
const close=(a,b,tolerance=.001)=>finite(a)&&finite(b)&&Math.abs(a-b)<tolerance
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

// Hard errors invalidate a comparison. Preserve quality problems in the
// sample that produced them, including every slow or incomplete frame.
export function routeSummary(log){
  delete log.timing
  const {frames,route,site,mode,steps,speed,rate,origin,launch,errors}=log
  const {query,world,radius,fov}=sites[site]
  const mission=query.split('&')[0],zoom=mode.startsWith('zoom')
  const counts={},invalid={},times=[]
  const bad=(reason,index)=>{invalid[reason]??=index}
  if(!log.done||frames.length!==steps+1)errors.push('Incomplete replay '+frames.length+'/'+(steps+1))
  const expectedShots=log.timed?[]:Array.from({length:steps/(log.every||steps/4)+1},(_,i)=>i*(log.every||steps/4))
  if(!same(log.shots.map(s=>s.index),expectedShots))errors.push('Incorrect readback sequence')
  if(!log.ready||!log.whole||launch?.world!==world||launch?.mission!==mission||
      !same(origin?.place,launch?.place))errors.push('Missing or wrong launch evidence')
  if(!route?.points?.length||!origin||!launch){errors.push('Missing route');return}
  const dx=Math.cos(route.yaw),dz=Math.sin(route.yaw),length=steps*speed/rate
  const targets=[2,2.55,1.8,2.55,2]
  if(route.points.length!==steps+1||!close(route.length,length))errors.push('Incorrect course length')
  for(const [i,p] of route.points.entries()){
    const d=i*speed/rate
    if(!close(p.east,route.x+d*dx)||!close(p.south,route.z+d*dz)||
       !finite(p.ground)||!(p.altitude>=Math.max(p.ground,p.roof??-Infinity)+route.margin-1e-5))
      bad('Invalid surveyed corridor',i)
  }
  for(const [i,r] of frames.entries()){
    const point=zoom?Math.floor(steps/2):i,p=route.points[point]
    r.issues=[]
    const issue=s=>{r.issues.push(s);counts[s]=(counts[s]??0)+1}
    if(!p||r.index!==i||r.point!==point||!close(r.t,origin.time+(zoom?0:i/rate),1e-5))
      bad('Wrong pose sequence or simulation time',i)
    if(!vector(r.focus,2)||!vector(r.offset,2)||!p||!close(r.altitude,p.altitude)||
        ![r.focus,r.offset].every(a=>close(a[0],p.east)&&close(a[1],p.south))||
        !same(r.chart,origin.place))bad('Wrong chart or craft position',i)
    if((r.theme!==world&&r.theme!=='loading')||r.mission!==mission||r.band!=='ship'||!r.low||!r.active)
      bad('Wrong terrain, map or inactive flight',i)
    if(r.theme==='loading')issue('loading surface')
    const t=4*i/steps,leg=Math.min(3,Math.floor(t))
    const expected=zoom?targets[leg]*(1+leg-t)+targets[leg+1]*(t-leg):2
    if(!close(r.requested,expected,1e-6))
      bad('Incorrect zoom sequence',i)
    if(!close(r.level,r.requested)||!close(r.dest,r.requested)||!vector(r.eye,3)||
        !vector(r.view,16)||!vector(r.projection,16)||!vector(r.output,2)||!vector(r.render,2)||
        !same(r.output,launch.output))bad('Incomplete or mismatched lens',i)
    const a=r.level, u=Math.max(0,Math.min(1,(a-1.21)/.79))
    const range=a<2?radius*.335*(1/.335)**((a-1.72)/.28):radius*(5800/radius)**(a-2)
    if(!close(r.range,range,.01)||!close(r.fov,1.08+(fov-1.08)*u*u*(3-2*u)))bad('Unexpected range or FOV',i)
    if(vector(r.view,16)){
      const forward=-r.view[2]*dx-r.view[10]*dz
      const across=r.view[2]*dz-r.view[10]*dx
      if(!(forward>.3&&Math.abs(across)<.05))bad('Camera faces away from the course',i)
    }
    if(!close(r.cpu,r.ms-r.began)||r.cpu<0||!finite(r.ms)||
       (i&&(r.began<frames[i-1].ms||!(r.dt>0)||!close(r.dt,r.ms-frames[i-1].ms))))
      bad('Invalid time sequence',i)
    else if(i)times.push(r.dt)
    if(!finite(r.ground?.[0])||!finite(r.below)||!vector(r.observer,3))issue('missing ground')
    if(r.clearance<0||r.cameraHeight<0)issue('below terrain')
    if(!r.tiles?.covered)issue('uncovered terrain')
    if(!r.tiles?.focused)issue('coarse terrain')
    if(!r.tiles?.lensReady)issue('pending lens')
    if(r.requiredMetres&&!(r.tiles?.metres>0&&r.tiles.metres<=r.requiredMetres))issue('under-resolution')
    if(!r.whole)issue('unfinished scenery')
    if(!r.lighting)issue('incomplete lighting')
    if(site==='city'&&(!r.port||r.portShare<1))issue('unfinished port')
    if(!(r.activeMeshes>0&&r.calls>0))bad('Empty scene or missing camera draws',i)
  }
  if(!frames.some(r=>r.theme===world&&r.tiles?.covered&&finite(r.ground?.[0])&&finite(r.below)))
    bad('No covered surface evidence',0)
  if(site==='forest'&&!(route.evidence.roots>0&&frames.some(r=>r.woods?.drawn>0||r.woods?.branches>0)))bad('No visible forest evidence',0)
  if(site==='city'&&!frames.some(r=>r.cityInstances>0))bad('No active city instances',0)
  if(site==='dune'&&!(route.evidence.sand>0&&route.evidence.desert>0))bad('Missing sand evidence',0)
  for(const [reason,i] of Object.entries(invalid))errors.push(reason+' at '+i)
  log.issues=counts
  if(!log.timed||times.length!==steps||errors.length)return
  times.sort((a,b)=>a-b)
  const elapsed=frames.at(-1).ms-frames[0].ms
  const q=p=>times[Math.ceil(p*times.length)-1]
  log.timing={n:times.length,elapsed,fps:1000*steps/elapsed,p50:q(.5),p95:q(.95),p99:q(.99),
    max:times.at(-1),over50:times.filter(v=>v>50).length}
}

export async function runRoutes({page,url,site,modes=['timed','zoom'],steps=120,rate=30,speed=160,warm=45,timeout=210000,every,saveShot}){
  if(!Object.hasOwn(sites,site)||!modes.length||modes.some(mode=>!['timed','zoom','pictures','zoomPictures'].includes(mode))||
      every!=null&&(!Number.isInteger(every)||every<1||steps%every)||
      !Number.isInteger(steps)||steps<4||steps>1200||steps%4||!(speed>0)||!(rate>0)||
      !finite(speed+rate)||speed/rate<.25||speed*steps/rate>3500||!Number.isInteger(warm)||warm<1)
    throw Error('Expected a supported site and mode, bounded course, and steps divisible by four and any picture interval')
  const options={site,mode:modes[0],steps,rate,speed,warm,every,query:sites[site].query}
  const errors=[],logs=[]
  let shots=[]
  const fail=e=>{if(errors.length<12)errors.push(String(e).slice(0,600))}
  page.on('pageerror',fail)
  page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
  try{
    await page.exposeFunction('__routeShot',async (shot,mode)=>{
      shots.push(saveShot?{index:shot.index,file:await saveShot(shot,mode)}:shot)
    })
    await page.addInitScript({content:'('+recordRoute.toString()+')('+JSON.stringify(options)+','+
      planRoute.toString()+','+routeObstacles.toString()+','+lensGrid.toString()+')'})
    await page.goto(new URL('/sandbox.html?flight='+options.query,url).href,{waitUntil:'domcontentloaded',timeout})
  } catch(e){fail(e)}
  let failed=false
  for(const [sequence,mode] of modes.entries()){
    shots=[]
    let log
    if(!failed){
      try{
        if(sequence)await page.evaluate(mode=>window.__nextFlightMode(mode),mode)
        await page.waitForFunction(()=>window.__routeLog?.done,null,{timeout,polling:250})
      }catch(e){fail(e)}
      log=await page.evaluate(()=>window.__routeLog).catch(e=>{fail(e)})
    }
    if(log?.sequence!==sequence||log?.mode!==mode)log={...options,mode,sequence,timed:mode==='timed'||mode==='zoom',
      errors:[failed?'Skipped after failed launch':'No matching replay'],frames:[],shots:[]}
    if(!same(log.shots.map(s=>s.index),shots.map(s=>s.index)))log.errors.push('Picture transfer failed')
    log.shots=shots
    log.errors.push(...errors.splice(0))
    log.issues={}
    failed||=!log.done||log.errors.length>0
    routeSummary(log)
    logs.push(log)
  }
  return logs
}

export async function runRoute({mode='timed',...options}){
  return (await runRoutes({...options,modes:[mode]}))[0]
}

// Verify actual rendered poses rather than just a common command stream.
// Keep adaptive internal resolution and temporal phase differences visible
// in the image scores. Neither excuses changing a pixel on the output.
export function matchRoutes(a,b){
  const errors=[]
  if(a.errors?.length||b.errors?.length||!a.done||!b.done||
     a.frames?.length!==a.steps+1||b.frames?.length!==b.steps+1||
     !a.route||!b.route||!a.origin||!b.origin||!a.launch||!b.launch)
    return ['Incomplete or invalid replay']
  if(a.mode.startsWith('zoom')!==b.mode.startsWith('zoom'))errors.push('Different motion')
  for(const k of ['site','query','speed','rate','steps','warm'])if(a[k]!==b[k])errors.push('Different '+k)
  for(const k of ['mission','world','seed','place','output'])if(!same(a.launch[k],b.launch[k]))errors.push('Different launch '+k)
  if(!same(a.origin,b.origin)||!same(a.route.points,b.route.points)||
     !close(a.route.yaw,b.route.yaw,1e-6)||!close(a.route.pitch,b.route.pitch,1e-6))
    errors.push('Different chart, clock or planned flight')
  if(errors.length)return errors
  for(const [i,f] of a.frames.entries()){
    const g=b.frames[i]
    const near=(field,n,tol)=>vector(f[field],n)&&vector(g[field],n)&&f[field].every((v,j)=>close(v,g[field][j],tol))
    if(f.index!==i||g.index!==i||!same(f.output,g.output)||!same(f.chart,g.chart)||!near('focus',2,.001)||
       !close(f.t,g.t,1e-5)||!close(f.level,g.level,1e-5)||!close(f.range,g.range,.001)||
       !close(f.altitude,g.altitude,.001)||!close(f.fov,g.fov,1e-5)||!near('eye',3,.01)||
       !near('view',16,1e-4)){
      errors.push('Unmatched camera or position at '+i)
      break
    }
  }
  return errors
}

export async function compareRoutes(a,b,options={}){
  const errors=matchRoutes(a,b)
  if(errors.length)return {errors,frames:[],summary:null}
  const {comparePictures}=await import('./route-compare.mjs')
  return comparePictures(a,b,options)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [dist,site,list,out,steps='120',every]=process.argv.slice(2)
  if(!out)throw Error('Use route.mjs BUILD_DIR city|forest|dune MODES NEW_DIRECTORY [steps] [picture interval]')
  const modes=list.split(',')
  if(new Set(modes).size!==modes.length)throw Error('Duplicate mode in output directory')
  mkdirSync(out)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(dist)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=metal','--mute-audio']})
    const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1})
    const url='http://127.0.0.1:'+server.httpServer.address().port
    const results=await runRoutes({page,url,site,modes,steps:+steps,every:every===undefined?undefined:+every,
      saveShot:({index,png},mode)=>{
        const file=(modes.length===1?'':mode+'-')+'step-'+index+'.png'
        writeFileSync(join(out,file),Buffer.from(png,'base64'))
        return file
      }})
    for(const result of results){
      const file=modes.length===1?'route.json':result.mode+'.json'
      writeFileSync(join(out,file),JSON.stringify(result))
      const {frames,route,shots,...header}=result
      console.log(JSON.stringify({...header,frames:frames.length,evidence:route?.evidence}))
      if(result.errors.length)process.exitCode=1
    }
  }finally{await browser?.close();await server.close()}
}
