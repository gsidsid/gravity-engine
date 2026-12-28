// Diagnostic only. Start the real application, hold a subset of *new*
// requests from KeyP onward. Never intervene in the simulation itself.
// node scripts/flight-study/pressure.mjs BUILD forest OUT --arm forecast --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runLive} from './wall-live.mjs'
import {runEntry} from './native-entry.mjs'
import {taskTrace} from './spawn-cpu.mjs'

const kinds=['stock','forecast','terrain','plants','scenery','quiet','audio']
export function workerGate(arm,name,kind){
  if(name==='flight')return kind==='plan'&&(arm==='forecast'||arm==='quiet')
  if(!name||name==='unknown')return false
  if(arm==='terrain')return name==='landscape'||name==='shelf'
  if(arm==='plants')return /^(order|pasture|far|gardener|sprigs|sowing|driftwood)$/.test(name)
  return arm==='quiet'||arm==='scenery'
}

export function installPressure({arm,duration},gate){
  const workers=window.__pressure=[],seen=new WeakMap(),proto=Worker.prototype
  const post=proto.postMessage
  if(arm==='audio')window.AudioContext=undefined
  window.Worker=class extends Worker{
    constructor(url,opts){
      super(url,opts)
      const name=/\/([A-Za-z0-9_-]+)\.worker[-.]/.exec(String(url))?.[1]??'unknown'
      const row={name,number:workers.length,posted:0,blocked:0,returned:0,kinds:{},first:0}
      workers.push(row)
      seen.set(this,row)
      this.addEventListener('message',()=>{
        const p=window.__live
        if(p?.start!=null&&!p.done&&performance.now()<=p.start+duration)row.returned++
      },true)
    }
  }
  proto.postMessage=function(q,...rest){
    const p=window.__live,row=seen.get(this)
    if(row&&p?.start!=null&&!p.done){
      const at=performance.now()-p.start
      const kind=typeof q?.kind==='string'?q.kind:'other'
      const stop=gate(arm,row.name,kind)
      if(at<=duration){
        row.first||=at
        row.kinds[kind]=(row.kinds[kind]??0)+1
        if(stop)row.blocked++
        else row.posted++
      }
      if(stop)return
    }
    return post.call(this,q,...rest)
  }
}

// The toplevel and DevTools streams can describe the same work as an
// outer ThreadControllerImpl::RunTask and an inner RunTask. Nested
// message loops do this even with one name. Count each clock tick once.
export function outerTasks(events){
  const last=new Map(),rows=[]
  for(const e of events.filter(e=>/^(?:ThreadControllerImpl::)?RunTask$/.test(e.name)&&e.dur>0)
    .sort((a,b)=>a.ts-b.ts||b.dur-a.dur)){
    const key=e.pid+'/'+e.tid,end=last.get(key)??-Infinity
    if(e.ts<end){
      if(e.ts+e.dur>end+1)throw Error('Partial task overlap on '+key)
      continue
    }
    last.set(key,e.ts+e.dur)
    rows.push(e)
  }
  return rows
}

// A task can straddle a key or the right edge. Report its *bounds* and
// count separately. Never bill an entire ~1 s forecast to a 10 ms slice.
export function pressureSummary(events,start,duration){
  const id=e=>e.pid+'/'+e.tid
  const mark=name=>{
    const rows=events.filter(e=>e.name==='flight-cpu-'+name)
    if(rows.length!==1)throw Error('Expected one '+name+' marker')
    return rows[0]
  }
  const open=mark('start'),close=mark('stop'),end=start+duration*1000
  if(id(open)!==id(close)||open.ts>start+2000||close.ts<end-2000)
    throw Error('Flight not bracketed in task clock')
  const labels=new Map(),workers=new Map(),by=new Map()
  for(const e of events){
    if(e.name==='thread_name')labels.set(id(e),e.thread)
    if(e.name.startsWith('flight-worker-')){
      const n=e.name.slice(14)
      if(!workers.has(id(e))||n==='pilot'||n==='plan')workers.set(id(e),n)
    }
  }
  if(labels.get(id(open))!=='CrRendererMain')throw Error('Wrong page thread')
  for(const e of outerTasks(events)){
    if(e.ts>=end||!(e.ts+e.dur>start))continue
    const key=id(e),r=by.get(key)??{id:key,thread:labels.get(key)??'?',role:workers.get(key),
      main:key===id(open),page:e.pid===open.pid,n:0,boundary:0,noCpu:0,cpu:0,wall:0,uncertain:0}
    by.set(key,r)
    const inside=Math.min(end,e.ts+e.dur)-Math.max(start,e.ts)
    r.wall+=inside/1000
    r.n++
    if(!(e.tdur>=0)){r.noCpu++;r.uncertain+=inside/1000;continue}
    if(inside<e.dur)r.boundary++
    const low=Math.max(0,Math.min(e.dur,e.tdur)-(e.dur-inside))
    r.cpu+=low/1000
    r.uncertain+=Math.max(0,Math.min(inside,e.tdur)-low)/1000
  }
  const list=[...by.values()].sort((a,b)=>b.cpu-a.cpu)
  const main=list.find(t=>t.main)
  if(!main||!(main.cpu>0))throw Error('No main thread CPU clock')
  const group=test=>list.reduce((v,t)=>v+(test(t)?t.cpu:0),0)
  return {mainMs:main.cpu,mainActiveMs:main.wall,workersMs:group(t=>t.page&&!!t.role),
    pageMs:group(t=>t.page),totalMs:group(()=>true),tasks:list}
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    entry:flag,software:flag,arm:arg,channel:arg,width:arg,warm:arg,timeout:arg,seconds:arg}})
  const {arm='stock'}=v,entry=!!v.entry,warm=+(v.warm??(entry?45:27))
  const duration=entry?4000:1000*+(v.seconds??12),width=+(v.width??1280),timeout=+(v.timeout??400000)
  if(!out||!['forest','city','dune'].includes(site)||entry&&site==='dune'||!kinds.includes(arm)||
     ![warm,width,duration,timeout].every(x=>Number.isInteger(x)&&x>0))throw Error('Invalid diagnostic')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const viewport={width,height:Math.round(width*9/16)},args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  mkdirSync(out)
  const save=(k,d)=>writeFileSync(join(out,k+'.json'),JSON.stringify(d))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    const session=await page.context().newCDPSession(page)
    let finish,origin,events,pressure,serial=0
    const label=w=>{
      const name=/\/([A-Za-z0-9_-]+)\.worker[-.]/.exec(w.url())?.[1]??'unknown'
      void w.evaluate(({name,serial})=>{
        performance.mark('flight-worker-'+name+'-'+serial)
        if(name==='flight'){
          const tag=({data})=>{
            if(data?.kind==='pilot'||data?.kind==='plan'){
              performance.mark('flight-worker-'+data.kind)
              self.removeEventListener('message',tag,true)
            }
          }
          self.addEventListener('message',tag,true)
        }
      },{name,serial:serial++}).catch(()=>{})
    }
    await page.addInitScript({content:'('+installPressure+')('+JSON.stringify({arm,duration})+','+workerGate+')'})
    const hooks={
      async onArmed(){
        await session.send('Performance.enable')
        const {metrics}=await session.send('Performance.getMetrics')
        origin=metrics.find(m=>m.name==='NavigationStart').value
        finish=await taskTrace(browser,true)
        page.on('worker',label)
        page.workers().forEach(label)
        await page.evaluate(()=>{performance.mark('flight-cpu-start')})
      },
      async onDone(){
        await page.evaluate(()=>{performance.mark('flight-cpu-stop')})
      }
    }
    const log=entry?await runEntry(page,url,site,warm,timeout,false,hooks):
      await runLive({page,url,site,warm,timeout,duration,...hooks})
    log.mode=entry?'pressure-entry':'pressure'
    log.clock='diagnostic only / native inputs / worker gate and top-level tasks'
    if(finish)try{
      events=await finish()
      save('tasks',events)
      if(log.wall)pressure=pressureSummary(events,(origin*1000+log.start)*1000,duration)
    }catch(e){log.errors.push(String(e))}
    const workers=await page.evaluate(()=>window.__pressure).catch(()=>[])??[]
    const blocked=workers.reduce((sum,r)=>sum+r.blocked,0)
    if(log.wall&&arm!=='stock'&&arm!=='audio'&&!blocked)log.errors.push('No intervention reached')
    if(!log.wall||!pressure||!workers.some(w=>w.name==='flight'&&w.kinds.pilot>0))
      log.errors.push('Incomplete worker or task evidence')
    const info={arm,entry,warm,origin,viewport,gpu:log.gpu,version:browser.version(),args,
      site,workers,blocked,pressure,log}
    save('pressure',info)
    const {wall,errors}=log
    console.log('pressure',JSON.stringify({arm,site,entry,errors,blocked,fps:wall?.updatesPerSecond,
      new:wall?.advancingUpdates,pace:wall?.simPerRealSecond,travel:wall?.displacementM,
      pending:wall?.pending,incomplete:wall?.incomplete,main:pressure?.mainMs,active:pressure?.mainActiveMs,
      worker:pressure?.workersMs,page:pressure?.pageMs,total:pressure?.totalMs,
      top:pressure?.tasks?.slice(0,13).map(r=>[r.role??r.thread,Math.round(r.cpu)])}))
    if(errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
