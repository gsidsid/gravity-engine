// node scripts/flight-study/canopy-study.mjs BUILD NEW_DIR --software --treatment clip
// Omit --software on hardware. Use --time only in separate runs with no readbacks.
// --treatment pack       Compare real canopy positions and varyings.
// --treatment toggle --time --gpu --paired   Interleave layouts and repeat with reversed assignments.
// --treatment single|pack --time    Warm control or trial in isolation.
// --treatment stock --time --gpu    Time original shader on original VAO.
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {runRoutes,matchRoutes} from './route.mjs'
import {canopyScript} from './canopy-page.mjs'
import {panelPairs} from './canopy-pack.mjs'

const string={type:'string'},flag={type:'boolean'}
const {values:v,positionals:[build,dir]}=parseArgs({allowPositionals:true,options:{
  treatment:string,steps:string,width:string,sample:string,modes:string,warm:string,rate:string,
  timeout:string,channel:string,time:flag,software:flag,gpu:flag,paired:flag,
}})
const treatment=v.treatment??'clip',steps=Number(v.steps??(v.time?120:16))
const sample=v.time?0:Number(v.sample??4),width=Number(v.width??320)
const modes=(v.modes??'timed,zoom').split(',')
if(!dir||new Set(modes).size!==modes.length||!modes.every(m=>['timed','zoom'].includes(m))||
   (v.time?v.sample!=null:!(Number.isInteger(sample)&&sample>0&&steps%sample===0)))
  throw Error('Expected BUILD NEW_DIR with --time or an interval dividing the course')
const raw=treatment==='stock'
const hot=v.time&&(['single','pack','toggle'].includes(treatment)||raw&&v.gpu)
if(v.gpu&&!hot)throw Error('Use --gpu with --time --treatment stock|single|pack|toggle')
if(v.paired&&(!hot||treatment!=='toggle'))throw Error('Use --paired with --time --treatment toggle')
const hook=canopyScript(treatment,sample,v.gpu,v.paired?modes.length:0)
function stats(values){
  if(!values.length)return null
  const sorted=values.slice().sort((a,b)=>a-b)
  return {n:sorted.length,mean:sorted.reduce((a,b)=>a+b,0)/sorted.length,
    median:sorted[Math.ceil(.5*sorted.length)-1],p95:sorted[Math.ceil(.95*sorted.length)-1]}
}
mkdirSync(dir)
const save=(name,value)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(value,null,2))
const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
const args=['--enable-gpu','--mute-audio']
if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
else if(process.platform==='darwin')args.push('--use-angle=metal')
let browser
try{
  browser=await chromium.launch({channel:v.channel??'chromium',args})
  const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
  await page.addInitScript(hook)
  const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,
    site:'forest',steps,modes:v.paired?[...modes,...modes]:modes,rate:Number(v.rate??steps/4),warm:Number(v.warm??(v.time?45:8)),
    timeout:Number(v.timeout??900)*1000})
  const trace=await page.evaluate(async()=>{
    const end=performance.now()+30000
    while(window.__canopyTreatment?.pending&&performance.now()<end){
      await new Promise(requestAnimationFrame)
      window.__panelPoll()
    }
    return window.__canopyTreatment??window.__forestReview?.()
  })
  if(trace)save('canopy',trace)
  const errors=trace?.errors?.slice()??[]
  const summary={treatment,sample,errors,browser:browser.version(),args,modes:{},
    limits:v.time?'Callback rate is per route. Submit includes stalls. Optional GPU queries bracket Canopy only. Interleaved layouts sample different poses.':
      'Blocked GPU position and output replay. No timing or image approval. Sample-centre bounds are counts only.'}
  if(v.time&&!trace?.recognized)errors.push('No shader interception')
  if(hot&&(!raw&&!trace?.layouts||trace?.pending))errors.push('Missing warm layout or unretired timer')
  for(const route of logs){
    const key=route.mode+(route.sequence>=modes.length?'-reverse':'')
    save(key,route)
    errors.push(...route.errors)
    const row=summary.modes[key]={gpu:route.gpu,issues:route.issues}
    if(hot){
      const frames=trace?.frames?.filter(r=>r.mode===route.mode&&r.sequence===route.sequence)??[]
      if(frames.length!==steps||frames.some((r,j)=>r.index!==j+1||
        r.raw!==raw||r.cards!==route.frames[j+1]?.woods?.drawn||!(r.cards>=16)||
        r.instances!==(r.packed?Math.floor(r.cards/16)+r.cards%16:r.cards)||
        r.calls!==(r.packed&&r.cards%16?2:1)||v.gpu&&!(r.gpu>=0)))
        errors.push('Unmatched timing sample in '+route.mode)
      for(const name of raw?['stock']:['single','pack']){
        const selected=frames.filter(r=>r.packed===(name==='pack'))
        if(!selected.length){
          if(treatment===name||treatment==='toggle')errors.push('Missing '+name+' lane')
          continue
        }
        row[name]={cards:stats(selected.map(r=>r.cards)),submit:stats(selected.map(r=>r.submit))}
        if(v.gpu){
          row[name].gpu=stats(selected.map(r=>r.gpu))
          row[name].gpuPer100kCards=stats(selected.map(r=>1e5*r.gpu/r.cards))
        }
      }
    }
    if(v.time){row.timing=route.timing;continue}
    const rows=trace?.rows?.filter(r=>r.mode===route.mode)??[]
    if(rows.length!==steps/sample)errors.push('Missing samples on '+route.mode)
    for(let i=sample;i<=steps;i+=sample){
      const a=rows.filter(r=>r.index===i)
      if(a.length!==1||a[0].copies!==route.frames[i]?.woods?.drawn||a[0].cards!==a[0].copies||
        !a[0].retained||String(a[0].viewport.slice(2))!==String(route.frames[i].render))
        errors.push('Unmatched canopy draw at '+route.mode+' '+i)
    }
    for(const key of ['cards','outside','collapsed','rejected','retained','projected','noCentres','thin','boxSamples'])
      row[key]=rows.reduce((n,r)=>n+r[key],0)
    if(treatment==='clip'?!row.rejected:row.rejected!==0)errors.push('Unexpected rejection total')
    if(treatment==='pack'){
      row.groups=rows.reduce((n,r)=>n+r.packedGroups,0)
      row.tail=rows.reduce((n,r)=>n+r.tail,0)
      if(!row.groups||row.groups*16+row.tail!==row.cards||rows.some(r=>r.tail!==r.cards%16))
        errors.push('Wrong packed cardinality')
    }
    row.percentRejected=100*row.rejected/row.cards
    row.percentAdditionalEmptyBounds=100*row.noCentres/row.cards
  }
  if(v.paired&&!errors.length){
    summary.paired={}
    for(const [i,mode] of modes.entries()){
      const a=logs[i],b=logs[modes.length+i]
      const mismatch=matchRoutes(a,b)
      if(mismatch.length){errors.push(...mismatch);continue}
      try{
        const pairs=panelPairs(a,b,trace.frames)
        save(mode+'-pairs',pairs)
        const paired=summary.paired[mode]={n:pairs.length,countMismatch:pairs.filter(p=>!p.sameCount).length,
          phaseMismatch:pairs.filter(p=>!p.samePhase).length,sizeMismatch:pairs.filter(p=>!p.sameSize).length}
        const aligned=pairs.filter(p=>p.sameSize)
        if(!aligned.length)errors.push('No matched render sizes in '+mode)
        paired.submitDeltaMs=stats(aligned.map(p=>p.pack.submit-p.single.submit))
        if(v.gpu){
          paired.gpuDeltaMs=stats(aligned.map(p=>p.pack.gpu-p.single.gpu))
          paired.equalCardCountDeltaMs=stats(aligned.filter(p=>p.sameCount).map(p=>p.pack.gpu-p.single.gpu))
        }
      }catch(e){errors.push(String(e))}
    }
  }
  save('summary',summary)
  console.log(JSON.stringify(summary))
  if(errors.length)process.exitCode=1
}finally{await browser?.close();await server.close()}
