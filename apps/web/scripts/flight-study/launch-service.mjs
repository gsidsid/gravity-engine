// In apps/web. Use one new browser and directory per launch, alternate A/B
// then B/A across repetitions. Neither command changes release quality.
// node scripts/renderer-fixture.mjs --root . --stages --maps --out BUILD
// node scripts/flight-study/launch-service.mjs BUILD city NEW_DIR --headed --channel chrome [--maps --trace]
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {launchPage} from './launch-service-page.mjs'
import {taskTrace} from './spawn-cpu.mjs'
import {assetReader,taskReport} from './spawn-cpu-report.mjs'

const kind=t=>t.draw?'draw':t.held?'held':'paced'
const mark=t=>!t.covered?'survey':!t.whole?'assembly':!t.lens||t.missing?'terrain':
  !t.complete?'solids':!t.shadows?'shadows':'release'

// Overlay nested intervals once, with builder slices and lighting service
// taking precedence over enclosing operations. Gaps are unassigned wall.
export function timeline(log){
  const {start,end=log.stop,turns}=log,events=[]
  function add(a,b,phase,rank){
    if(!(b>a&&a<end&&b>start))return
    const span={phase,rank}
    events.push({t:Math.max(a,start),span,open:true},{t:Math.min(b,end),span})
  }
  add(start,end,'between',0)
  add(start,turns[0]?.start,'initial',1)
  for(const t of turns)add(t.start,t.end,kind(t),2)
  for(const s of log.spans){
    const phase=kind(turns[s.turn-1])+'.'+s.name
    add(s.start,s.end,phase,['pack','service'].includes(s.name)?5:s.name==='light'?4:3)
  }
  for(const s of log.build)if(s.delta>0)add(s.now-s.delta,s.now,s.turn?'builder':'borrowed',6)
  const active=new Set(),windows=[]
  let last=start
  for(const {t,span,open} of events.sort((x,y)=>x.t-y.t)){
    if(t>last){
      let top
      for(const s of active)if(!top||s.rank>top.rank)top=s
      const phase=top.phase
      if(windows.at(-1)?.phase===phase)windows.at(-1).end=t
      else windows.push({phase,start:last,end:t})
    }
    if(open)active.add(span)
    else active.delete(span)
    last=t
  }
  return {start,end,windows,frames:turns.length}
}

export function summarize(log){
  const {build,turns,fences}=log
  if(log.status!=='ready'||!turns.at(-1)?.ready||log.hidden)throw Error('No complete foreground launch')
  const total=build.find(s=>s.event==='start'&&[2,7].includes(s.total))?.total
  if(!total||!build.some(s=>s.total===total&&s.id===total-1&&s.event==='built'))
    throw Error('No complete launch assembly. Build the renderer fixture with --stages')
  const draws=turns.filter(t=>t.draw)
  if(!draws.length||turns.some(t=>!(t.end>=t.before&&t.before>=t.start)||t.held&&t.draw)||
    !turns.some(t=>t.surface!=null)||!turns.some(t=>t.service!=null)||
    !turns.some(t=>t.whole&&t.lens&&t.complete&&t.shadows))throw Error('Missing or inconsistent turn gates')
  if(fences.length!==draws.length-1||fences.some(f=>f.failed||!(f.observed>=f.issued)))
    throw Error('Incomplete launch fence stream')
  const phases={},gates={},parts={},first={}
  for(const t of turns){
    for(const k of ['draw','covered','port','lens','whole','cockpit','complete','shadows','ready'])
      if(t[k])first[k]??=t.after??t.end
    const g=gates[mark(t)]??={turns:0,draws:0,held:0,callbacks:0,surface:0,service:0,waitingWithoutService:0}
    g.turns++
    if(t.draw)g.draws++
    if(t.held)g.held++
    g.callbacks+=t.end-t.start
    g.surface+=t.surface??0
    g.service+=t.service??0
    if(t.id>draws[0].id&&(t.late||t.waiting)&&t.service==null)g.waitingWithoutService++
  }
  for(const s of build){
    const p=parts[s.total+'/'+s.id]??={slices:0,sliceMs:0,borrowedMs:0}
    if(s.event!=='slice')p[s.event]??=s.now
    if(s.event==='slice'||s.event==='built'){
      p.slices++
      p.sliceMs+=s.delta
      if(!s.turn)p.borrowedMs+=s.delta
    }
  }
  for(const w of timeline(log).windows)phases[w.phase]=(phases[w.phase]??0)+w.end-w.start
  const waits=fences.map(f=>({turn:f.turn,draw:turns[f.turn-1].draw,polls:f.polls,
    untilFirstPoll:f.firstPoll-f.issued,untilObserved:f.observed-f.issued}))
  return {first,turns:turns.length,draws:draws.length,gates,parts,phases,
    longestFences:waits.sort((a,b)=>b.untilObserved-a.untilObserved).slice(0,12),
    scope:'Milliseconds since navigation. Ready means the exposed submission. Exclusive phases run from init to end of the exposed callback. Between includes other tasks. Gates group observed turns by first missing condition, with nested callback clocks. Surface and lighting instrumentation starts after first draw. Fence observation includes CPU and scheduling delays. Build spans and fence intervals overlap phases.'}
}

// Only count samples in clock-matched intervals. Do not infer CPU time
// from V8 stacks, which can also sample JS callers during a driver wait.
function profileRanks(profile,flight,clock,read){
  const {samples,timeDeltas,nodes}=profile
  const origin=clock.before.NavigationStart*1e6
  if(!(profile.startTime<=origin+flight.start*1000&&profile.endTime>=origin+flight.end*1000&&
    samples.length===timeDeltas.length))throw Error('Wrong V8 profile interval')
  const locations=new Map(),groups={}
  let us=profile.startTime-origin,mapped=0
  const times=samples.map((id,i)=>({id,t:(us+=timeDeltas[i])/1000})).sort((a,b)=>a.t-b.t)
  const calls=new Map(nodes.map(n=>[n.id,n.callFrame]))
  let i=0
  for(const {t,id} of times){
    if(t<flight.start||t>=flight.end)continue
    while(flight.windows[i].end<=t)i++
    const name=flight.windows[i].phase
    const g=groups[name]??={samples:0,mapped:0,self:new Map()}
    g.samples++
    if(!locations.has(id))locations.set(id,read(calls.get(id)))
    const loc=locations.get(id)
    if(!loc?.original)continue
    g.mapped++;mapped++
    const key=loc.original+' '+(loc.name||calls.get(id).functionName)
    g.self.set(key,(g.self.get(key)??0)+1)
  }
  if(!mapped)throw Error('No mapped script samples. Build with --maps')
  for(const g of Object.values(groups))g.self=[...g.self].sort((a,b)=>b[1]-a[1]).slice(0,12)
  return groups
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    channel:arg,timeout:arg,width:arg,headed:flag,software:flag,maps:flag,trace:flag,
  }})
  const query={city:'spaceport',forest:'forest&day=7',dune:'dune'}[site]
  const timeout=Number(v.timeout??240)*1000,width=Number(v.width??1280)
  if(!query||!out||!Number.isInteger(timeout)||timeout<1000||!Number.isInteger(width)||width<320||width>4096)
    throw Error('Use BUILD city|dune|forest NEW_DIR [--headed --channel chrome --maps --trace --timeout 240]')
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  mkdirSync(out)
  const save=(file,data)=>writeFileSync(join(out,file),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const origin='http://127.0.0.1:'+server.httpServer.address().port
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const report={site,build,origin,args,width,options:v,errors:[]}
  const fail=e=>{if(report.errors.length<12)report.errors.push(String(e.stack||e).slice(0,800))}
  let browser,page,finish,profile,events,log
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',headless:!v.headed,args})
    report.browser=browser.version()
    page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('crash',()=>fail('Renderer crashed'))
    await page.bringToFront()
    await page.addInitScript(launchPage)
    const cdp=await page.context().newCDPSession(page)
    if(v.trace||v.maps)await cdp.send('Performance.enable')
    if(v.trace)finish=await taskTrace(browser)
    if(v.maps){
      await cdp.send('Profiler.enable')
      await cdp.send('Profiler.setSamplingInterval',{interval:2000})
      await cdp.send('Profiler.start')
    }
    const deadline=Date.now()+timeout
    await page.goto(origin+'/sandbox.html?flight='+query,{waitUntil:'domcontentloaded',timeout})
    await page.waitForFunction(()=>window.__launchService?.status!=='opening',null,
      {timeout:Math.max(1,deadline-Date.now()),polling:200})
    if(v.trace||v.maps){
      const {metrics}=await cdp.send('Performance.getMetrics')
      report.navigation=metrics.find(m=>m.name==='NavigationStart')?.value
    }
    if(v.maps){
      profile=(await cdp.send('Profiler.stop')).profile
      save('page.cpuprofile',profile)
    }
  }catch(e){fail(e)}
  finally{
    if(page&&!page.isClosed())log=await page.evaluate(()=>window.__launchService).catch(fail)
    if(finish)events=await finish().catch(fail)
    await browser?.close()
    await server.close()
  }
  if(events)save('tasks.json',events)
  if(log)save('service.json',log)
  try{
    report.renderer=log?.renderer
    if(!v.software&&(!log?.renderer||/swiftshader|llvmpipe|software/i.test(log.renderer)))fail('Hardware renderer required')
    report.summary=summarize(log)
    const flight=timeline(log),clock={before:{NavigationStart:report.navigation},start:log.start,stop:log.stop}
    if(profile)report.samples=profileRanks(profile,flight,clock,assetReader(build,origin))
    if(events)report.tasks=taskReport(events,clock,flight)
  }catch(e){fail(e)}
  save('summary.json',report)
  console.log(JSON.stringify({...report,samples:undefined}))
  if(report.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
