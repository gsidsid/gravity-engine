// Real native Playwright input diagnostic on a renderer-fixture build.
// node scripts/flight-study/cadence.mjs BUILD forest NEW_DIR --entry --arm two --trace --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {cpus,totalmem} from 'node:os'
import {pathToFileURL} from 'node:url'
import {runEntry} from './native-entry.mjs'
import {runLive} from './wall-live.mjs'
import {auditEntry} from './native-rate.mjs'
import {installCadence,gateFrames} from './cadence-page.mjs'
import {traceCadence} from './cadence-trace.mjs'
import {installAudio} from './cadence-audio.mjs'

const need=(v,why)=>{if(!v)throw Error(why)}
function stats(values){
  if(!values.length)return null
  const a=values.slice().sort((a,b)=>a-b)
  return {n:a.length,mean:a.reduce((s,v)=>s+v,0)/a.length,p50:a[Math.ceil(.5*a.length)-1],
    p95:a[Math.ceil(.95*a.length)-1],max:a.at(-1)}
}
export function cadence(log,data,host){
  need(!log.errors.length&&log.done&&log.wall?.pilot?.completed&&log.wall?.incomplete===0,'Incomplete native session')
  need(data?.installed&&!data.errors.length&&data.arm===host.arm,'Missing or invalid gate')
  const {rows,polls}=data,{frames,wall,start,duration}=log
  const {width,height}=host.viewport
  need(rows.length===frames.length&&rows.length>2&&frames.at(-1).ms>=start+duration,'Missing real frames')
  need(frames.every((f,i)=>{
    const r=rows[i]
    const stamps=[i?rows[i-1].end:start,r.arrived,r.begin,r.prepare,r.draw,r.drawn,r.submit,f.ms,r.end]
    return r.id===i&&stamps.every((s,j)=>Number.isFinite(s)&&(!j||s>=stamps[j-1]))&&
      [f.output,f.render].every(v=>v?.[0]===width&&v?.[1]===height)&&f.whole&&f.covered&&f.lighting&&
      (host.site!=='city'||f.port)&&f.running&&f.calls>0
  }),'Invalid submission, resolution, scene or phase order')
  const limit={stock:Infinity,observe:Infinity,two:2,one:1}[data.arm]
  need(rows.every(r=>r.pending<limit&&(data.arm==='stock'?r.issued==null:r.issued>=r.end)&&
    (r.observedReady==null||r.observedReady>=r.issued)&&r.skips===polls.filter(p=>p.frame===r.id).length)&&
    polls.every(p=>p.pending>=limit&&p.at<=rows[p.frame].arrived&&p.at>=rows[p.frame-1].end),
    'Broken fence or skipped turn accounting')
  const inside=rows.filter(r=>frames[r.id].ms<=start+duration)
  need(inside.length===wall.updates,'Wall count mismatch')
  const summary={fps:wall.updatesPerSecond,newStates:wall.advancingUpdates,pace:wall.simPerRealSecond,
    distance:wall.displacementM,pending:wall.pending,misses:wall.deadline30.missed,
    wheel:wall.wheel.map(w=>[w.queueMs,w.responseMs]),maxGap:wall.maxGapMs,
    pilot:wall.pilot.roundTripMs.p50,waiting:wall.pilot.laterFramesWaiting,
    deferred:polls.filter(p=>p.at<=start+duration).length,queued:stats(inside.map(r=>r.pending)),
    intervals:stats(inside.map((r,i)=>frames[i].ms-(i?frames[i-1].ms:start))),
    wall:{},fenceObservedMs:stats(rows.filter(r=>r.observedReady!=null).map(r=>r.observedReady-r.issued))}
  for(const [stage,from,to] of [['controls','begin','prepare'],['world','prepare','draw'],
    ['render','draw','drawn'],['post','drawn','end'],['callback','begin','end']])
    summary.wall[stage]=stats(inside.map(r=>r[to]-r[from]))
  return summary
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    arm:arg,entry:flag,trace:flag,crosswind:flag,software:flag,channel:arg,timeout:arg,width:arg,warm:arg,seconds:arg}})
  const {arm='stock'}=v,entry=!!v.entry,duration=entry?4000:Number(v.seconds??12)*1000
  const warm=Number(v.warm??(entry?45:27)),width=Number(v.width??1280),timeout=Number(v.timeout??460000)
  need(out&&['stock','observe','one','two'].includes(arm)&&['forest','city','dune'].includes(site)&&
    (!entry||site!=='dune'&&!v.seconds)&&(!v.crosswind||entry&&site==='city')&&
    [duration,width,timeout,warm].every(x=>Number.isInteger(x)&&x>0),'Use BUILD SITE NEW_DIR [--entry] [--arm stock|observe|two|one] [--trace]')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(k,data)=>writeFileSync(join(out,k+'.json'),JSON.stringify(data))
  const viewport={width,height:Math.round(width*9/16)},args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    const host={arm,build,site,entry,options:v,viewport,version:browser.version(),platform:process.platform,
      cpu:cpus()[0]?.model,cores:cpus().length,ram:totalmem(),warm,duration,args}
    save('host',host)
    const trace=v.trace?traceCadence(browser,page):undefined
    if(trace)await page.addInitScript(installAudio)
    await page.addInitScript({content:'('+installCadence+')('+JSON.stringify({arm,trace:!!trace})+','+gateFrames+')'})
    const log=entry?await runEntry(page,url,site,warm,timeout,false,{...trace,crosswind:!!v.crosswind}):
      await runLive({page,url,site,warm,timeout,duration,...trace})
    const data=await page.evaluate(()=>window.__cadence).catch(()=>null)
    if(trace)save('sound',await page.evaluate(()=>window.__audioCosts??null).catch(()=>null))
    const errors=[...log.errors,...data?.errors??[]]
    let cpu,summary,strict
    if(trace)try{cpu=await trace.report(save,log,data?.rows??[])}catch(e){errors.push(String(e))}
    try{
      if(!v.software){
        need(log.gpu&&!/swiftshader|software|llvmpipe/i.test(log.gpu),'Unexpected software renderer')
        if(entry&&process.platform==='darwin')strict=auditEntry(host,log,basename(build),site)
      }
      summary=cadence(log,data,host)
    }catch(e){errors.push(String(e))}
    const scope='Diagnostic gate before full Babylon callbacks. Polls are never submissions. All original clocks, inputs, pilot commands, geometry, rendering and HUD remain enabled. Chrome reports refer to matched renderer commits. They do not measure the physical display. CPU trace and fences perturb scheduling. Frame times alone do not establish equivalent motion.'
    save('cadence',{host,log,data,errors,summary,cpu,strict,scope})
    if(cpu?.presentation)console.log('presentation',JSON.stringify(cpu.presentation))
    console.log(JSON.stringify({site,arm,entry,errors,summary,phases:cpu?.byPhase,
      pilot:cpu&&['receiveMs','workerMs','dispatchMs'].map(k=>stats(cpu.pilot.map(p=>p[k])))}))
    if(errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
