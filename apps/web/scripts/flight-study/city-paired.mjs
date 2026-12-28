// node scripts/flight-study/city-paired.mjs BUILD dustport NEW_DIR --headed
// The build must include the streetFrustum candidate and the Vista hooks.
// Missing, atlas, profile and far exclusions are deliberately INVALID pictures.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {cpus,totalmem} from 'node:os'
import {vistaPlan,evaluate} from './vista.mjs'
import {observeVista} from './vista-page.mjs'

export function cityPlan({walk='returns',pace=10,keys=[0,1,3],settle=64,arms=['cut','missing'],size=32}={}) {
  const path=vistaPlan({walk,pace,hold:1})
  if(!Number.isInteger(settle)||settle<8||![32,64,96,128].includes(size)||
     !arms.length||arms.some(x=>!['cut','lite','profiles','missing','atlas','profile','far'].includes(x))||
     !keys.length||keys.some(k=>!path.some(s=>s.key===k)))throw Error('Invalid city plan')
  const plan=[]
  for(const step of path) {
    if(step.key>Math.max(...keys))break
    if(step.moving||!keys.includes(step.key)){plan.push({...step,shot:false});continue}
    for(let i=0;i<settle;i++)plan.push({...step,shot:false})
    const list=['stock',...arms.flatMap(a=>[a,a,'stock'])]
    for(const [block,arm] of list.entries())for(let tick=0;tick<size;tick++)
      plan.push({...step,block,arm,tick,shot:tick===size-1})
  }
  return plan
}

// Serialize after observeVista(). Do not add instrumentation to WebGL or to
// the measured draw loop. Change the main frustum switch on block entry only.
export function pairedPage(plan) {
  const before=window.__beforeFlightFrame,after=window.__afterFlightFrame,log=window.__vista
  const methods=new Map(), placed=new Map()
  const rig=m=>m.metadata?.streetInstances && m.metadata.city
  const list=scene=>scene.meshes.filter(m=>rig(m)&&m.isVisible&&m.isEnabled()&&m.thinInstanceCount>0)
  function family(m) {
    if(m.metadata.cityShapes)return 'atlas'
    if(m.name.startsWith('Urban • profile '))return 'profile'
    if(m.name.startsWith('Urban • distant '))return 'distant'
    return 'street'
  }
  function switchArm(scene,arm) {
    for(const m of scene.meshes) {
      if(!rig(m))continue
      let stock=methods.get(m)
      if(!stock){
        const cut=!m.alwaysSelectAsActiveMesh&&Object.hasOwn(m,'isInFrustum')
        if(!cut&&!m.alwaysSelectAsActiveMesh)throw Error('Unknown original frustum '+m.name)
        const original=m.isInFrustum
        stock={cut,original,hidden(planes){
          if(planes===scene.frustumPlanes&&!scene._isInIntermediateRendering()&&!scene.metadata?.portCapture&&
             scene.activeCamera?.renderPassId===scene.getEngine().currentRenderPassId)return false
          return cut||original.call(this,planes)
        }}
        methods.set(m,stock)
      }
      const group=family(m), hidden=arm==='missing'||group===arm||arm==='far'&&group!=='street'
      // Count a small number of dense addresses first. The atlas may have
      // 98k placements but a single address costs only 6–18 triangles.
      const examine=arm==='cut'||arm==='lite'&&m.getTotalIndices()>=300||arm==='profiles'&&group==='profile'
      m.alwaysSelectAsActiveMesh=!hidden&&!(examine&&stock.cut)
      m.isInFrustum=hidden?stock.hidden:stock.original
    }
  }
  // Compare raw active prefixes including atlas selection. Unused slots may
  // legitimately change during a turn. Measure after the last submission
  // timestamp, outside timing, then leave a gap before the next timed frame.
  function snapshot(scene,first) {
    const active=scene.getActiveMeshes(), seen=new Set(active.data.slice(0,active.length))
    const view=list(scene), mismatch=[], groups={}
    if(first)placed.clear()
    function words(a,n) {
      if(!a||a.length<n||a.BYTES_PER_ELEMENT!==4)throw Error('Missing live placement buffer')
      return new Uint32Array(a.buffer,a.byteOffset,n)
    }
    function equal(a,b) {
      if(a.length!==b.length)return false
      for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
      return true
    }
    for(const m of view){
      const n=m.thinInstanceCount, g=groups[family(m)]??={meshes:0,candidates:0,active:0,copies:0,indices:0,activeIndices:0}
      const a=words(m._thinInstanceDataStorage.matrixData,n*16)
      const b=m.metadata.cityShapes?words(m._userThinInstanceBuffersStorage.data.cityDrawing,n):[]
      const w=m.worldMatrixFromCache.m, indices=m.getTotalIndices()*n
      if(first)placed.set(m,{a:a.slice(),b:b.slice(),w:w.slice(),indices,material:m.material,geometry:m.geometry})
      const p=placed.get(m)
      if(!methods.has(m)||!p||!equal(p.a,a)||!equal(p.b,b)||!equal(p.w,w)||
         p.indices!==indices||p.material!==m.material||p.geometry!==m.geometry)mismatch.push(m.name)
      g.meshes++
      g.candidates+=+!!methods.get(m)?.cut
      g.copies+=n
      g.indices+=indices
      if(seen.has(m)){g.active++;g.activeIndices+=indices}
    }
    return {groups,missing:placed.size-view.length,changed:mismatch.length,names:mismatch.slice(0,5)}
  }
  window.__beforeFlightFrame=(sample,ctx)=>{
    const step=plan[log.frames.length]
    if(log.launch&&step?.tick===0)switchArm(ctx.camera.getScene(),step.arm)
    return before(sample,ctx)
  }
  window.__afterFlightFrame=f=>{
    const i=log.frames.length
    after(f)
    const step=plan[i],frame=log.frames[i]
    if(!frame||!step.shot)return
    try{frame.resident=snapshot(f.scene,step.block===0)}
    catch(e){log.errors.push(String(e?.stack??e));log.done=true;window.__holdFlight=true}
  }
}

function stats(values) {
  const v=values.slice().sort((a,b)=>a-b)
  return {n:v.length,ms:v.reduce((s,n)=>s+n,0)/v.length,p50:v[Math.ceil(v.length/2)-1],
    p95:v[Math.ceil(v.length*.95)-1],max:v.at(-1),over33:v.filter(x=>x>1000/30).length}
}

export function pairedSummary(log,o) {
  const errors=log.errors, groups=[],pairs=[]
  const same=(a,b,t=0)=>a?.length===b?.length&&a?.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<=t)
  const frames=log.frames
  let controls=0, interventions=0
  for(const last of frames.filter(r=>r.requested.shot)){
    const {arm,block,key}=last.requested, s=last.resident
    const row=frames.slice(last.index-o.size+1,last.index+1)
    const ref=frames[last.index-(block+1)*o.size+1]
    const fail=why=>errors.push(key+'/'+block+' '+why)
    if(!s||!ref){fail('Missing residency');continue}
    if(s.missing||s.changed)fail('Resident content changed '+s.names.join(','))
    if(row.some((r,i)=>!(r.dt>0&&r.cpu>=0)||r.requested.tick!==i||r.requested.arm!==arm||
        r.requested.key!==key||!same(r.render,ref.render)||!same(r.eye,ref.eye,1e-5)||
        !same(r.view,ref.view,1e-5)||!same(r.projection,ref.projection,1e-6)||
        !same(r.target?.observer,ref.target?.observer,1e-5)||r.fov!==ref.fov||r.portShare!==ref.portShare||
        r.phase!==frames[ref.index+i]?.phase||!same(r.jitter,frames[ref.index+i]?.jitter)))fail('Lens, phase, scale or camera drift')
    let candidates=0,meshes=0,active=0,indices=0,activeIndices=0
    for(const [name,g] of Object.entries(s.groups)){
      const hidden=arm==='missing'||name===arm||arm==='far'&&name!=='street'
      const cut=arm==='cut'||arm==='lite'||arm==='profiles'&&name==='profile'
      if(hidden?g.active:!cut&&g.active!==g.meshes)fail('Unexpected active meshes '+name)
      candidates+=g.candidates;meshes+=g.meshes;active+=g.active;indices+=g.indices;activeIndices+=g.activeIndices
    }
    if(!candidates||!meshes)fail('No eligible streets')
    if(arm==='stock')controls++
    else if(active<meshes)interventions++
    // Include all host stalls. The first four frames deliberately drain any
    // rendering and snapshot work left by the previous block, symmetrically.
    const sample=row.slice(4)
    const result={key,block,arm,range:last.range,meshes,active,indices,activeIndices,candidates,
      submission:stats(sample.map(r=>r.dt)),page:stats(sample.map(r=>r.cpu)),calls:stats(sample.map(r=>r.calls))}
    groups.push(result)
    if(block&&arm==='stock'){
      const abba=groups.slice(-4)
      if(abba.length!==4||abba.some(r=>r.key!==key)||abba[0].arm!=='stock'||abba[1].arm!==abba[2].arm){
        fail('Missing bracket');continue
      }
      function delta(field,metric) {
        const [a,b,c,d]=abba.map(r=>r[field][metric])
        return {stock:(a+d)/2,trial:(b+c)/2,saved:(a+d-b-c)/2,controls:[a,d],trials:[b,c]}
      }
      pairs.push({key,arm:abba[1].arm,range:Math.round(last.range),mean:delta('submission','ms'),
        median:delta('submission','p50'),page:delta('page','ms'),calls:delta('calls','ms')})
    }
  }
  if(!controls||!interventions||!pairs.length)errors.push('Missing paired intervention')
  for(const arm of ['cut','lite','profiles'])if(pairs.some(p=>p.arm===arm)&&!groups.some(g=>g.arm===arm&&g.active<g.meshes))
    errors.push('No '+arm+' rejection exercised')
  return {groups,pairs,errors}
}

async function run() {
  const str={type:'string'},flag={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    width:str,keys:str,pace:str,walk:str,settle:str,size:str,arms:str,query:str,timeout:str,
    headed:flag,channel:str,clear:flag,software:flag}})
  if(!out||!['dustport','spaceport','snowport'].includes(site))throw Error('Expected BUILD PORT_SITE NEW_DIR')
  const width=+(v.width??1280),height=Math.round(width*9/16),timeout=+(v.timeout??480)*1000
  const o={site,clear:!!v.clear,city:true,query:v.query??site,software:!!v.software,width,height,
    walk:v.walk??'returns',pace:+(v.pace??10),keys:(v.keys??'0,1,3').split(',').map(Number),
    arms:(v.arms??'cut,missing').split(','),settle:+(v.settle??64),size:+(v.size??32),hold:0}
  if(o.query.split('&')[0]!==site||!Number.isInteger(width)||width<320||width>3072)throw Error('Invalid scene')
  o.plan=cityPlan(o)
  mkdirSync(out)
  const save=(name,data)=>writeFileSync(join(out,name+'.json'),JSON.stringify(data))
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const args=['--enable-gpu','--mute-audio']
  if(v.software)args.push('--enable-unsafe-swiftshader')
  else if(process.platform==='darwin')args.push('--use-angle=metal')
  const issues=[],fail=e=>{if(issues.length<12)issues.push(String(e?.stack??e).slice(0,680))}
  let browser,page,log
  try {
    browser=await chromium.launch({args,channel:v.channel??'chromium',headless:!v.headed})
    save('host',{build,args,opts:o,cpus:cpus().length,cpu:cpus()[0]?.model,ram:totalmem(),browser:browser.version()})
    page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
    page.on('pageerror',fail)
    page.on('console',m=>{if(m.type()==='error'||/CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))fail(m.text())})
    await page.addInitScript({content:'(o=>{('+observeVista+')(o);('+pairedPage+')(o.plan)})('+JSON.stringify(o)+')'})
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/sandbox.html?flight='+o.query,{waitUntil:'domcontentloaded',timeout})
    await page.bringToFront()
    await page.waitForFunction(()=>window.__vista?.done,null,{timeout,polling:250})
  }catch(e){fail(e)}finally{
    if(page&&!page.isClosed())log=await page.evaluate(()=>window.__vista).catch(fail)
    await browser?.close();await server.close()
  }
  log??={errors:['No view'],frames:[]}
  log.errors.push(...issues)
  evaluate(log,o,new Map())
  const summary=pairedSummary(log,o)
  save('paired',log);save('summary',summary)
  console.log(JSON.stringify({pairs:summary.pairs,errors:summary.errors}))
  if(log.errors.length)process.exitCode=1
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
