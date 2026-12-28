// Native coast with a real pilot, live HUD and normal submitted scene. Chrome
// trace diagnostics only. A matched camera does not imply equal scenery.
// node scripts/flight-study/scenery.mjs BUILD NEW_DIR --arm stock --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve,basename} from 'node:path'
import {parseArgs} from 'node:util'
import {cpus,totalmem} from 'node:os'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {runEntry} from './native-entry.mjs'
import {auditEntry} from './native-rate.mjs'
import {installCadence,gateFrames} from './cadence-page.mjs'
import {installAudio} from './cadence-audio.mjs'
import {traceCadence} from './cadence-trace.mjs'
import {cadence} from './cadence.mjs'
import {sceneryWorker,sceneryCoverage} from './scenery-page.mjs'
import {analyze} from './scenery-slices.mjs'

const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
export function activity(events,start,end,arm,installed){
  const jobs=new Map()
  for(const e of events){
    if(!e.name.startsWith('flight-matrix-work-'))continue
    const match=/^flight-matrix-work-(\w+)-(\d+)-(\d+)-(\w+)-(ask|run|out)$/.exec(e.name)
    assert(match,'Unknown task')
    const [,name,id,n,kind,stage]=match,key=id+'/'+n
    assert(installed[id]===name&&kind!=='undefined','Unexpected worker')
    const j=jobs.get(key)??{name,id,n,kind,tid:e.tid,pid:e.pid}
    assert(e.tid===j.tid&&e.pid===j.pid&&j.kind===kind&&j[stage]==null,'Worker identity or job changed')
    j[stage]=e.ts
    jobs.set(key,j)
  }
  const rows=[...jobs.values()].filter(j=>j.ask<end&&(j.out??Infinity)>=start)
  const groups={},last=new Map(),order=new Map()
  for(const j of rows.sort((a,b)=>a.ask-b.ask||Number(a.n)-Number(b.n))){
    assert(Number.isFinite(j.ask)&&(j.run==null||j.run>=j.ask)&&(j.out==null||j.out>=j.run),'Invalid service timestamps')
    const key=j.id,prev=order.get(key)
    if(prev)assert(+prev.n+1===+j.n&&(j.run==null||prev.out<=j.run),'Changed per-worker order')
    order.set(key,j)
    const g=groups[j.kind]??={asked:0,started:0,completed:0,waiting:0,working:0,
      waitMs:0,serviceMs:0,deliveredByEnd:0,longestWaitMs:0}
    if(j.ask>=start)g.asked++
    if(j.run>=start&&j.run<end)g.started++
    if(j.out<=end)g.completed++
    if(j.ask>=start&&j.out<=end)g.deliveredByEnd++
    if(!(j.run<end))g.waiting++
    else if(!(j.out<=end))g.working++
    const wait=(Math.min(end,j.run??end)-Math.max(start,j.ask))/1000
    g.waitMs+=Math.max(0,wait)
    g.longestWaitMs=Math.max(g.longestWaitMs,wait)
    g.serviceMs+=Math.max(0,Math.min(end,j.out??end)-Math.max(start,j.run??end))/1000
  }
  // Check actual service intervals, not only the option passed to the installer.
  for(const j of rows.filter(j=>j.run<end).sort((a,b)=>a.run-b.run||a.out-b.out)){
    const key=arm==='single'?'all':arm==='split'?(j.name==='landscape'?'terrain':'plant'):j.id
    assert((last.get(key)??-Infinity)<=j.run,'Overlapping permits in '+key)
    last.set(key,j.out??Infinity)
  }
  for(const terrain of [true,false])assert(rows.some(j=>(j.name==='landscape')===terrain&&j.run>=start&&j.out<=end),
    'Missing live work for '+(terrain?'terrain':'plants'))
  return {rows,groups}
}

async function main(){
  const string={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,out]}=parseArgs({allowPositionals:true,options:{
    arm:string,channel:string,timeout:string,width:string,warm:string,software:flag}})
  const arm=v.arm??'stock',width=Number(v.width??1280),warm=Number(v.warm??45),timeout=Number(v.timeout??460000)
  assert(out&&['stock','own','single','split'].includes(arm)&&[width,warm,timeout].every(n=>Number.isInteger(n)&&n>0),
    'Expected BUILD NEW_DIR --arm stock|own|single|split')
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
    const host={arm:'stock',schedule:arm,build,site:'forest',entry:true,options:{...v,trace:true},viewport,
      version:browser.version(),platform:process.platform,cpu:cpus()[0]?.model,cores:cpus().length,
      ram:totalmem(),warm,duration:4000,args}
    save('host',host)
    const trace=traceCadence(browser,page),installed=[]
    await page.addInitScript(installAudio)
    await page.addInitScript({content:'('+installCadence+')({arm:"stock",trace:true},'+gateFrames+');('+sceneryCoverage+')()'})
    const onArmed=async()=>{
      await trace.onArmed()
      const ready=[]
      for(const worker of page.workers()){
        const name=/\/(pasture|gardener|far|landscape)\.worker[-.]/.exec(worker.url())?.[1]
        if(!name)continue
        const index=installed.push(name)-1
        ready.push(worker.evaluate(sceneryWorker,{name,index,arm}))
      }
      await Promise.all(ready)
      for(const name of ['pasture','gardener','far','landscape'])assert(installed.includes(name),'Missing '+name)
    }
    const log=await runEntry(page,url,'forest',warm,timeout,false,{onArmed,onDone:trace.onDone})
    const data=await page.evaluate(()=>window.__cadence).catch(()=>null)
    const coverage=await page.evaluate(()=>window.__sceneryCoverage).catch(()=>null)
    const errors=[...log.errors,...data?.errors??[]]
    let cpu,summary,strict,tasks,display,slices,work,scene
    const scope='Traced native 4s entry. Only lateral worker concurrency changes after warm-up. No requests deleted. Permit waits and services are elapsed times. Coverage and queue lengths can differ. No fidelity or final frame-rate claim.'
    try{
      cpu=await trace.report((k,d)=>{save(k,d);if(k==='tasks')tasks=d;if(k==='display')display=d},log,data?.rows??[])
    }catch(e){errors.push(String(e))}
    try{
      if(!v.software){
        assert(log.gpu&&!/swiftshader|software|llvmpipe/i.test(log.gpu),'Unexpected software renderer')
        if(process.platform==='darwin')strict=auditEntry(host,log,basename(build),'forest')
      }
      summary=cadence(log,data,host)
      assert(coverage.length===log.frames.length&&coverage.every((q,i)=>q.i===i&&q.tiles.covered&&
        q.woods.drawn===log.frames[i].trees&&q.woods.branches===log.frames[i].branches),'Missing live scene')
      const active=log.frames.slice(0,log.wall.updates)
      scene={trees:avg(active.map(f=>f.trees)),branches:avg(active.map(f=>f.branches)),pending:log.wall.pending,
        visibleTiles:avg(coverage.slice(0,active.length).map(q=>q.tiles.shown))}
      const {events,anchor}=tasks
      slices=analyze(events,display,anchor,log,data.rows)
      const start=events.find(e=>e.name==='flight-cpu-start').ts+(log.start-anchor)*1000
      work=activity(events,start,start+log.duration*1000,arm,installed)
    }catch(e){errors.push(String(e))}
    save('cadence',{host,log,data,errors,summary,cpu,strict,scope})
    save('scenery',{arm,errors,scene,installed,coverage,slices,work,scope})
    console.log(JSON.stringify({arm,errors,summary,scene,shown:cpu?.presentation?.inWindow,
      moving:cpu?.presentation?.advancing,world:slices?.phasesMs.world,groups:work?.groups}))
    if(errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
