// Private renderer fixture only. One fresh launch per policy. No local
// measurements. Run in the remote runner from apps/web. The ordinary
// reporting course is untouched. --stress is a separate safety exercise.
import {mkdirSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {installGrove} from './grove-admission-page.mjs'
import {replaceOnce} from './grove-admission-build.mjs'

// Advance, slam the brakes, fly backwards along the same corridor, stop.
// On each stop zoom in from the normal 56m chase eye to expose near trees.
// Keep attitude fixed during return so exactly the same trees can re-enter.
export function stressHooks(){
  const fixture=new URL('./route-page.mjs',import.meta.url).href
  const review=new URL('./route.mjs',import.meta.url).href
  return registerHooks({load(url,context,next){
    const result=next(url,context)
    if(url!==fixture&&url!==review)return result
    let s=Buffer.from(result.source).toString('utf8')
    if(url===fixture){
      s=replaceOnce(s,'const i=zoom?Math.floor(steps/2):Math.max(0,n), p=points[i]',`const q=steps/4, j=Math.max(0,n)
      const i=j<=q?j:j<=2*q?q:j<=3*q?3*q-j:0,p=points[i]
      const sign=j<q?1:j<2*q?0:j<3*q?-1:0`)
      s=replaceOnce(s,'const level=levelAt(n)','const level=(j>q&&j<2*q||j>3*q)?1.82:2')
      s=replaceOnce(s,'const local=zoom?[0,0,0]:[speed*Math.cos(yaw),climb,speed*Math.sin(yaw)]',
        'const local=[sign*speed*Math.cos(yaw),sign*climb,sign*speed*Math.sin(yaw)]')
    }else{
      s=replaceOnce(s,'const point=zoom?Math.floor(steps/2):i,p=route.points[point]',
        'const point=i<=steps/4?i:i<=steps/2?steps/4:Math.max(0,3*steps/4-i),p=route.points[point]')
      s=replaceOnce(s,'const expected=zoom?targets[leg]*(1+leg-t)+targets[leg+1]*(t-leg):2',
        'const expected=i>steps/4&&i<steps/2||i>3*steps/4?1.82:2')
    }
    return {...result,source:s}
  }})
}
const sum=(jobs,fn)=>jobs.reduce((n,j)=>n+fn(j),0)
const ms=jobs=>Math.round(sum(jobs,j=>j.reply?.workerMs??0))
export function assess(log,trace){
  const {eyes,jobs}=trace
  const errors=[...log.errors,...trace.errors]
  const first=log.frames[0].ms,end=log.frames.at(-1).ms
  if(eyes.length!==log.frames.length)errors.push('Missing grove updates')
  for(const f of log.frames){
    const x=eyes[f.index]
    if(!x||!f.observer||x.eye.some((n,i)=>!Number.isFinite(n)||Math.abs(n-f.observer[i])>.01)||
      !(x.at>=f.began-.1&&x.at<=f.ms+.1)){
      errors.push('Grove observer or timestamp mismatch at '+f.index)
      break
    }
  }
  const active=t=>t?.recording&&t.at>=first&&t.at<=end
  const posts=jobs.filter(j=>active(j.sent))
  const trees=posts.filter(j=>j.coarse)
  const stale=trees.filter(j=>j.sent.defer)
  const complete=trees.filter(j=>active(j.reply))
  const delayed=jobs.filter(j=>j.coarse&&active(j.delayed))
  const risk=jobs.filter(j=>j.coarse&&(active(j.delayed)||active(j.sent)&&j.sent.defer))
  const sample=(row,when)=>eyes.flatMap(e=>e.at>=when&&e.at<=end?
    e.samples.filter(s=>s.id===row.id&&!s.down&&!s.hidden).map(s=>({...s,frame:e.frame})):[])
  const monitored=risk.map(j=>{
    const after=sample(j,j.delayed?.at??j.sent.at)
    const exposed=after.filter(s=>s.d<=47.25)
    const first=exposed[0]
    return {id:j.id,frame:(j.delayed??j.sent).frame,first:first?.frame,
      firstMissing:exposed.find(s=>!s.full)?.frame,
      min:after.length?Math.min(...after.map(s=>s.d??Infinity)):undefined,
      unknown:after.some(s=>s.d==null),unobserved:!after.length,
      unprotected:exposed.filter(s=>!s.full&&!s.branch).length}
  })
  const eligible=eyes.flatMap(e=>e.samples.filter(s=>!s.hidden&&!s.down&&s.d<=47.25))
  const seen=complete.filter(j=>sample(j,j.reply.at).some(s=>s.d<=47.25&&s.full))
  const metrics={policy:trace.policy,intervalMs:Math.round(end-first),posts:posts.length,
    coarse:trees.length,other:posts.length-trees.length,completed:complete.length,
    coarseWorkerMs:ms(complete),allWorkerMs:ms(posts.filter(j=>active(j.reply))),
    stale:stale.length,staleMs:ms(stale.filter(j=>active(j.reply))),eligibleAfterReply:seen.length,
    bypass:posts.filter(j=>j.sent.bypass).length,
    unknownAtPost:trees.filter(j=>j.sent.d==null).length,
    delayed:delayed.length,withdrawn:delayed.filter(j=>active(j.cancel)).length,
    resumed:delayed.filter(j=>active(j.sent)).length,
    stillHeld:delayed.filter(j=>!active(j.sent)&&!active(j.cancel)).length,
    eligibleSamples:eligible.length,full:eligible.filter(s=>s.full).length,
    branch:eligible.filter(s=>!s.full&&s.branch).length,
    cardOrWorse:eligible.filter(s=>!s.full&&!s.branch).length,
    riskReached:monitored.filter(r=>r.first!=null).length,
    riskMissing:monitored.filter(r=>r.firstMissing!=null).length,
    riskUnknown:monitored.filter(r=>r.unknown||r.unobserved).length,
    queueEnd:log.frames.at(-1).grove?.queued,errors}
  return {metrics,monitored}
}
export function compare(reference,trial){
  const result={lostFull:0,gainedFull:0,failedBranch:0,unknown:0,examples:[]}
  for(const a of reference.eyes){
    const b=trial.eyes[a.frame]
    if(!b||a.eye.some((n,i)=>Math.abs(n-b.eye[i])>.01))throw Error('Different grove eyes')
    const items=new Map(b.samples.map(s=>[s.id,s]))
    for(const r of a.samples){
      if(r.down||r.hidden||!r.full||!(r.d<=47.25))continue
      const t=items.get(r.id)
      if(t?.full)continue
      result.lostFull++
      if(!t||t.d==null)result.unknown++
      else if(!t.branch)result.failedBranch++
      if(result.examples.length<6)result.examples.push({frame:a.frame,id:r.id,d:r.d,branch:t?.branch})
    }
    const was=new Set(a.samples.filter(s=>s.full).map(s=>s.id))
    result.gainedFull+=b.samples.filter(s=>s.full&&!s.hidden&&!s.down&&s.d<=47.25&&!was.has(s.id)).length
  }
  return result
}
// The alternative can displace one unhelpful request with another even
// when a large number of original addresses vanish. Compare multisets,
// excluding slot and response IDs. Worker wall cannot be added to frames.
export function displacement(base,trial){
  const key=j=>JSON.stringify([j.x,j.z,j.height,j.species,j.leaves,j.fine])
  const sent=t=>t.jobs.filter(j=>j.sent?.recording)
  const before=sent(base),after=sent(trial),unmatched=new Map()
  for(const j of before){
    const k=key(j)
    if(!unmatched.has(k))unmatched.set(k,[])
    unmatched.get(k).push(j)
  }
  const additions=after.filter(j=>!unmatched.get(key(j))?.shift())
  const removals=[...unmatched.values()].flat()
  return {before:before.length,after:after.length,matched:after.length-additions.length,
    removed:removals.length,added:additions.length,
    removedCoarse:removals.filter(j=>j.coarse).length,addedCoarse:additions.filter(j=>j.coarse).length,
    removedWorkerMs:ms(removals.filter(j=>j.reply?.recording)),
    addedWorkerMs:ms(additions.filter(j=>j.reply?.recording))}
}
async function run(){
  const b={type:'boolean'},s={type:'string'}
  const {positionals:[build,out],values:v}=parseArgs({allowPositionals:true,options:{
    stress:b,zoom:b,software:b,channel:s,width:s,steps:s,rate:s,warm:s,arms:s}})
  const arms=(v.arms??'fifo,rank,pause').split(',')
  if(!build||!out||v.stress&&v.zoom||arms.some(p=>!['fifo','rank','pause','glide'].includes(p)))throw Error('Expected BUILD OUT [--arms=fifo,rank,pause,glide] [--stress|--zoom]')
  const width=Number(v.width??1280),height=Math.round(width*9/16)
  const steps=Number(v.steps??60),rate=Number(v.rate??30),warm=Number(v.warm??28)
  const hooks=v.stress&&stressHooks()
  const {runRoute,matchRoutes}=await import('./route.mjs')
  if(hooks)hooks.deregister()
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(k,data)=>writeFileSync(join(out,k+'.json'),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser,baseline,control
  const results=[],traces=[]
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    for(const [i,arm] of arms.entries()){
      const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
      await page.addInitScript(installGrove,arm)
      const log=await runRoute({page,url,site:'forest',mode:v.zoom?'zoom':'timed',warm,steps,rate,timeout:840000,settle:true})
      log.groveChallenge=v.stress?'brake-return':log.mode
      const trace=await page.evaluate(()=>window.__groveStudy?.report)
      const name=i+'-'+arm
      save(name,{log,trace})
      await page.close()
      if(log.errors.length||!trace?.eyes.length)throw Error(JSON.stringify(log.errors)+' missing valid replay or observer')
      const {metrics,monitored}=assess(log,trace)
      if(!v.software&&(!log.gpu||/swiftshader|llvmpipe|software/i.test(log.gpu)))metrics.errors.push('Unexpected renderer')
      baseline??=log
      metrics.errors.push(...matchRoutes(baseline,log))
      if(metrics.errors.length)process.exitCode=1
      if(arm==='fifo')control??=trace
      results.push({name,metrics,monitored,timing:log.timing})
      traces.push(trace)
      console.log(name,JSON.stringify(metrics),JSON.stringify(log.timing))
    }
    if(control&&!process.exitCode)for(const [i,trace] of traces.entries()){
      const diff={...compare(control,trace),displacement:displacement(control,trace)}
      results[i].versusFirstFIFO=diff
      console.log(results[i].name,'eligible differences',JSON.stringify(diff))
    }
    save('review',{course:baseline.groveChallenge,scope:'Independent fresh launches. Worker wall for completed requests posted and answered within the measured interval, not CPU or frame savings. Radius within 47.25 m is a conservative visibility candidate, not a pixel claim. Card presence is not guaranteed. A missing sample is never evidence for parity. Brake-return is a separate synthetic safety exercise and must not replace ordinary timing.',results})
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
