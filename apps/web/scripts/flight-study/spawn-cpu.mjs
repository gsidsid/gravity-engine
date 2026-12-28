// node scripts/flight-study/spawn-cpu.mjs BUILD forest NEW_DIR --probe blank --channel chrome --trace
// Add --maps at renderer-fixture build time for original source locations.
// Use --require-maps here to reject unmapped runs. CPU diagnostics only.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runLive} from './wall-live.mjs'
import {assetReader,spawnProfile} from './spawn-cpu-report.mjs'

// Chrome tracing is browser-wide. Retain only the two marks, thread
// metadata and top-level task spans. The reader requires the exact PID
// and TID carrying both marks and rejects any other thread.
export async function taskTrace(browser,threads=false){
  const session=await browser.newBrowserCDPSession(),events=[]
  let dropped=false
  const complete=new Promise(resolve=>session.on('Tracing.tracingComplete',e=>{
    dropped=!!e.dataLossOccurred
    resolve()
  }))
  session.on('Tracing.dataCollected',({value})=>{
    for(const e of value){
      const {name,ph,pid,tid,ts,dur,tdur}=e
      if(name==='thread_name'&&(threads||e.args?.name==='CrRendererMain'))
        events.push({name,pid,tid,thread:e.args.name})
      else if(name==='flight-cpu-start'||name==='flight-cpu-stop'||threads&&/^flight-(?:worker|matrix)-/.test(name)||
          ph==='X'&&/^(?:ThreadControllerImpl::)?RunTask$/.test(name))
        events.push({name,pid,tid,ts,dur,tdur})
    }
  })
  await session.send('Tracing.start',{transferMode:'ReportEvents',
    categories:'-*,toplevel,disabled-by-default-devtools.timeline,blink.user_timing'})
  return async()=>{
    await session.send('Tracing.end')
    let timer
    try{
      await Promise.race([complete,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Timed out draining renderer trace')),30000)
      })])
    }finally{clearTimeout(timer);await session.detach()}
    if(dropped)throw Error('Lost renderer trace events')
    return events
  }
}

export async function captureSpawnCpu({browser,page,trace,origin,save}){
  const session=await page.context().newCDPSession(page),clock={}
  let profile,events,finish
  const metrics=async()=>{
    const {metrics}=await session.send('Performance.getMetrics')
    return Object.fromEntries(metrics.map(m=>[m.name,m.value]))
  }
  const mark=key=>page.evaluate(name=>performance.mark(name).startTime,'flight-cpu-'+key)
  return {
    async onArmed(){
      // The page has finished launching. Never attach the profiler to a
      // worker, the browser process or a separately launched blank page.
      const {targetInfo:target}=await session.send('Target.getTargetInfo')
      if(target.type!=='page'||!target.url.startsWith(origin+'/sandbox.html?flight='))
        throw Error('Wrong CDP target '+target.type)
      clock.target=target.type
      clock.url=target.url
      await session.send('Performance.enable')
      await session.send('Profiler.enable')
      await session.send('Profiler.setSamplingInterval',{interval:1000})
      if(trace)finish=await taskTrace(browser)
      await session.send('Profiler.start')
      clock.before=await metrics()
      clock.start=await mark('start')
    },
    async onDone(){
      clock.stop=await mark('stop')
      clock.after=await metrics()
      save('clock.json',clock)
      profile=(await session.send('Profiler.stop')).profile
      save('page.cpuprofile',profile)
      await session.detach()
      if(finish){
        events=await finish()
        save('tasks.json',events)
      }
    },
    analyze(log,build){
      if(!profile)throw Error('No native V8 samples')
      return spawnProfile(log,profile,clock,assetReader(build,origin),events)
    },
  }
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    width:arg,warm:arg,seconds:arg,probe:arg,timeout:arg,channel:arg,software:flag,trace:flag,'require-maps':flag,
  }})
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const width=Number(v.width??1280),warm=Number(v.warm??30),seconds=Number(v.seconds??12)
  const timeout=Number(v.timeout??240000),probe=v.probe??'stock'
  if(!out||!['forest','dune','city'].includes(site)||!['stock','blank','lean'].includes(probe)||
      ![4,8,12].includes(seconds)||!Number.isInteger(warm)||warm<1||!Number.isInteger(width)||width<320||width>4096||
      !Number.isInteger(timeout)||timeout<1)throw Error('Use BUILD forest|city|dune NEW_DIR [--probe stock|blank|lean --trace]')
  mkdirSync(out)
  const save=(file,data)=>writeFileSync(join(out,file),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    save('host.json',{build,site,probe,seconds,warm,width,args,options:v,version:browser.version()})
    const cpu=await captureSpawnCpu({browser,page,trace:v.trace,origin:url,save})
    const log=await runLive({page,url,site,warm,timeout,duration:seconds*1000,probe,
      onArmed:cpu.onArmed,onDone:cpu.onDone})
    log.clock='Instrumented native spawn with V8 profiling. No throughput claims.'
    if(!v.software&&(!log.gpu||/SwiftShader|llvmpipe|software/i.test(log.gpu)))log.errors.push('Unexpected software renderer')
    save('spawn-cost.json',log)
    await browser.close()
    browser=undefined
    if(log.errors.length)throw Error(log.errors.join('\n'))
    const result=cpu.analyze(log,build)
    save('spawn-cpu.json',result)
    console.log(JSON.stringify({frames:result.frames,metrics:result.metrics,ms:result.profileWindowMs,tasks:result.tasks}))
    for(const [phase,g] of Object.entries(result.groups)){
      console.log(phase,JSON.stringify({ms:g.wallMsPerFrame,samples:g.samples,classes:g.classes,mapped:g.mapped,
        files:g.files.slice(0,5),self:g.self.slice(0,4),inclusive:g.inclusive.slice(0,3)}))
    }
    if(v['require-maps']&&result.groups.all.mapped<.8*result.groups.all.script)
      throw Error('Original source locations for fewer than 80% of script samples')
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
