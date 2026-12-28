// Add work without selectively omitting details, freezing the world or
// letting a slow launch inflate the apparent gain. CDP tracing is enabled
// after the first full itinerary. Report the complete, ordered raw series.
import {mkdirSync, writeFileSync} from 'node:fs'
import {cpus,totalmem} from 'node:os'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {runRoutes,matchRoutes} from './route.mjs'
import {taskTrace} from './spawn-cpu.mjs'
import {clocks} from './scene-cost.mjs'
import {installResponse} from './response-page.mjs'

export function design(mode='timed',flip=false) {
  if (!['timed','zoom'].includes(mode)) throw Error('Expected flight or zoom')
  const tests = ['fence','delay','light','both']
  if (flip) tests.reverse()
  const center = tests.flatMap(key=>[key,'plain'])
  return ['first','plain',...center,...tests.toReversed().flatMap(key=>[key,'plain'])].map(key=>({
    key, mode, delay:key==='delay'||key==='both'?24:0, copies:key==='light'||key==='both'?1:0, fence:key==='fence'
  }))
}
export function verify(q,step,arm) {
  if (!q || q.index!==step || q.key!==arm.key || q.copies!==arm.copies ||
      !(q.delay>=arm.delay && q.drawn-q.at>=q.delay-.001) || !!q.previous!==arm.fence ||
      !!q.here!==arm.fence || (arm.fence && !(q.here.pending>=0 && q.here.pending<=q.previous.pending)))
    return false
  return Object.entries({trace:1,gather:1,smooth:4,shade:1}).every(([key,n])=>
    q.stages[key]?.invocations===n && q.stages[key].calls===n*(1+arm.copies))
}
export function read(log,arm,reference,events) {
  const {sequence,frames,steps,timing,errors}=log
  const misses=[...errors]
  const r={key:arm.key,sequence,mode:arm.mode,misses,issues:log.issues}
  if (reference && !misses.length) misses.push(...matchRoutes(reference,log))
  if (!timing || frames.length!==steps+1 || !log.done || frames[0].response ||
      frames.some(f=>f.render[0]!==1280||f.render[1]!==720||f.output[0]!==1280||f.output[1]!==720) ||
      frames.slice(1).some(f=>!verify(f.response,f.index,arm))) {
    misses.push('Unproven frame, workload or output')
    return r
  }
  const active=frames.slice(1)
  const mean=fn=>active.reduce((sum,f)=>sum+fn(f),0)/steps
  const elapsed=frames.at(-1).ms-frames[0].ms
  if (!(elapsed>0 && Math.abs(elapsed-timing.elapsed)<.01)) misses.push('Timebase mismatch')
  Object.assign(r,{ms:elapsed/steps,p95:timing.p95,slow:active.filter(f=>f.dt>1000/30).length,
    callback:mean(f=>f.cpu),outside:mean(f=>f.dt-f.cpu),added:mean(f=>f.response.delay),
    calls:mean(f=>f.totalCalls),meshes:mean(f=>f.activeMeshes),trees:mean(f=>f.woods?.drawn??0)})
  if (arm.fence) {
    const series=active.slice(1).map(f=>f.response.previous.pending)
    let submitted=0
    for (const f of active) {
      const {previous,here}=f.response
      if (previous.pending+previous.retired!==submitted||here.pending+here.retired!==previous.pending)
        misses.push('Fence accounting changed')
      submitted=here.pending+1
    }
    r.fence={n:series.length,late:series.filter(n=>n>0).length,
      lateAfter:active.slice(1).filter(f=>f.response.here.pending>0).length,
      depth:series.reduce((s,n)=>s+n,0)/series.length,maximum:Math.max(...series)}
  }
  if (arm.key!=='first') {
    try {r.cpu=clocks(events,sequence,steps,elapsed)} catch(e){misses.push(String(e))}
  }
  return r
}

// Present each test with both immediately adjacent controls. Even a tiny
// positive slope is unresolved when the two controls differ by that much.
export function brackets(rows) {
  const result=[]
  rows.forEach((x,i)=>{
    if (['plain','first'].includes(x.key)) return
    const [a,b]=[rows[i-1],rows[i+1]]
    if (a?.key!=='plain'||b?.key!=='plain') throw Error('Unbracketed treatment')
    if ([a,x,b].some(q=>q.misses.length || !Number.isFinite(q.ms))) {
      result.push({key:x.key,i,valid:false})
      return
    }
    const drift=Math.abs(a.ms-b.ms), low=x.ms-Math.max(a.ms,b.ms), high=x.ms-Math.min(a.ms,b.ms)
    result.push({key:x.key,i,valid:true,values:[a.ms,x.ms,b.ms],drift,low,high,added:x.added,
      excess:low>drift,quality:[a,x,b].map(r=>Object.keys(r.issues??{}))})
  })
  return result
}

async function main(){
  const s={type:'string'},b={type:'boolean'}
  const {positionals:[build,site,out],values:v}=parseArgs({allowPositionals:true,
    options:{mode:s,steps:s,channel:s,flip:b,lowStreet:b,timeout:s}})
  const steps=Number(v.steps??60),mode=v.mode??'timed'
  if (!out || !['city','forest','dune'].includes(site) || ![60,120].includes(steps))
    throw Error('Expected BUILD city|forest|dune NEW_DIR [--mode timed|zoom]')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(name,obj)=>writeFileSync(join(out,name+'.json'),JSON.stringify(obj))
  const plan=design(mode,v.flip),viewport={width:1280,height:720}
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  const rows=[]
  try {
    const args=['--enable-gpu','--mute-audio']
    if (process.platform==='darwin') args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chrome',headless:false,args})
    const host={cpu:cpus()[0]?.model,cores:cpus().length,ram:totalmem(),system:process.platform,
      chrome:browser.version(),build,site,viewport,plan,steps,args,options:v}
    save('host',host)
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    await page.addInitScript(installResponse,plan)
    const url='http://127.0.0.1:'+server.httpServer.address().port
    let reference,finish
    await runRoutes({page,url,site,steps,warm:24,rate:30,timeout:Number(v.timeout??450000),settle:true,
      lowStreet:!!v.lowStreet,modes:plan.map(q=>q.mode),onLog:async log=>{
        const i=log.sequence
        save('pass-'+i,log)
        let events,why
        if (finish) {
          try {events=await finish()} catch(e){why=String(e)}
          finish=undefined
        }
        const r=read(log,plan[i],reference,events)
        reference??=log
        if (!log.gpu||/SwiftShader|llvmpipe|software/i.test(log.gpu)) r.misses.push('Unexpected renderer')
        if (why) r.misses.push(why)
        rows.push(r)
        save('rows',rows)
        console.log('response',JSON.stringify(r))
        if (i<plan.length-1 && log.done && !log.errors.length) finish=await taskTrace(browser,true)
      }})
    const changes=brackets(rows)
    save('response',{host,rows,changes,
      scope:'Positive workload controls only. Repeated passes cost additional target switches. A poll finding pending GPU work does not by itself establish a GPU limit. CPU costs exclude untraced work. The first traversal has no trace.'})
    if (rows.some(r=>r.misses.length)) process.exitCode=1
  } finally {await browser?.close();await server.close()}
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await main()
