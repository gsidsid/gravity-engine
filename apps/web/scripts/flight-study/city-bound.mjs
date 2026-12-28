// From apps/web with a renderer-fixture release. See city-bound.md.
// node scripts/flight-study/city-bound.mjs BUILD NEW_DIRECTORY --proofOnly
// node scripts/flight-study/city-bound.mjs BUILD NEW_DIRECTORY --gpu --steps 32
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {platform} from 'node:os'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {runRoutes,matchRoutes} from './route.mjs'
import {cityBound} from './city-bound-page.mjs'

const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
const stats=a=>{
  const sorted=a.slice().sort((a,b)=>a-b)
  return {n:a.length,mean:mean(a),p50:sorted[Math.ceil(.5*a.length)-1],p95:sorted[Math.ceil(.95*a.length)-1]}
}
export function boundSummary(logs,trace){
  const errors=[...trace.errors],rows=[]
  const fabric=trace.family==='WALL_FABRIC'
  if(!trace.programs.length||logs.length!==trace.arms.length||trace.pending||trace.disjoint)
    errors.push('Missing program, incomplete sequence or invalid timer')
  const time=new Map()
  for(const [s,i,t] of trace.queries){
    const id=s+'/'+i,a=time.get(id)??[]
    if(!(Number.isFinite(t)&&t>=0))errors.push('Invalid GPU timer '+id)
    a.push(t)
    time.set(id,a)
  }
  const seen={}
  for(const [i,log] of logs.entries()){
    const arm=trace.arms[i],mode=log.mode
    const error=s=>errors.push(i+' '+mode+' '+arm+' '+s)
    const control=seen[mode]??=log
    const mismatches=matchRoutes(control,log)
    if(mismatches.length||!log.timing||log.sequence!==i){
      error([...mismatches,...log.errors].join(', ')||'Invalid timing')
      continue
    }
    const frames=log.frames.slice(1)
    if(frames.some((r,k)=>r.render.join('/')!==control.frames[k+1].render.join('/')))
      error('Different internal resolution')
    if(frames.some(({index,bound:b})=>!b||b.arm!==arm||b.index!==index||b.sequence!==i||
      !(b.calls>0&&b.indices>0&&b.copies>0)||
      b.switched!==(['flat','lean','general','candidate'].includes(arm)?b.calls:0))){
      error('Missing or incomplete family')
      continue
    }
    const work=frames.map(r=>r.bound)
    if(arm==='proof'){
      const tests=trace.proof.filter(t=>t.mode===mode)
      if(tests.length!==3||!tests.some(t=>t.depth==='prior')||
        !tests.some(t=>t.depth==='clear'&&(fabric?t.general:t.flat)?.covered>0)||
        tests.some(t=>t.calls!==log.frames[t.index]?.bound?.calls||
          t.indices!==log.frames[t.index]?.bound?.indices||(fabric?[t.general,t.relinked]:[t.flat,t.lean]).some(
            r=>!r||r.added||r.missing||r.depth||fabric&&(!r.changed||r.changed.length!==4||r.changed.some(n=>n!==0)))))
        error('Coverage or depth proof failed or empty')
      continue
    }
    const q=work.map(r=>time.get(i+'/'+r.index)??[])
    const gpu=trace.timer&&arm!=='omit'
    if(gpu&&q.some((a,k)=>!a.length||a.length!==work[k].spans))error('Incomplete GPU timing')
    rows.push({i,arm,mode,meanMs:log.timing.elapsed/log.steps,p50:log.timing.p50,p95:log.timing.p95,
      render:frames[0].render,calls:stats(work.map(b=>b.calls)),indices:stats(work.map(b=>b.indices)),
      gpu:gpu?stats(q.map(a=>a.reduce((x,y)=>x+y,0))):undefined,issues:log.issues})
  }
  for(const row of rows){
    const baseline=fabric?'general':'stock'
    if(row.arm===baseline)continue
    const stock=rows.filter(r=>r.mode===row.mode&&r.arm===baseline)
    const a=stock.findLast(r=>r.i<row.i),b=stock.find(r=>r.i>row.i)
    if(!a||!b){errors.push('Unbracketed '+row.arm);continue}
    const control=mean([a.meanMs,b.meanMs])
    const reference=mean([a.indices.mean,b.indices.mean])
    row.delta={vsStockMs:control-row.meanMs,stockDriftMs:Math.abs(a.meanMs-b.meanMs),
      vsStockGpuMs:row.gpu?mean([a.gpu.mean,b.gpu.mean])-row.gpu.mean:undefined,
      indexRatio:row.indices.mean/reference}
    if(Math.abs(row.delta.indexRatio-1)>.05)errors.push('Family work differs by >5% at '+row.i)
  }
  const estimates=[]
  if(fabric){
    for(const mode of Object.keys(seen)){
      const group=rows.filter(r=>r.mode===mode)
      if(!group.length)continue
      const general=group.filter(r=>r.arm==='general'),candidate=group.filter(r=>r.arm==='candidate')
      if(general.length!==2||candidate.length!==2||candidate.some(c=>!c.delta)){
        errors.push('Incomplete shader bracket for '+mode)
        continue
      }
      const cost=(rows,read)=>mean(rows.map(read))
      const saved=read=>cost(general,read)-cost(candidate,read)
      estimates.push({mode,intervalMs:saved(r=>r.meanMs),
        driftMs:Math.abs(general[0].meanMs-general[1].meanMs),
        gpuMs:trace.timer&&group.every(r=>r.gpu)?saved(r=>r.gpu.mean):null})
    }
    return {family:trace.family,proof:trace.proof,errors,rows,estimates:errors.length?[]:estimates,
      limits:'Identical draws, ordinary uniforms and uniform blocks. Compares deferred outputs and depth at sampled poses. Relinked programs affect scheduling. Use an independent uninstrumented run to assess game performance.'}
  }
  if(!errors.length)for(const mode of Object.keys(seen)){
    const group=rows.filter(r=>r.mode===mode),stock=group.filter(r=>r.arm==='stock')
    const find=k=>group.find(r=>r.arm===k)
    if(!group.length)continue
    const flat=find('flat'),lean=find('lean'),omit=find('omit')
    if(stock.length!==2||!flat||!lean||!omit){errors.push('Missing comparison arm for '+mode);continue}
    const overhead=(stockA,stockB,f,l)=>({
      stockDriftMs:Math.abs(stockA-stockB),
      fragmentMs:(stockA+stockB)/2-f,
      supplementaryVertexAndVaryingMs:f-l,
    })
    estimates.push({mode,interval:{...overhead(...stock.map(r=>r.meanMs),flat.meanMs,lean.meanMs),
      remainingVsOmissionMs:lean.meanMs-omit.meanMs},
      gpu:trace.timer?{...overhead(...stock.map(r=>r.gpu.mean),flat.gpu.mean,lean.gpu.mean),
        remainingDrawMs:lean.gpu.mean}:undefined})
  }
  return {family:trace.family,proof:trace.proof,errors,rows,estimates:errors.length?[]:estimates,
    limits:'Broken material controls. Intervals are submission times. GPU spans include program changes and work between adjacent family draws. Impact on delivered FPS requires a separate visual-equivalence trial.'}
}

async function run(){
  const flag={type:'boolean'},string={type:'string'}
  const {values:v,positionals:[build,dir]}=parseArgs({allowPositionals:true,options:{
    width:string,channel:string,steps:string,rate:string,warm:string,modes:string,timeout:string,
    software:flag,proofOnly:flag,lowStreet:flag,gpu:flag,reverse:flag,unsettled:flag,family:string,reference:string,
  }})
  const modes=(v.modes||'timed').split(','),family=v.family||'WALL_PANES'
  if(!build||!dir||!['WALL_PANES','PROFILE_PANES','CITY_SHAPES','WALL_FABRIC'].includes(family)||
    modes.some(k=>!['timed','zoom'].includes(k))||new Set(modes).size!==modes.length)
    throw Error('Use BUILD NEW_DIR [--modes timed,zoom] [--family WALL_PANES|PROFILE_PANES|CITY_SHAPES]')
  const steps=Number(v.steps??(v.proofOnly?4:32)),width=Number(v.width??1280)
  const cuts=family==='WALL_FABRIC'?['general','candidate','candidate','general']:['stock','flat','lean','omit','stock']
  if(v.reverse)cuts.reverse()
  const blocks=modes.flatMap(mode=>(v.proofOnly?['proof']:['proof',...cuts]).map(arm=>({mode,arm})))
  const arms=blocks.map(r=>r.arm)
  mkdirSync(dir)
  const save=(name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(platform()==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    save('host',{build,platform:platform(),browser:browser.version(),args,v,blocks})
    let references=[]
    if(v.reference){
      const load=f=>JSON.parse(readFileSync(join(v.reference,f+'.json'),'utf8'))
      const host=load('host'),trace=load('trace')
      if(trace.family!==family||family!=='WALL_FABRIC'||host.browser!==browser.version()||
         resolve(build)!==resolve(host.build)||trace.errors.length||!trace.proof.length)throw Error('Different or incomplete reference capture')
      references=trace.programs.filter(p=>p.general&&p.fullVertex&&p.vs&&p.fs)
      if(!references.length)throw Error('No full, paired vertex sources in reference')
    }
    await page.addInitScript(cityBound,{family,arms,timer:!!v.gpu,references})
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,
      site:'city',modes:blocks.map(b=>b.mode),steps,rate:Number(v.rate??steps/4),warm:Number(v.warm??12),
      lowStreet:!!v.lowStreet,timeout:Number(v.timeout??420)*1000,settle:!v.unsettled,
      async onLog(log){
        save('pass-'+log.sequence,log)
        const trace=await page.evaluate(()=>window.__cityBound)
        save('trace',trace)
        console.log(log.sequence,log.mode,arms[log.sequence],log.errors.slice(0,2),trace.errors.slice(0,1),
          log.frames[1]?.bound,trace.proof.length,trace.programs.length)
        if(trace.errors.length||log.errors.length)throw Error('Failed observation. See trace and pass.')
        if(arms[log.sequence]==='proof'&&(!trace.programs.length||!trace.proof.some(t=>t.mode===log.mode&&(t.flat??t.general)?.covered)))
          throw Error('Missing family or no covered pixels')
      }})
    const trace=await page.evaluate(async()=>{
      const limit=performance.now()+30000
      while(window.__cityBound.pending&&performance.now()<limit){
        await new Promise(requestAnimationFrame)
        window.__cityPoll()
      }
      return window.__cityBound
    })
    save('trace',trace)
    const report=boundSummary(logs,trace)
    if(v.gpu&&!trace.timer)report.errors.push('GPU timer unavailable')
    save('bounds',report)
    console.log(JSON.stringify(report))
    if(report.errors.length)process.exitCode=1
  }finally{
    await browser?.close()
    await server.close()
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
