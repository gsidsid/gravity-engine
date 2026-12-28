// node scripts/flight-study/target-study.mjs BUILD dune OUT --channel chrome --verify --at 30,60
// --proof runs only overwrite checks. --verify runs these AFTER all timed
// passes. Without either flag, timings alone cannot establish equivalence.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes,matchRoutes} from './route.mjs'
import {terrainTargets} from './terrain-targets.mjs'
import {targetStudy} from './target-study-page.mjs'

export function targetPlan({modes,proof,verify,arms,flip}){
  const timed=['sham',...arms]
  if(flip)timed.reverse()
  const bracket=['baseline',...timed.flatMap(a=>[a,'baseline'])]
  const plan=proof?[]:modes.flatMap(mode=>bracket.map(name=>({
    mode,name,action:name==='sham'?'baseline':name,
  })))
  if(proof||verify)for(const mode of modes)plan.push({mode,name:'proof',action:'baseline'})
  return plan
}

// Match all four wavelet levels, six down and five up. Resolve and
// highlights use physical pixels even when the internal budget shrinks.
export function destinations([w,h],[width,height]){
  const draws=[['trace',w/2,h/2,3],['gather',w/2,h/2,3]]
  for(let i=0;i<4;i++)draws.push(['smooth',w/2,h/2,2])
  draws.push(['shade',w,h,1],['resolve',width,height,1])
  const chain=[]
  for(let i=0;i<6;i++){
    width=Math.max(2,width>>1)
    height=Math.max(2,height>>1)
    chain.push([width,height])
    draws.push(['shrink',width,height,1])
  }
  for(let i=4;i>=0;i--)draws.push(['grow',...chain[i],1])
  draws.push(['meter',1,1,1])
  return draws
}

export function validTarget(frame,row,arm,timer){
  if(!frame?.active||!frame.whole||!frame.lighting||!frame.tiles?.covered||!frame.low||
     frame.phase!==row.phase||frame.index!==row.index||!row.complete||
     row.mode!==arm.mode||row.arm!==arm.name||row.action!==arm.action)return false
  const expected=destinations(frame.render,frame.output)
  if(JSON.stringify(row.draws)!==JSON.stringify(expected)||
     row.bytes!==expected.reduce((n,[,w,h,c])=>n+w*h*c*8,0))return false
  if(arm.name==='proof')return row.checks.length===expected.length&&expected.every(([name,w,h,c],i)=>{
    const check=row.checks[i]
    return check.name===name&&check.components===w*h*4*c&&check.markers===2*c&&
      ['poison','other','clear','invalidate'].every(k=>check.differences[k]===0)
  })
  return !row.checks.length&&(!timer||[row.lightMs,row.postMs].every(t=>Number.isFinite(t)&&t>=0))
}

export function targetResults(logs,data,options){
  const {plan,steps,at,software,width,height}=options
  const errors=[...data.errors],rows=[],pairs=[]
  const avg=a=>a.reduce((s,v)=>s+v,0)/a.length
  if(logs.length!==plan.length||data.pending||data.disjoint||
      data.frames.length!==plan.reduce((n,arm)=>n+(arm.name==='proof'?at.length:steps),0))
    errors.push('Incomplete target passes or disjoint timer')
  const prior=new Map()
  for(const [i,arm] of plan.entries()){
    const log=logs[i],proof=arm.name==='proof'
    if(!log?.done||log.errors.length||!log.settle||!log.gpu||log.sequence!==i||
       log.intervention!==arm.name||log.mode!==arm.mode||!proof&&!log.timing||
       !software&&/SwiftShader|llvmpipe|software/i.test(log.gpu)){
      errors.push('Invalid route or device '+i,...(log?.errors??[]))
      continue
    }
    const before=prior.get(arm.mode)
    if(before){
      errors.push(...matchRoutes(before,log))
      if(!proof&&log.frames.some((f,j)=>f.render.join()!==before.frames[j]?.render.join()))
        errors.push('Mismatched internal resolution on '+i)
    }else prior.set(arm.mode,log)
    const frames=data.frames.filter(r=>r.sequence===i)
    const indices=proof?at:Array.from({length:steps},(_,j)=>j+1)
    if(frames.length!==indices.length||frames.some((r,j)=>r.index!==indices[j]||
        log.frames[r.index]?.output.join()!==[width,height].join()||
        !validTarget(log.frames[r.index],r,arm,data.timer))){
      errors.push('Missing, mismatched or invalid draw evidence on '+i)
      continue
    }
    const row={i,...arm,issues:log.issues,meanBytes:avg(frames.map(x=>x.bytes))}
    if(proof)row.compared=frames.reduce((n,r)=>n+r.bytes/2*4,0)
    else{
      row.callbackMs=log.timing.elapsed/steps
      row.p95=log.timing.p95
      if(data.timer){
        row.lightMs=avg(frames.map(x=>x.lightMs))
        row.postMs=avg(frames.map(x=>x.postMs))
        row.gpuMs=row.lightMs+row.postMs
      }
    }
    rows.push(row)
  }
  if(!errors.length)for(const trial of rows){
    if(['baseline','proof'].includes(trial.name))continue
    const left=rows[trial.i-1],right=rows[trial.i+1]
    const pair={name:trial.name,mode:trial.mode,sequence:trial.i}
    for(const field of ['callbackMs','p95',...(data.timer?['gpuMs','lightMs','postMs']:[])]){
      const a=left[field],b=trial[field],c=right[field]
      pair[field]={values:[a,b,c],saved:(a+c)/2-b,drift:c-a,lowerThanBoth:b<Math.min(a,c)}
    }
    pairs.push(pair)
  }
  return {errors,rows,pairs}
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    software:flag,channel:arg,width:arg,steps:arg,warm:arg,timeout:arg,modes:arg,at:arg,
    arms:arg,flip:flag,proof:flag,verify:flag,lowStreet:flag,'no-timer':flag,
  }})
  const steps=Number(v.steps??120),warm=Number(v.warm??45)
  const width=Number(v.width??1280),height=Math.round(width*9/16)
  const modes=(v.modes??'timed,zoom').split(','),arms=(v.arms??'invalidate,clear').split(',')
  const at=(v.at??String(steps/2)).split(',').map(Number).sort((a,b)=>a-b)
  if(!out||!['city','forest','dune'].includes(site)||v.lowStreet&&site!=='city'||v.proof&&v.verify||
      !modes.every(k=>['timed','zoom'].includes(k))||!arms.every(k=>['invalidate','clear'].includes(k))||
      !at.every(n=>Number.isInteger(n)&&n>=1&&n<=steps)||[modes,arms,at].some(a=>new Set(a).size!==a.length)||
      !Number.isInteger(width)||width<320||width>4096)
    throw Error('Use BUILD dune|city|forest OUT [--modes timed,zoom --proof | --verify --at 30,60]')
  const plan=targetPlan({...v,modes,arms})
  const timers=!v.proof&&!v['no-timer']
  const options={...v,site,build:resolve(build),steps,warm,width,height,plan,timers,modes,arms,at}
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:options.build},preview:{host:'127.0.0.1',port:0}})
  const report={options,args,errors:[],logs:[],scope:'Warm, same trajectory per bracket. Sham repeats stock. Callback times include scheduling and streaming. GPU intervals cover trace through shade including lamp pool, and resolve through exposure. Nominal bytes describe destinations, not observed traffic. Proof-only passes compare every RGBA component after four load actions on held draws and are never timed.'}
  let browser
  try{
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    report.version=browser.version()
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.addInitScript({content:'('+targetStudy+')('+JSON.stringify({plan,at,timers})+','+terrainTargets+')'})
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,
      site,modes:plan.map(a=>a.mode),steps,warm,rate:steps/4,settle:true,
      interventions:plan.map(arm=>({...arm,stats:{writes:0,transfers:0,rectangles:0,promotions:0}})),
      lowStreet:v.lowStreet,timeout:Number(v.timeout??480)*1000,onLog:async log=>{
        if(plan[log.sequence].name==='proof')delete log.timing
        report.logs.push(log)
        if(log.done)await page.evaluate(()=>window.__targetsPoll?.())
        console.log(log.sequence,log.mode,log.intervention,log.timing?.fps??'untimed',log.errors)
      }})
    report.data=await page.evaluate(()=>window.__targetStudy)
    Object.assign(report,targetResults(logs,report.data,options))
  }catch(e){report.errors.push(String(e.stack??e))}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'targets.json'),JSON.stringify(report))
    for(const p of report.pairs??[])console.log(JSON.stringify(p))
    for(const r of report.rows??[])if(r.name==='proof')console.log(JSON.stringify(r))
    if(report.errors.length){console.error(report.errors.slice(0,12));process.exitCode=1}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
