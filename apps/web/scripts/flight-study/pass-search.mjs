// Run treatments in the same already launched game. renderer-fixture
// --intervene is a separate build. No draw omission, forced streaming,
// GL synchronization, timer query or screenshot on this clock.
// node scripts/flight-study/pass-search.mjs BUILD forest OUT --arms direct,noContact,early --channel chrome
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {cpus,platform,totalmem} from 'node:os'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {runRoutes,matchRoutes} from './route.mjs'

const interventions={
  // Negative tests switch off a production change. A positive difference
  // for these arms means the production feature costs time.
  stock:{},sham:{},direct:{direct:true},fifo:{fifo:true},noContact:{noContact:true},
  noWalls:{noWalls:true},early:{direct:true,fifo:true,noContact:true,noWalls:true},
  neither:{noWalls:true,noContact:true},
  buffers:{buffers:true},images:{images:true},storage:{buffers:true,images:true},split:{split:true},
  flatEarth:{flat:'earth'},flatWalls:{flat:'walls'},flatOther:{flat:'other'},flatAll:{flat:'all'},
}
const classes=['earth','walls','other']
const flatCounts=['newLinks',...classes.flatMap(k=>[k+'Draws',k+'Flat'])]
const fresh=()=>({writes:0,transfers:0,rectangles:0,promotions:0,
  eligibleBuffers:0,eligibleImages:0,bufferBytes:0,imageBytes:0,bufferSwaps:0,imageSwaps:0,splits:0})
const counters=[...Object.keys(fresh()),'walls','contact']
const hooks={direct:'transfers',fifo:'promotions',noContact:'contact',noWalls:'walls'}
export function design(arms,modes,flip=false){
  if(!arms.length||!modes.length||arms.some(a=>!Object.hasOwn(interventions,a)||['stock','sham'].includes(a))||
     modes.some(m=>!['timed','zoom'].includes(m))||new Set(arms).size!==arms.length||new Set(modes).size!==modes.length)
    throw Error('Choose different supported treatments and routes')
  // A genuine no-op, measured in the same positions and runs. With n
  // active arms, n+2 controls keep every single-arm interval bracketed.
  const seq=['stock',...['sham',...arms].flatMap(key=>[key,'stock'])]
  if(flip)seq.reverse()
  const extra=arms.some(k=>interventions[k].flat)?Object.fromEntries(flatCounts.map(k=>[k,0])):{}
  return modes.flatMap(mode=>seq.map(name=>({mode,name,stats:{...fresh(),...extra},...interventions[name]})))
}

export function work(rows){
  const keys=rows[0]?.intervention?.newLinks!==undefined?[...counters,...flatCounts]:counters
  const diff=Object.fromEntries(keys.map(k=>[k,0]))
  for(let i=0;i<rows.length;i++){
    const f=rows[i].intervention
    if(!f)throw Error('No activation proof')
    for(const k of keys){
      const v=f[k],prev=rows[i-1]?.intervention[k]
      if(!Number.isSafeInteger(v)||v<0||i&&v<prev)throw Error('Broken work counter '+k+' at '+i)
      if(i)diff[k]+=v-prev
    }
  }
  return diff
}
function check(a,d){
  if(a.stats.newLinks!==undefined||d.newLinks!==undefined){
    if(a.stats.newLinks!==0||d.newLinks!==0)throw Error('New material program queried during timing')
    for(const k of classes)if(d[k+'Flat']!==((a.flat===k||a.flat==='all')?d[k+'Draws']:0))
      throw Error('Unverified material switch for '+k)
  }
  if(d.rectangles<d.transfers||d.rectangles>d.writes||
     a.direct&&d.transfers||a.fifo&&d.promotions||a.noContact&&d.contact||a.noWalls&&d.walls||
     d.bufferSwaps!==(a.buffers?d.eligibleBuffers:0)||d.imageSwaps!==(a.images?d.eligibleImages:0)||
     (!!d.bufferBytes!==!!d.bufferSwaps)|| (!!d.imageBytes!==!!d.imageSwaps)||!a.split&&d.splits)
    throw Error('Treatment inconsistent with recorded work')
}
export function analyzeBracket(l,r,h){
  if(!l||!h||l.arm!=='stock'||h.arm!=='stock'||l.mode!==r.mode||r.mode!==h.mode||
     l.i+1!==r.i||r.i+1!==h.i)throw Error('Unmatched bracket')
  const missing=[]
  // A feature is active only when proven by the reported production
  // work. A forest with no walls is not a test of a wall change.
  const settings=interventions[r.arm]
  const exposure=[]
  if(settings.flat)for(const k of classes)if(settings.flat===k||settings.flat==='all'){
    const key=k+'Draws'
    if(l.work[key]&&r.work[k+'Flat']&&h.work[key])exposure.push(k)
    else if(l.work[key]||r.work[key]||h.work[key]||settings.flat===k)missing.push(k)
  }
  for(const [key,k] of Object.entries(hooks))if(settings[key]&&l.work[k]&&h.work[k])exposure.push(key)
  for(const [key,k] of Object.entries({buffers:'bufferSwaps',images:'imageSwaps',split:'splits'}))
    if(settings[key]){
      if(r.work[k])exposure.push(key)
      else missing.push(key)
    }
  if(!exposure.length&&r.arm!=='sham')missing.push('no activation')
  const delta={}
  for(const key of ['ms','p95','p99','cpu','outside']){
    const x=l[key],y=r[key],z=h[key]
    if(![x,y,z].every(Number.isFinite))throw Error('Unknown interval')
    delta[key]={before:x-y,after:z-y,mean:(x+z)/2-y,drift:Math.abs(x-z)}
  }
  return {missing,exposure,delta}
}

export function analyze(logs,plan,options){
  const rows=[],errors=[],anchor={}
  const fail=s=>{if(errors.length<30)errors.push(String(s).slice(0,210))}
  if(logs.length!==plan.length)fail('Missing production pass')
  for(const [i,l] of logs.entries()){
    const a=plan[i],t=l.timing
    try{
      if(!a||!l.done||l.errors.length||l.sequence!==i||l.intervention!==a.name||l.mode!==a.mode||!l.settle||
          t?.n!==options.steps||l.frames.length!==options.steps+1||!(t.elapsed>0)||
          !l.gpu||l.gpu!==logs[0].gpu||l.ready!==logs[0].ready||!options.software&&/llvmpipe|software|SwiftShader/i.test(l.gpu))
        throw Error(l.errors[0]||'Incomplete or wrong treatment')
      if(l.frames.some(f=>[f.output,f.render].some(x=>x.join()!==options.size.join())))throw Error('Size changed')
      const ref=anchor[l.mode]??=l
      const mismatch=matchRoutes(ref,l)
      if(mismatch.length)throw Error(mismatch[0])
      if(l.frames.some((f,j)=>[0,5,10,11,14,15].some(k=>Math.abs(f.projection[k]-ref.frames[j].projection[k])>1e-5)))
        throw Error('Unmatched projection')
      const diffs=work(l.frames)
      check(a,diffs)
      const turns=l.frames.slice(1),avg=f=>turns.reduce((s,g)=>s+f(g),0)/turns.length
      rows.push({i,arm:a.name,mode:l.mode,ms:t.elapsed/t.n,p95:t.p95,p99:t.p99,fps:t.fps,
        within30:turns.filter(f=>f.dt<=1000/30).length,within60:turns.filter(f=>f.dt<=1000/60).length,
        cpu:avg(f=>f.cpu),outside:avg(f=>f.dt-f.cpu),calls:avg(f=>f.calls),
        branches:avg(f=>f.woods?.branches??0),trees:avg(f=>f.woods?.drawn??0),city:avg(f=>f.cityInstances??0),
        issueFrames:l.frames.filter(f=>f.issues?.length).length,issues:l.issues,work:diffs})
    }catch(e){fail(i+' '+a?.name+' '+e.message)}
  }
  if(!errors.length){
    for(const r of rows)if(r.arm!=='stock'){
      try{Object.assign(r,analyzeBracket(rows[r.i-1],r,rows[r.i+1]))}
      catch(e){fail(e.message)}
    }
    for(const r of rows)if(r.delta){
      const sham=rows.find(x=>x.mode===r.mode&&x.arm==='sham')
      if(!sham?.delta){fail('Missing placebo');continue}
      r.warning=rows.slice(r.i-1,r.i+2).some(q=>q.issueFrames)
      r.noise=Math.max(r.delta.ms.drift,...['before','after'].map(k=>Math.abs(sham.delta.ms[k])))
      const direction=['before','after'].map(k=>r.delta.ms[k])
      r.result=options.software?'smoke':r.arm==='sham'?'control':r.missing.length?'inactive':r.warning?'quality warning':
        Math.min(...direction)>r.noise?r.delta.p95.before>=0&&r.delta.p95.after>=0?'faster':'slower tail':
        Math.max(...direction)<-r.noise?'slower':'indeterminate'
    }
  }
  return {errors,rows,method:'One launch. Each 640 m pass includes all worker activity, materials and post effects. Positive differences mean faster than the bracketing untreated controls. Reversing a production optimization tests its cost. Guards check drift, a no-op pass and slower tails. Never interpret a single pass as a release gain or proof of identical pictures.'}
}

async function main(){
  const flag={type:'boolean'},arg={type:'string'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    software:flag,channel:arg,steps:arg,width:arg,warm:arg,modes:arg,timeout:arg,flip:flag,arms:arg,lowStreet:flag,
  }})
  if(!out||!['forest','dune','city'].includes(site)||v.lowStreet&&site!=='city')throw Error('Use BUILD forest|city|dune NEW_DIR')
  const width=Number(v.width??1280),steps=Number(v.steps??120),warm=Number(v.warm??45)
  if(!v.software&&(width!==1280||steps!==120||warm!==45))throw Error('Unexpected hardware protocol')
  const plan=design((v.arms||'buffers,images,storage').split(','),(v.modes||'timed,zoom').split(','),v.flip)
  const options={size:[width,Math.round(width*9/16)],steps,warm,software:!!v.software}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(platform()==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const page=await browser.newPage({viewport:{width,height:options.size[1]},deviceScaleFactor:1})
    save('host',{cpu:cpus()[0].model,cores:cpus().length,ram:totalmem(),platform:platform(),version:browser.version(),
      args,build,site,v,plan,options})
    if(plan.some(a=>a.images||a.buffers))await page.addInitScript((await import('./buffer-probe.mjs')).installBufferProbe)
    if(plan.some(a=>a.split))await page.addInitScript((await import('./city-split.mjs')).installCitySplit)
    const flat=plan.some(a=>a.flat)
    if(flat)await page.addInitScript((await import('./surface-floor.mjs')).installSurfaceFloor)
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site,
      interventions:plan,modes:plan.map(a=>a.mode),steps,rate:steps/4,warm,lowStreet:v.lowStreet,
      timeout:Number(v.timeout??420)*1000,settle:true,onLog(log){
        save('pass-'+log.sequence,log)
        console.log(log.sequence,log.mode,log.intervention,log.timing?.fps,log.errors.slice(0,1))
      }})
    const report=analyze(logs,plan,options)
    if(flat){
      report.probe=await page.evaluate(()=>window.__surfaceFloor)
      if(!report.probe?.programs.length||report.probe.errors.length)report.errors.push('Unverified surface probe')
      report.method='Deliberately broken images. Eligible surfaces return a constant response. Later lighting and reflection results may also change. The same branch is installed on controls. Use only as a screening experiment. '+report.method
    }
    save('search',report)
    if(report.errors.length){console.log(report.errors.slice(0,8));process.exitCode=1}
    else for(const r of report.rows)if(r.delta)console.log(JSON.stringify(r))
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
