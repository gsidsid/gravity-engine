// Use a fixture built with --import ./scripts/flight-study/street-cost-build.mjs.
// node scripts/flight-study/street-cost.mjs BUILD NEW_DIR --headed --lowStreet
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes,matchRoutes} from './route.mjs'

// Page instrumentation. Only census passes inspect rows or time uploads.
export function streetAccount(deep){
  const value={surveys:0,ms:0,phases:{},inRadius:0,ranked:0,retained:0}
  function census(){
    const previous=new WeakMap()
    const groups={},uploads={},sectors={visits:0,whole:0,remote:0,bridges:0,innerBridges:0,stableRange:0}
    const counts=value.counts={groups,uploads,sectors}
    const d={
      wards:0,near:0,distant:0,visible:0,models:0,toggles:0,active:0,
      prior(p){if(!p.placements&&p.built&&p.count)previous.set(p,{end:p.count,run:0,next:0})},
      sectors(list,eye){
        for(const s of list){
          sectors.visits++
          sectors.whole+=+s.whole
          sectors.remote+=+(s.whole&&s.nearest>7300)
          const n=s.bridges.length
          sectors.bridges+=n
          // Upper bound only. Actual rows still require individual bounds.
          const far=(Math.abs(s.x-eye.x)+769)**2+(Math.abs(s.z-eye.z)+769)**2+
            Math.max(Math.abs(s.high-eye.y),Math.abs(s.low-eye.y))**2
          if(s.nearest>1600&&far<20000**2){
            sectors.stableRange+=n
            if(s.whole)sectors.innerBridges+=n
          }
        }
      },
      upload(key,start,bytes,calls=1){
        const ms=performance.now()-start
        const u=uploads[key]??={ms:0,calls:0,bytes:0}
        u.ms+=ms;u.bytes+=bytes;u.calls+=calls
      },
      start(kind){
        d.inside=false
        d.item=groups[d.group+'.'+kind]??={asked:0,checked:0,put:0,inside:0,old:0,same:0,
          sameDirty:0,stableInside:0,run4:0,run16:0}
        d.item.asked++
      },
      row(p,source,offset){
        const g=d.item,j=p.count,book=previous.get(p)
        g.put++
        g.inside+=+d.inside
        if(!book||j>=book.end)return
        g.old++
        for(let i=0;i<16;i++)if(!Object.is(p.data[j+i],source[offset+i]))return
        g.same++
        if(p.dirty)g.sameDirty++
        if(!d.inside)return
        g.stableInside++
        // Contiguous in the exact emitted order of this prototype, within
        // one class of source. A rejected or changed destination breaks it.
        if(book.next!==j||book.group!==g)book.run=0
        book.next=j+16;book.group=g
        const n=++book.run
        if(n>=4)g.run4+=n===4?4:1
        if(n>=16)g.run16+=n===16?16:1
      },
      close(){for(const k of ['wards','near','distant','visible','models','toggles','active'])counts[k]=d[k]},
    }
    return d
  }
  let last,phase
  const meter={
    value,active:false,detail:deep?census():undefined,
    begin(start){
      if(meter.active)throw Error('Nested capital survey')
      meter.active=true;value.surveys++
      last=start;phase='begin';meter.phase('setup')
    },
    phase(next){
      if(!meter.active)throw Error('Outside capital survey '+next)
      const now=performance.now(),ms=now-last
      value.phases[phase]=(value.phases[phase]??0)+ms
      value.ms+=ms
      last=now;phase=next
      if(meter.detail)meter.detail.group=next
    },
    lights(n,ranked){value.inRadius+=n;value.ranked+=ranked;value.retained+=Math.min(480,ranked)},
    finish(){meter.phase('done');meter.active=false;meter.detail?.close()},
  }
  return meter
}

export function installStreets(plan,create){
  let before=window.__beforeFlightFrame,after=window.__afterFlightFrame
  function enter(...args){
    const frame=before?.(...args),log=window.__routeLog
    if(frame&&log.frames.length)window.__streetAccount=create(plan[log.sequence].deep)
    return frame
  }
  function leave(f){
    const log=window.__routeLog,n=log.frames.length,meter=window.__streetAccount
    const result=after?.(f)
    if(meter?.active)throw Error('Unclosed capital survey')
    if(meter&&log.frames.length===n+1)log.frames[n].streets=meter.value
    window.__streetAccount=undefined
    return result
  }
  Object.defineProperty(window,'__beforeFlightFrame',{configurable:true,get:()=>enter,set:f=>{before=f}})
  Object.defineProperty(window,'__afterFlightFrame',{configurable:true,get:()=>leave,set:f=>{after=f}})
}

export function streetSummary(log,plan,ref=log){
  const {mode,deep}=plan,n=log.steps,errors=[...log.errors,...matchRoutes(ref,log)]
  const total={}
  function merge(out,x){
    for(const [key,v] of Object.entries(x)){
      if(typeof v==='object'&&v)merge(out[key]??={},v)
      else if(Number.isFinite(v)&&v>=0)out[key]=(out[key]??0)+v
      else errors.push('Invalid counter '+key)
    }
  }
  if(!log.timing||log.mode!==mode)errors.push('Missing or mismatched route')
  for(const f of log.frames.slice(1)){
    const a=f.streets
    if(!a||!!a.counts!==deep||f.render.join('/')!==ref.frames[f.index]?.render?.join('/')||
       (a.surveys&&['begin','wards','links','models','lamps'].some(k=>!(a.phases[k]>=0)))){
      errors.push('Incomplete observation at '+f.index);continue
    }
    merge(total,a)
  }
  if(!(total.surveys>0&&total.ms>0))errors.push('No actual street survey')
  if(deep){
    const c=total.counts
    if(!c?.models||!c?.sectors?.visits||!Object.keys(c?.groups??{}).length)errors.push('Missing census')
    for(const [key,g] of Object.entries(c?.groups??{})){
      if(!(g.run16<=g.run4&&g.run4<=g.stableInside&&g.stableInside<=Math.min(g.inside,g.same)&&
        g.sameDirty<=g.same&&g.same<=g.old&&g.old<=g.put&&g.put<=g.asked&&g.checked<=g.asked))
        errors.push('Inconsistent rows '+key)
    }
  }
  return {mode,deep,errors,issues:log.issues,n,wall:log.timing?.elapsed/n,p95:log.timing?.p95,
    population:total.ms/n,phases:Object.fromEntries(Object.entries(total.phases??{}).map(([k,t])=>[k,t/n])),total}
}

async function run(){
  const s={type:'string'},b={type:'boolean'}
  const {positionals:[build,out],values:v}=parseArgs({allowPositionals:true,options:{
    width:s,steps:s,rate:s,warm:s,modes:s,timeout:s,channel:s,software:b,lowStreet:b,headed:b,fast:b}})
  const modes=(v.modes??'timed').split(','),width=+(v.width??1280)
  if(!out||new Set(modes).size!==modes.length||!modes.every(m=>['timed','zoom'].includes(m)))
    throw Error('Use BUILD NEW_DIR [--modes timed,zoom]')
  const plan=modes.flatMap(mode=>(v.fast?[false,true]:[false,true,false]).map(deep=>({mode,deep})))
  mkdirSync(out)
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data))
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel??'chromium',headless:!v.headed,args})
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    save('host',{plan,build,v,args,browser:browser.version()})
    await page.addInitScript({content:'('+installStreets+')('+JSON.stringify(plan)+','+streetAccount+')'})
    const rows=[],controls={}
    await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site:'city',settle:true,
      steps:+(v.steps??60),rate:+(v.rate??30),warm:+(v.warm??24),timeout:1000*+(v.timeout??450),
      lowStreet:!!v.lowStreet,modes:plan.map(p=>p.mode),onLog:log=>{
        save('pass-'+log.sequence,log)
        const row=streetSummary(log,plan[log.sequence],controls[log.mode]??=log)
        if(!v.software&&(!log.gpu||/SwiftShader|llvmpipe|software/i.test(log.gpu)))row.errors.push('Missing hardware')
        rows.push(row)
        save('street-cost',{rows,limits:'Disjoint phase ms per route step. Timings include browser and GPU backpressure. Use deep passes only for counts and approximate upload intervals nested within models. Counts are totals. Matching rows are observations, never proof of future visibility or immutable source identity. Bytes are requested payloads, excluding new cityDrawing buffers.'})
        console.log(JSON.stringify(row))
      }})
    if(rows.length!==plan.length||rows.some(r=>r.errors.length))process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
