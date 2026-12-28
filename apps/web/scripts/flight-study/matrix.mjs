// Run within one actual renderer without reloading between interventions.
// Each treatment is a diagnostic ceiling. None is a candidate for release.
// node scripts/flight-study/matrix.mjs BUILD forest OUT --channel chrome
import {mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {cpus,totalmem} from 'node:os'
import {installMatrix} from './matrix-page.mjs'
import {matchRoutes,runRoutes} from './route.mjs'
import {taskTrace} from './spawn-cpu.mjs'
import {pressureSummary} from './pressure.mjs'

// The public surface doesn't expose an off switch that would keep the
// last complete reflection. Add one only to the delivered diagnostic page.
export function exposeProbe(text){
  const re=/if\(([$\w]+)\.metadata\.gravityRadianceTarget=([$\w]+)\?[`"']vessel[`"']:[`"']none[`"'],!\2\)\{([$\w]+)\(\),([$\w]+)=[`"'][`"'],([$\w]+)=-1\/0;return\}/g
  if([...text.matchAll(re)].length!==1)throw Error('Expected a single ship reflection scheduler')
  return text.replace(re,(s,scene,active,off,view,last)=>s+
    'if(globalThis.__matrix.front('+scene+')){'+off+'();'+view+'="";'+last+'=-1/0;return}')
}
export function fixture(root){
  const dir=join(root,'assets')
  const matches=readdirSync(dir).filter(f=>/^scene-[\w-]+\.js$/.test(f))
    .map(file=>({file,text:readFileSync(join(dir,file),'utf8')}))
    .filter(o=>o.text.includes('gravityRadianceTarget=')&&o.text.includes('auditPlants:'))
  if(matches.length!==1)throw Error('No unique scene artifact')
  return {file:matches[0].file,body:exposeProbe(matches[0].text)}
}

export function arm(key){
  if(!/^(full|sham|p?c?w?l?)$/.test(key)||!key)throw Error('Unknown treatment '+key)
  const label=key==='full'||key==='sham'?'':key
  return {key,scale:label.includes('p')?.5:1,cube:label.includes('c'),supply:label.includes('w'),lock:label.includes('l')}
}
export function design(mode,order){
  const keys=['full','sham','p','cw','full','c','pw','full','w','pc','full','pcw','pcwl','full']
  if(order)keys.reverse()
  return keys.map(k=>({...arm(k),mode}))
}

function taskClocks(events,sequence){
  const keys=['start','stop'].map(t=>'flight-matrix-'+t+'-'+sequence)
  const list=events.filter(e=>!e.name.startsWith('flight-matrix-')||keys.includes(e.name)).map(e=>{
    const i=keys.indexOf(e.name)
    return i<0?e:{...e,name:i?'flight-cpu-stop':'flight-cpu-start'}
  })
  const start=list.find(e=>e.name==='flight-cpu-start')?.ts
  const duration=(list.find(e=>e.name==='flight-cpu-stop')?.ts-start)/1000
  if(!(duration>0))throw Error('Missing task markers')
  const q=pressureSummary(list,start,duration)
  const gpu=q.tasks.filter(r=>r.thread==='CrGpuMain').reduce((n,r)=>n+r.cpu,0)
  return {duration,main:q.mainMs,mainActive:q.mainActiveMs,page:q.pageMs,driver:gpu,all:q.totalMs}
}
export function check(log,variant,control,events){
  const {steps:n,frames,timing,issues,matrix,sequence}=log
  const misses=[...log.errors]
  const fail=msg=>{if(!misses.includes(msg))misses.push(msg)}
  const q={sequence,mode:log.mode,key:variant.key,misses,issues}
  if(!timing||!matrix||frames?.length!==n+1){
    fail('Incomplete measurement')
    return q
  }
  if(JSON.stringify(matrix.arm)!==JSON.stringify(variant))fail('Treatment mismatch')
  if(control&&control!==log)for(const error of matchRoutes(control,log))fail(error)
  const active=frames.slice(1)
  const avg=fn=>active.reduce((v,f)=>v+fn(f),0)/n
  if(frames.some(f=>f.render?.some((k,i)=>k!==Math.max(2,Math.round(Math.round(f.output[i]*variant.scale)/2)*2))))
    fail('Wrong internal resolution')
  if(active.some(({parts:r})=>!r||!(r.land>=0&&r.render>0&&r.surveys===1&&r.locked===+variant.lock))){
    fail('Invalid chart or render counter')
    return q
  }
  if(variant.cube&&active.some(({parts:r})=>!r.bound||!r.heldProbe||r.changed||r.faces))
    fail('Reflection unexpectedly refreshed or not resident')
  if(!variant.cube&&active.some(({parts:r})=>r.heldProbe))fail('Unrequested probe hold')
  const requests=['gardener','pasture','landscape'].reduce((s,k)=>s+(matrix.ledger[k]||0),0)
  if(matrix.queued!==(variant.supply?requests:0))fail('Worker gate count mismatch')
  const shown=active.filter(f=>Number.isFinite(f.woods?.drawn))
  Object.assign(q,{ms:timing.elapsed/n,p95:timing.p95,within:active.filter(f=>f.dt<=1000/30).length,
    callback:avg(f=>f.cpu),land:avg(f=>f.parts.land),render:avg(f=>f.parts.render),faces:avg(f=>f.parts.faces),
    calls:avg(f=>f.totalCalls),meshes:avg(f=>f.activeMeshes),queued:matrix.queued,requests,
    arrivals:matrix.ledger,trees:shown.length===n?avg(f=>f.woods.drawn):undefined})
  if(events)try{
    const t=taskClocks(events,sequence)
    if(Math.abs(t.duration-timing.elapsed)>8)fail('Task and route markers diverged')
    q.clock=Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v/n]))
  }catch(e){fail(String(e))}
  return q
}

export function contrasts(rows){
  // Every candidate is bracketed in launch order. Compare each with BOTH
  // controls and report the worst margin. A self-comparison catches drift.
  const out=[]
  for(const [i,r] of rows.entries()){
    if(r.key==='full')continue
    const before=rows.slice(0,i).findLast(t=>t.mode===r.mode&&t.key==='full')
    const after=rows.slice(i+1).find(t=>t.mode===r.mode&&t.key==='full')
    if(![before,r,after].every(t=>t&&!t.misses.length&&t.ms>0))continue
    const flags=[]
    if(arm(r.key).supply&&!r.queued)flags.push('no work held')
    if(arm(r.key).cube&&!(before.faces>0&&after.faces>0))flags.push('one control never captured')
    if([before,r,after].some(t=>Object.keys(t.issues??{}).length))flags.push('visibility issues')
    out.push({mode:r.mode,key:r.key,sequence:i,ms:[before.ms,r.ms,after.ms],
      low:Math.min(before.ms,after.ms)-r.ms,high:Math.max(before.ms,after.ms)-r.ms,
      tail:Math.min(before.p95,after.p95)-r.p95,drift:Math.abs(before.ms-after.ms),flags})
  }
  return out
}

async function main(){
  const s={type:'string'},b={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    width:s,mode:s,channel:s,software:b,steps:s,warm:s,timeout:s,rate:s,arms:s,reverse:b,clock:b,lowStreet:b}})
  const width=+(v.width??1280),steps=+(v.steps??60),warm=+(v.warm??24),mode=v.mode??'timed'
  const timeout=1000*+(v.timeout??450),rate=+(v.rate??30)
  if(!['timed','zoom'].includes(mode)||!out)throw Error('Expected BUILD forest|city|dune NEW_DIRECTORY')
  const plan=v.arms?v.arms.split(',').map(k=>({...arm(k),mode})):design(mode,v.reverse)
  if(plan[0]?.key!=='full'||plan.at(-1)?.key!=='full')throw Error('Unbracketed pass')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const render=fixture(build),viewport={width,height:Math.round(width*9/16)}
  mkdirSync(out)
  const save=(k,r)=>writeFileSync(join(out,k+'.json'),JSON.stringify(r))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const host={cpu:cpus()[0]?.model,cores:cpus().length,ram:totalmem(),platform:process.platform,
      version:browser.version(),args,site,viewport,plan,options:v}
    save('host',host)
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    await page.route('**/assets/'+render.file,r=>r.fulfill({contentType:'text/javascript',body:render.body}))
    await page.addInitScript(installMatrix,plan)
    const started=runRoutes({page,url,site,warm,steps,rate,timeout,settle:true,lowStreet:!!v.lowStreet,
      modes:plan.map(q=>q.mode),onLog:log=>save('pass-'+log.sequence,log)})
    let finish
    if(v.clock){
      await page.waitForFunction(()=>window.__routeLog?.whole||window.__routeLog?.done,null,{timeout})
      finish=await taskTrace(browser,true)
    }
    const logs=await started
    const events=finish?await finish():undefined
    const rows=logs.map((log,i)=>check(log,plan[i],logs[0],events))
    const pairs=contrasts(rows)
    save('matrix',{host,rows,pairs,scope:'Fixed camera route, paused simulation. Broken diagnostic images. No speedup or equivalence claims.'})
    for(const r of rows)console.log('matrix',JSON.stringify(r))
    if(rows.some(r=>r.misses.length))process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
