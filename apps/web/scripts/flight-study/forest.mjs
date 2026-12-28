// node scripts/flight-study/forest.mjs FIXTURE NEW_DIRECTORY --software --width 320 --steps 16 --sample 4
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { runRoutes } from './route.mjs'
import { forestProbe } from './forest-page.mjs'
import { forestLimbs } from './forest-limbs.mjs'

const str={type:'string'}
const {values:v,positionals:[build,target]}=parseArgs({allowPositionals:true,options:{
  width:str,steps:str,rate:str,speed:str,sample:str,timeout:str,warm:str,channel:str,modes:str,software:{type:'boolean'},
  limbs:{type:'boolean'},branches:{type:'boolean'},
}})
const sample=Number(v.sample??4),steps=Number(v.steps??16),width=Number(v.width??320)
const modes=(v.modes??'timed,zoom').split(',')
const paired=modes.every(k=>['pictures','zoomPictures'].includes(k))
if(!target||!Number.isInteger(sample)||sample<1||steps%sample||
    (!paired&&!modes.every(k=>['timed','zoom'].includes(k)))||new Set(modes).size!==modes.length)
  throw Error('Supply FIXTURE NEW_DIRECTORY. Sample interval must divide the route length.')
mkdirSync(target)
const save=(name,data)=>writeFileSync(join(target,name+'.json'),JSON.stringify(data,null,2))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const args=['--enable-gpu','--mute-audio']
if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(process.platform==='darwin')args.push('--use-angle=metal')
let browser
try{
  browser=await chromium.launch({channel:v.channel??'chromium',args})
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  if(v.limbs)await page.addInitScript(forestLimbs)
  await page.addInitScript(forestProbe,{sample,branches:v.branches})
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site:'forest',modes,
    syncPhase:paired,every:steps,saveShot:({index,png},mode)=>{
      const file=mode+'-'+index+'.png'
      writeFileSync(join(target,file),Buffer.from(png,'base64'))
      return file
    },
    steps,rate:Number(v.rate??steps/4),speed:Number(v.speed??160),warm:Number(v.warm??8),timeout:Number(v.timeout??900)*1000})
  const trace=await page.evaluate(()=>window.__forestReview())
  save('forest',trace)
  const failures=[...trace.errors]
  const summary={}
  for(const log of logs){
    save(log.mode,log)
    failures.push(...log.errors)
    const rows=trace.rows.filter(r=>r.mode===log.mode)
    const results=summary[log.mode]={}
    for(const kind of ['Canopy','Branch layers','Understory','Woods','Total']){
      const selected=rows.filter(r=>kind==='Total'||r.kind===kind)
      if(!selected.length){failures.push('Absent '+kind+' in '+log.mode);continue}
      const sum=fn=>selected.reduce((a,r)=>a+fn(r),0)
      const total=sum(r=>r.copies*r.quads)
      const fraction=fn=>Math.round(1000*sum(fn)/total)/10
      const bad=sum(r=>r.bad)
      results[kind]={draws:selected.length,indicesPerFrame:Math.round(total*6/(steps/sample)),
        clipped:fraction(r=>r.clipped),collapsed:fraction(r=>r.flat),
        emptyInstances:fraction(r=>r.empty*r.quads),deadSuffix:fraction(r=>r.tail),
        range:fraction(r=>r.distance*r.quads),azimuth:fraction(r=>r.side*r.quads),
        either:fraction(r=>r.rejected*r.quads),padded:fraction(r=>r.padded*r.quads),
        refined:fraction(r=>r.refined*r.quads),bad}
      if(bad)failures.push(kind+' candidate discarded inconclusive quads')
      if(v.branches&&kind==='Branch layers'){
        const mismatch=selected.filter(r=>!r.reference||!/^[a-f0-9]{64}$/.test(r.keptHash??'')||
          r.keptHash!==r.reference.keptHash||r.copies-r.empty!==r.reference.copies-r.reference.empty)
        if(selected.length!==steps/sample||!selected.some(r=>r.copies>r.empty)||
           Array.from({length:steps/sample},(_,i)=>(i+1)*sample).some(i=>selected.filter(r=>r.index===i).length!==1))
          failures.push('Missing live branch comparison in '+log.mode)
        if(mismatch.length)failures.push('Different branch records or corners at '+log.mode+' '+mismatch.map(r=>r.index))
        results[kind].referenceIndices=Math.round(sum(r=>(r.reference?.copies||0)*r.quads)*6/(steps/sample))
      }
      if(v.limbs&&kind==='Woods'){
        if(selected.some(r=>!r.limbs)){failures.push('Missing limb comparison');continue}
        const unsafe=sum(r=>r.limbs.mixed+r.limbs.unsafe+r.limbs.changed)
        Object.assign(results[kind],{handoff:fraction(r=>r.limbs.handoff),piece:fraction(r=>r.limbs.piece),unsafe})
        if(unsafe)failures.push('Different limb corners in '+log.mode)
      }
    }
    for(let i=sample;i<=steps;i+=sample){
      const woods=log.frames[i]?.woods
      const picks=rows.filter(r=>r.index===i&&r.kind==='Canopy')
      if(picks.length!==1||picks[0].copies!==woods?.drawn)failures.push('Unmatched canopy at '+log.mode+' '+i)
      const rings=rows.filter(r=>r.index===i&&r.kind==='Woods')
      if(rings.length!==woods?.branchDraws||rings.reduce((s,r)=>s+r.copies*r.quads*2,0)!==woods?.triangles)
        failures.push('Unmatched limb rings at '+log.mode+' '+i)
    }
    console.log(log.mode,log.gpu)
    console.table(results)
  }
  save('summary',{approved:false,sample,summary,failures,limits:'Percent of submitted indices. Position replay only. Whole rejection by conservative XZ range or horizontal clip planes is scored on cards, not limb rings. Ignore timings on these blocked frames.'})
  if(failures.length){console.error(failures.slice(0,5));process.exitCode=1}
}finally{await browser?.close();await server.close()}
