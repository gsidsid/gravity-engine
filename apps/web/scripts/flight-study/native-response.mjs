// Node 24, apps/web. Controlled input latency diagnostic. Every arm uses
// a new browser, a live pilot, the mounted flight deck and Chrome tracing.
// node scripts/flight-study/native-response.mjs BUILD dune NEW_DIR --headed
// node scripts/flight-study/native-response.mjs --recheck EXISTING_DIR --out NEW_FILE.json
// Stock shares the observation hooks but issues no sync. Observe adds
// zero-timeout polls. Two defers a draw while two prior fences are pending.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {installCadence,gateFrames} from './cadence-page.mjs'
import {observeCamera,actions,queries,response,usable,cameraSummary} from './native-camera.mjs'
import {observePilot} from './wall-live.mjs'
import {presentation,spans,traceFrames} from './presentation.mjs'

const need=(ok,reason)=>{if(!ok)throw Error(reason)}
const arms=['stock','observe','two']
export function schedule(order,arm){
  if(arm!==undefined){
    need(!order&&arms.includes(arm),'Use --order or --arm stock|observe|two')
    return [arm]
  }
  const first=['stock','observe','two','stock']
  if(order==='forward')return first
  if(order==='reverse')return first.toReversed()
  need(!order||order==='both','Use --order both|forward|reverse')
  return first.concat('two','observe','stock')
}
function quantiles(a){
  if(!a.length)return null
  const b=a.toSorted((x,y)=>x-y)
  return {n:b.length,p50:b[Math.ceil(b.length*.5)-1],p95:b[Math.ceil(b.length*.95)-1],max:b.at(-1)}
}

// Look for failed-open fences or missing pilot/submission turns. Each
// poll still consumes wall time even when there was no draw on that turn.
export function gateEvidence(log,gate,arm){
  need(gate?.installed&&gate.arm===arm&&arms.includes(arm)&&!gate.errors.length,'Bad frame requester')
  const {frames,start}=log,{rows,polls}=gate
  need(rows?.length===frames.length&&rows.length>1&&Array.isArray(polls),'Unmatched gate records')
  let n=0,previous=start
  for(const [i,row] of rows.entries()){
    const f=frames[i]
    const times=[previous,row.arrived,row.begin,row.prepare,row.draw,row.drawn,row.submit,f.ms,f.submitted,row.end]
    need(i===row.id&&times.every((x,j)=>Number.isFinite(x)&&(!j||x>=times[j-1])),'Invalid frame clock '+i)
    need(Number.isInteger(row.pending)&&row.pending>=0&&Number.isInteger(row.skips)&&row.skips>=0,'Invalid queue counts')
    if(arm==='stock')need(!row.pending&&row.issued==null&&row.observedReady==null,'Stock arm issued a fence')
    else need(row.issued>=row.end&&(row.observedReady==null||row.observedReady>=row.issued),'Invalid fence timing')
    if(arm==='two')need(row.pending<2,'Queue limit exceeded')
    else need(!row.skips,'Uncapped arm deferred a turn')
    for(let s=0;s<row.skips;s++){
      const poll=polls[n++]
      need(poll?.frame===i&&i>=2&&poll.pending===2&&poll.at>=previous&&poll.at<=row.arrived&&poll.ms>=0,
        'Invalid deferred turn '+i)
      previous=poll.at
    }
    previous=row.issued??row.end
  }
  need(n===polls.length,'Deferred turns not included in frame records')
  return {deferred:n,turns:rows.length+n,pendingAtEntry:quantiles(rows.map(r=>r.pending)),
    blockedAtTwo:polls.length+rows.filter(r=>r.pending>=2).length,
    fenceObservationMs:quantiles(rows.filter(r=>r.observedReady!=null).map(r=>r.observedReady-r.issued))}
}

export function endpointEvidence(samples,events,display){
  const inputs=events.filter(e=>e.kind==='wheel'||e.kind==='pointermove')
  return samples.map((s,k)=>{
    const a=s.submitted.change,p=s.presented?.change
    const exact=p&&p.i===a.i&&display.samples[a.i]?.main===true
    const until=inputs[k+1]?.stamp??Infinity
    const shown=exact?display.samples[a.i].presented:null
    const end=s.presented?.rested
    return {name:s.name,queue:s.queueMs,dispatchToSubmit:a.fromDispatchMs,
      submission:a.after,deflectedInMotion:s.reversedInMotion,level:s.fromLevel,
      stampToFull:exact?p.fromStampMs:null,submitToFull:exact?p.fromStampMs-a.fromStampMs:null,
      beforeNextStamp:exact&&Number.isFinite(until)?shown<until:null,
      beforeNextDispatch:exact&&Number.isFinite(until)?p.beforeNext:null,
      usable:s.presented?.usable?.fromStampMs??null,settled:end?.fromStampMs??null,
      settledBeforeNextStamp:end&&Number.isFinite(until)?display.samples[end.i].presented<until:null}
  })
}

export function analyze(host,log,gate,display,summary){
  const {arm,site,width,height}=host
  need(log.done&&log.site===site&&!log.errors.length&&summary.pilot?.completed>0,'Incomplete pilot session')
  need(log.foreground?.checked===log.frames.length&&log.foreground.focused,'Lost foreground flight')
  need(log.frames.every(f=>f.running&&f.active&&f.whole&&f.covered&&f.lighting&&
    f.render[0]===width&&f.render[1]===height&&(site!=='spaceport'||f.port&&f.share>=1)),'Incomplete or downsampled view')
  const queue=gateEvidence(log,gate,arm)
  const samples=endpointEvidence(summary.samples,log.events,display)
  const {n,unmatched,incomplete,distinct,tail,gap}=display.summary
  const issues=[]
  if(unmatched||incomplete||n!==log.frames.length||distinct!==n||
     !display.samples.every(s=>s.main===true&&s.status==='STATE_PRESENTED_ALL'&&!s.missing))
    issues.push('Incomplete presentation matching')
  if(samples.length!==actions.length||samples.some(s=>s.stampToFull==null))issues.push('Unconfirmed first camera change')
  if(summary.reversalsInMotion!==2)issues.push('Different reversal sequence')
  if(host.software||!host.headed)issues.push('Diagnostic environment only')
  const wheel=samples.slice(0,5).map(s=>s.stampToFull)
  return {arm,issues,queue,samples,site,gpu:log.gpu,seed:log.seed,version:host.version,
    pilotCompleted:summary.pilot.completed,simulation:summary.simulation,simPerWall:summary.simPerWallSecond,metres:summary.metres,
    submissions:n,distinct,unmatched,tail,gap,unready:log.frames.filter(f=>!usable(f,site)).length,
    wheel:wheel.every(Number.isFinite)?quantiles(wheel):null,drag:samples.at(-1).stampToFull,
    shownBeforeNextStamp:samples.filter(s=>s.beforeNextStamp).length}
}

export function comparison(rows){
  const plan=rows.map(r=>r.arm)
  need(['forward','reverse','both'].some(order=>schedule(order).join()===plan.join())||
    rows.length===1&&arms.includes(plan[0]),'Unexpected response sequence')
  const issues=rows.flatMap((r,i)=>[...(r.errors??[]),...(r.issues??[])].map(reason=>i+'-'+r.arm+' '+reason))
  if(rows.length===1)issues.push('Single-arm diagnostic')
  if(rows.some(r=>['site','version','seed','gpu'].some(key=>r[key]!==rows[0][key])))issues.push('Different scene or host')
  if(rows.some(r=>r.arm==='two'&&!r.queue?.deferred))issues.push('Cap never engaged in a treatment')
  if(issues.length)return {issues,brackets:[]}
  const brackets=[]
  for(let i=0;i+3<rows.length;i+=3){
    const block=rows.slice(i,i+4)
    const two=block.find(r=>r.arm==='two')
    const delta=(a,b)=>({wheelP50:a.wheel.p50-b.wheel.p50,wheelWorst:a.wheel.max-b.wheel.max,
      drag:a.drag-b.drag,tailP50:a.tail.p50-b.tail.p50,gapP95:a.gap.p95-b.gap.p95,
      simPerWall:a.simPerWall-b.simPerWall,unready:a.unready-b.unready})
    brackets.push({start:i,order:block.map(r=>r.arm),twoMinusObserve:delta(two,block.find(r=>r.arm==='observe')),
      twoMinusFirstStock:delta(two,block[0]),twoMinusLastStock:delta(two,block[3])})
  }
  return {issues,brackets}
}

// Optional second reading only. Keep the first presentation report and
// comparison untouched. Chromium sometimes closes an unsuccessful sibling
// of the full main report *before the previous submission is displayed*.
// Never assign the drop's timestamp to the page or borrow a later frame.
export function siblingEvidence(events,log,strict=presentation(events,log)){
  const ignored=new Set(),associations=[]
  const confirmed=s=>s?.status==='STATE_PRESENTED_ALL'&&s.main===true&&s.missing===false&&Number.isFinite(s.eventUs)
  for(const s of strict.samples){
    if(s.status!=='unmatched'||s.alternatives?.length!==2||
       !s.alternatives.includes('STATE_DROPPED')||!s.alternatives.includes('STATE_PRESENTED_ALL'))continue
    const {i,sequence}=s,prev=strict.samples[i-1],next=strict.samples[i+1]
    if(!confirmed(prev)||!confirmed(next)||!(prev.sequence<sequence&&sequence<next.sequence))continue
    const marks=events.filter(e=>e.name==='flight-submission-'+i)
    if(marks.length!==1)continue
    const mark=marks[0],{pid,tid}=mark
    const commits=events.filter(e=>e.name==='Commit'&&e.pid===pid&&e.tid===tid&&e.sequence===sequence)
    if(commits.length!==1||!(commits[0].ts>=mark.ts))continue
    const {tree}=commits[0]
    const pair=spans(events,pid).filter(r=>r.sequence===sequence&&r.tree===tree)
    const drop=pair.find(r=>r.status==='STATE_DROPPED'),full=pair.find(r=>r.status==='STATE_PRESENTED_ALL')
    if(pair.length!==2||!drop||!full||!pair.every(r=>r.main===true&&r.missing===false)||
       drop.track===full.track||drop.tid!==full.tid||drop.ts!==full.ts||
       !(full.ts<=mark.ts&&mark.ts<=drop.end&&drop.end<prev.eventUs&&prev.eventUs<full.end&&
         full.end<next.eventUs&&commits[0].ts+commits[0].dur<full.end))continue
    const sibling=events.filter(e=>e.name==='PipelineReporter'&&e.pid===pid&&e.tid===drop.tid&&e.track===drop.track&&
      (e.ph==='b'&&e.ts===drop.ts||e.ph==='e'&&e.ts===drop.end))
    if(sibling.length!==2||new Set(sibling.map(e=>e.ph)).size!==2)continue
    for(const e of sibling)ignored.add(e)
    associations.push({i,pid,tree,sequence,submissionUs:mark.ts,commitUs:commits[0].ts,
      previousFullUs:prev.eventUs,nextFullUs:next.eventUs,dropped:drop,full})
  }
  if(!associations.length)return {display:strict,associations}
  const display=presentation(events.filter(e=>!ignored.has(e)),log)
  for(const [i,s] of display.samples.entries()){
    const audit=associations.find(a=>a.i===i)
    need(audit?confirmed(s)&&s.eventUs===audit.full.end&&s.sequence===audit.sequence:
      isDeepStrictEqual(s,strict.samples[i]),'Ambiguous secondary association at frame '+i)
  }
  return {display,associations}
}

export function separateOrders(rows){
  // A control at the centre participates in both orders. Its failure
  // vetoes both. The joint strict comparison remains in response.json.
  const orders=[]
  for(let i=0;i+3<rows.length;i+=3){
    const block=rows.slice(i,i+4)
    const {issues,brackets}=comparison(block)
    orders.push({first:i,last:i+3,arms:block.map(r=>r.arm),issues,
      usedFallback:block.some(r=>r.associations?.length),latencyOnly:brackets[0]&&{
        versusObservation:brackets[0].twoMinusObserve,
        versusFirstStock:brackets[0].twoMinusFirstStock,versusLastStock:brackets[0].twoMinusLastStock}})
  }
  return orders
}

// Reread only after all browsers have closed. No operation on this path
// replaces a file. Require the recorded strict result to reproduce first.
function recheck(dir,out){
  const read=name=>JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  const original=read('response')
  const {plan}=original
  need(plan.length===original.rows.length&&plan.every((a,i)=>arms.includes(a)&&original.rows[i].arm===a)&&
    isDeepStrictEqual(original.evidence,comparison(original.rows)),'Missing or inconsistent strict comparison')
  const clean=o=>JSON.parse(JSON.stringify(o))
  const rows=plan.map((arm,i)=>{
    const old=original.rows[i],name=i+'-'+arm+'/'
    if(old.errors?.length)return old
    const {host,log,errors}=read(name+'camera'),gate=read(name+'gate'),events=read(name+'display')
    need(host.arm===arm&&!errors.length&&!gate.errors.length&&!log.errors.length,'Recorded trial failed at '+i)
    const strict=presentation(events,log)
    need(isDeepStrictEqual(clean(strict),read(name+'presentation')),'Strict presentation changed at '+i)
    const assess=report=>analyze(host,log,gate,report,cameraSummary(log,host,report))
    need(isDeepStrictEqual(clean({...assess(strict),errors}),old),'Strict camera score changed at '+i)
    const {associations,display}=siblingEvidence(events,log,strict)
    return {...assess(display),errors,associations,strictIssues:old.issues,strictUnmatched:old.unmatched}
  })
  const result={diagnosticOnly:true,source:dir,strict:original.evidence,plan,rows,orders:separateOrders(rows),
    scope:'Separate latency analysis. A fallback excludes only a documented earlier dropped sibling from the sequence lookup. It cannot establish that every submission was displayed, improve the original verdict, or establish a throughput gain. See response.json and original traces.'}
  writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx'})
  console.log(JSON.stringify({diagnosticOnly:true,strictIssues:result.strict.issues,orders:result.orders}))
}

// Cadence's foreground checks verify visibility and HUD on each draw.
// Watch blur/visibility too, including the turns on which no draw was issued.
function foreground(){
  const p=window.__live
  const status=p.foreground={checked:0,focused:true}
  const active=()=>p.start!=null&&!p.done
  const fail=()=>{
    if(active()&&status.focused){
      status.focused=false
      p.errors.push('Flight lost foreground')
    }
  }
  addEventListener('blur',fail)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)fail()})
  const after=window.__afterFlightFrame
  window.__afterFlightFrame=f=>{
    if(active()){
      if(document.hidden||!document.hasFocus()||!f.canvas.isConnected||
        !f.canvas.closest('main.sandbox[data-hud]:not(.cinema):not(.overlay)'))fail()
      status.checked++
    }
    after(f)
  }
}

async function trial({chromium,url,dir,host,timeout}){
  const {arm,site,width,height,warm,channel,headed,args}=host
  mkdirSync(dir)
  const save=(key,value)=>writeFileSync(join(dir,key+'.json'),JSON.stringify(value))
  const errors=[],fail=e=>errors.push(String(e).slice(0,720))
  let browser,page,finish,log,gate,display,summary,result
  try{
    browser=await chromium.launch({channel,headless:!headed,args})
    host.version=browser.version()
    page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/INVALID_|CONTEXT_LOST_WEBGL/i.test(m.text()))fail(m.text())})
    // One init script fixes hook order. Only native-camera produces trace marks.
    await page.addInitScript({content:'('+observeCamera+')('+JSON.stringify({site,warm,trace:true,actions})+','+
      response+','+usable+');('+observePilot+')();('+foreground+')();('+installCadence+')('+JSON.stringify({arm})+','+gateFrames+')'})
    await page.goto(url+'/sandbox.html?flight='+queries[site],{waitUntil:'domcontentloaded',timeout})
    await page.bringToFront()
    const until=async step=>{
      await page.waitForFunction(step=>{
        const p=window.__live
        return p.errors.length||window.__cadence.errors.length||
          (step==='armed'?p.armed:step==='playing'?p.playing:p.advance>=step)
      },step,{timeout})
      const error=await page.evaluate(()=>window.__live.errors[0]||window.__cadence.errors[0])
      if(error)throw Error(error)
    }
    await until('armed')
    const [x,y,dx]=await page.evaluate(()=>{
      if(!document.hasFocus()||document.hidden)throw Error('Not in foreground')
      const dx=Math.max(10,Math.round(innerWidth*.074))
      for(const q of [.52,.41,.34,.61,.46])for(const p of [.45,.52,.42,.58]){
        const x=Math.round(innerWidth*p),y=Math.round(innerHeight*q)
        if([0,dx].every(h=>document.elementFromPoint(x+h,y)?.id==='space'))return [x,y,dx]
      }
      throw Error('Flight canvas obscured')
    })
    await page.mouse.move(x,y)
    finish=await traceFrames(browser)
    await page.keyboard.press('KeyP')
    await until('playing')
    for(const [i,a] of actions.entries()){
      if(a.dy)await page.mouse.wheel(0,a.dy)
      else{
        await page.mouse.down()
        await page.mouse.move(x+dx,y)
        await page.mouse.up()
      }
      await until(i+1)
    }
    await page.evaluate(async()=>{for(let i=0;i<8;i++)await new Promise(r=>requestAnimationFrame(r))})
  }catch(e){fail(e)}
  try{
    if(page)({log,gate}=await page.evaluate(()=>({log:window.__live,gate:window.__cadence})))
    if(gate)save('gate',gate)
    if(finish){
      const events=await finish()
      save('display',events)
      display=presentation(events,log)
      save('presentation',display)
    }
  }catch(e){fail(e)}
  try{
    if(log){
      summary=cameraSummary(log,host,display)
      errors.push(...log.errors,...(gate?.errors??[]))
      if(display&&!errors.length)result=analyze(host,log,gate,display,summary)
    }
    if(!result&&!errors.length)fail('No verified foreground flight or presentation')
  }catch(e){fail(e)}
  finally{
    save('camera',{host,log,summary,result,errors})
    await browser?.close()
  }
  return {arm,...result,errors}
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    order:arg,arm:arg,width:arg,warm:arg,channel:arg,timeout:arg,headed:flag,software:flag,recheck:arg,out:arg}})
  if(v.recheck){
    need(v.out&&!build,'Use --recheck EXISTING_DIR --out NEW_FILE.json')
    return recheck(v.recheck,v.out)
  }
  const width=Number(v.width??1280),height=width*9/16,warm=Number(v.warm??12),timeout=Number(v.timeout??240000)
  need(out&&Object.hasOwn(queries,site)&&Number.isInteger(width)&&Number.isInteger(height/2)&&width>=320&&width<=1280&&
    Number.isInteger(warm)&&warm>=2&&Number.isInteger(timeout)&&timeout>0,'Expected BUILD dune|forest|spaceport NEW_DIRECTORY')
  const plan=schedule(v.order,v.arm)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  const rows=[]
  try{
    for(const [i,arm] of plan.entries()){
      const host={build,site,arm,width,height,args,warm,platform:process.platform,headed:!!v.headed,
        software:!!v.software,channel:v.channel??'chromium'}
      const row=await trial({chromium,url,dir:join(out,i+'-'+arm),host,timeout})
      rows.push(row)
      writeFileSync(join(out,'response.json'),JSON.stringify({plan,rows,
        evidence:rows.length===plan.length?comparison(rows):null,
        scope:'Traced foreground camera input diagnostic. Browser event to first complete Chromium report in ms. Fences time GL queue retirement only. Positive deltas mean larger values. New inputs follow the prior response, so flight time and recovery distance can vary. Compare gap, simulation progress and pending detail alongside latency. No automatic release verdict.'},null,2))
      console.log(JSON.stringify({arm,errors:row.errors,issues:row.issues,queue:row.queue,wheel:row.wheel,drag:row.drag,
        tail:row.tail,gap:row.gap,pace:row.simPerWall}))
    }
    if(rows.some(r=>r.errors.length))process.exitCode=1
  }finally{await server.close()}
  recheck(out,join(out,'association.json'))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
