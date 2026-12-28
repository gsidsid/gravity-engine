// node scripts/flight-study/ray-study.mjs BUILD dune OUT --channel chrome --at 30,60 --modes timed,zoom
// Existing renderer fixture only. All route timings include instrumentation
// stalls and are deliberately omitted. Use the paired samples within poses.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes} from './route.mjs'
import {studyRays,rayDifference} from './ray-study-page.mjs'
import {raySource} from './ray-study-source.mjs'

export function rayResults(logs,data,options) {
  const errors=[...data.errors], rows=[]
  const {at,rounds,arms,width,height,modes}=options
  const timer=data.timer&&!data.disjoint&&!data.pending
  if(!data.matched||data.pending||data.disjoint)errors.push('Missing or disjoint ray data')
  if(data.frames.length!==at.length*modes.length||logs.length!==modes.length)errors.push('Wrong trace count')
  for(const [i,log] of logs.entries()) {
    errors.push(...log.errors)
    if(!log.done||!log.settle||log.mode!==modes[i]||!log.gpu||
        !options.software&&/SwiftShader|llvmpipe|software/i.test(log.gpu))errors.push('Invalid route or device')
    for(const index of at){
      const f=log.frames[index], found=data.frames.filter(r=>r.mode===log.mode&&r.index===index)
      const r=found[0], label=log.mode+' '+index
      if(!f?.whole||!f.tiles?.covered||!f.active||!f.lighting||!f.low||found.length!==1||!r.restored||
          !r.valid||r.number%32!==f.phase||f.output.join()!==[width,height].join()||
          f.render.join()!==r.size.map(n=>n*2).join()){
        errors.push('Missing or mismatched trace '+label)
        continue
      }
      const expected=arms.filter(a=>a!=='open'||r.roots[0]<0)
      if(expected.join()!==r.arms.map(a=>a.mode).join())errors.push('Unmatched arms '+label)
      const exact=a=>a?.length===3&&a.every(n=>n===0)
      const checks=r.controls
      const verified=checks?.sameSources&&checks.uniforms>0&&['stock','shared','fresh'].every(k=>{
        const w=checks[k]
        return w?.exact&&exact(w.delta)&&exact(w.repeat)&&
          (k==='stock'||w.count===checks.uniforms&&w.mismatches?.length===0)
      })
      if(!verified)errors.push('Ray identity not established '+label)
      const row={pose:label,phase:r.phase,issues:f.issues,roots:r.roots,valid:r.valid,ship:r.ship,
        verified:!!verified,counts:r.arms.find(a=>a.mode==='census')?.counts,results:{}}
      rows.push(row)
      for(const a of r.arms){
        if(a.error||['census','broken'].includes(a.mode))continue
        const destructive=['no-bvh','no-screen'].includes(a.mode)
        if(!destructive&&(!verified||!exact(a.delta)||!exact(a.repeat))){
          errors.push('Unverified exact arm '+a.mode+' '+label)
          continue
        }
        const valid=a.rounds.length===rounds&&a.rounds.every(round=>
          ['0110','1001'].includes(round.map(s=>s.trial).join(''))&&round.every(s=>Number.isFinite(s.wallMs)&&
          (!timer||Number.isFinite(s.gpuMs)&&s.gpuMs>=0)))
        if(!valid){errors.push('Incomplete ray samples '+label+' '+a.mode);continue}
        const pairs=key=>a.rounds.map(round=>{
          const avg=arm=>round.filter(s=>s.trial===arm).reduce((sum,s)=>sum+s[key],0)*.5
          const stock=avg(0),trial=avg(1)
          return {stock,trial,saved:stock-trial}
        })
        row.results[a.mode]={delta:a.delta,gpu:timer?pairs('gpuMs'):null,wall:pairs('wallMs')}
      }
    }
  }
  return {errors,rows}
}

async function main(){
  const arg={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    channel:arg,software:flag,width:arg,steps:arg,warm:arg,rounds:arg,timeout:arg,at:arg,modes:arg,arms:arg,lowStreet:flag,
  }})
  const steps=Number(v.steps??120),rounds=Number(v.rounds??4),width=Number(v.width??1280),height=Math.round(width*9/16)
  const warm=Number(v.warm??45),at=(v.at??String(steps/2)).split(',').map(Number),modes=(v.modes??'timed,zoom').split(',')
  const variants=['gate','reuse','open','no-bvh','no-screen'],chosen=v.arms?v.arms.split(','):variants
  const arms=['control',...chosen,'census','broken']
  if(!out||!['dune','forest','city'].includes(site)||v.lowStreet&&site!=='city'||
      !modes.every(m=>['timed','zoom'].includes(m))||!chosen.every(a=>variants.includes(a))||
      !at.every(n=>Number.isInteger(n)&&n>0&&n<=steps)||[arms,at,modes].some(list=>new Set(list).size!==list.length)||
      !(Number.isInteger(rounds)&&rounds>0&&rounds<=12&&width>=320&&width<=4096))
    throw Error('Use BUILD dune|forest|city OUT [--at 30,60 --rounds 4 --modes timed,zoom --lowStreet]')
  const options={...v,site,build:resolve(build),width,height,steps,warm,at,modes,rounds,arms}
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  mkdirSync(out)
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:options.build},preview:{host:'127.0.0.1',port:0}})
  const report={options,args,errors:[],scope:'One ray stage versus the actual stock program with all release inputs fixed per pose. The GPU query encloses only the draw. Wall time includes a one-pixel blocking read. Full float comparisons bracket each trial and stock restoration. Unverified poses retain only destructive ceiling diagnostics. No-BVH and no-screen intentionally change lighting. No frame-rate inference.'}
  let browser
  try {
    browser=await chromium.launch({channel:v.channel??'chromium',args})
    report.version=browser.version()
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    await page.addInitScript({content:'('+studyRays+')('+JSON.stringify({at,rounds,arms})+','+raySource+','+rayDifference+')'})
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,
      site,modes,steps,warm,rate:steps/4,lowStreet:v.lowStreet,timeout:Number(v.timeout??480)*1000,settle:true})
    report.poses=logs.map(l=>({gpu:l.gpu,mode:l.mode,errors:l.errors,issues:l.issues,
      evidence:l.route?.evidence,frames:at.map(i=>l.frames[i])}))
    report.data=await page.evaluate(()=>window.__rayRead())
    Object.assign(report,rayResults(logs,report.data,options))
  }catch(e){report.errors.push(String(e.stack??e))}
  finally{
    await browser?.close()
    await server.close()
    writeFileSync(join(out,'rays.json'),JSON.stringify(report,null,2))
    for(const r of report.rows??[]){
      const saved=Object.fromEntries(Object.entries(r.results).map(([k,res])=>
        [k,(res.gpu??res.wall).map(s=>Math.round(s.saved*1000)/1000)]))
      console.log(JSON.stringify({pose:r.pose,phase:r.phase,valid:r.valid,ship:r.ship,
        verified:r.verified,counts:r.counts,clock:report.data.timer?'gpu':'wall',saved}))
    }
    if(report.errors.length){console.error(report.errors.slice(0,10));process.exitCode=1}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
