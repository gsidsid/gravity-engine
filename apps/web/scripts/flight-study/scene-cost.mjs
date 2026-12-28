// node scripts/flight-study/scene-cost.mjs BUILD forest NEW_DIR --channel chrome
// node scripts/flight-study/scene-cost.mjs BUILD city NEW_DIR --lowStreet --channel chrome
// With the scene-cost-build preload applied, add --surface for the phase study.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {cpus,totalmem} from 'node:os'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {arm,check,fixture} from './matrix.mjs'
import {installMatrix} from './matrix-page.mjs'
import {installSceneCost} from './scene-cost-page.mjs'
import {runRoutes} from './route.mjs'
import {taskTrace} from './spawn-cpu.mjs'
import {pressureSummary} from './pressure.mjs'
import {chartCoverage,chartContrasts,chartOrder} from './scene-cost-chart.mjs'

const stack=['pcw','blank','parts','queue','world','empty','chart']
// Keep every observer and counter fixed. The first 2 frames of every
// measured interval straddling a driver queue are kept. A fixed moving
// trajectory, long warmup and surrounding controls expose carryover.
export function residualPlan(mode,reverse=false) {
  const controls=['small','resident','paused','pixel','hollow','dispatch','select','rebase']
  if(reverse)controls.reverse()
  return ['full','small',...controls.slice(0,4),'small',...controls.slice(4),'small','full'].map(key=>{
    const level=['small','resident','paused','pixel','hollow','dispatch','select','rebase'].indexOf(key)
    return {...arm('full'),key,mode,scale:key==='full'?1:.4,cube:level>=1,supply:level>=2,
      pixel:key==='pixel',blank:level>=4,parts:key==='dispatch',queue:level>=6,empty:level>=6,world:false,
      lock:key==='rebase'}
  })
}
export function design(mode='timed',keys){
  const order=keys??['full','pcw',...stack,...stack.slice().reverse(),'pcw']
  if(order[0]!=='full'||order.at(-1)!=='pcw')throw Error('Bracket diagnostic cuts with full and pcw')
  return order.map(key=>{
    if(key!=='full'&&!stack.includes(key))throw Error('Unknown cut '+key)
    return {...arm(key==='full'?'full':key==='chart'?'pcwl':'pcw'),mode,key,
      blank:stack.indexOf(key)>0,parts:key==='parts',queue:stack.indexOf(key)>=3,
      world:key==='world',empty:key==='empty'||key==='chart'}
  })
}

// Each pass has its own trace. Charge only CPU proven inside both marks.
// Keep uncertainty from tasks spanning the two boundaries and missing tdur.
export function clocks(events,sequence,n,elapsed){
  const keys=['start','stop'].map(k=>'flight-matrix-'+k+'-'+sequence)
  const data=events.map(e=>!keys.includes(e.name)?e:
    {...e,name:e.name===keys[0]?'flight-cpu-start':'flight-cpu-stop'})
  const start=events.find(e=>e.name===keys[0])?.ts
  const duration=(events.find(e=>e.name===keys[1])?.ts-start)/1000
  if(!(duration>0)||Math.abs(duration-elapsed)>8)throw Error('Mismatched trace duration')
  const q=pressureSummary(data,start,duration),main=q.tasks.find(t=>t.main)
  const upper=filter=>q.tasks.reduce((v,t)=>v+(filter(t)?t.cpu+t.uncertain:0),0)/n
  const driver=q.tasks.filter(t=>t.thread==='CrGpuMain').reduce((v,t)=>v+t.cpu,0)
  return {main:[q.mainMs/n,upper(t=>t.main)],page:[q.pageMs/n,upper(t=>t.page)],
    mainActive:q.mainActiveMs/n,mainNoCpu:main.noCpu,driver:driver/n}
}

export function summarize(log,cut,control,events){
  const frames=log.frames.slice(1),n=log.steps
  const elapsed=frames.at(-1)?.ms-log.frames[0]?.ms
  const p95=frames.map(f=>f.dt).sort((a,b)=>a-b)[Math.ceil(.95*n)-1]
  // A deliberate empty evaluation must fail the normal imagery gates.
  // Never change the raw replay or substitute fake draws. Keep the exact
  // failures, then validate the remaining motion and timing independently.
  const expected=[]
  if(cut.empty&&frames.length===n&&frames.every(f=>f.activeMeshes===0)){
    expected.push('Empty scene or missing camera draws at 1')
    if(log.lowStreet)expected.push('Missing street meshes at '+n/4)
  }
  const errors=log.errors.filter(e=>!expected.includes(e))
  if(expected.some(e=>!log.errors.includes(e)))errors.push('Missing invalid-image control')
  const r=check({...log,errors,timing:log.timing??{elapsed,p95}},cut,control)
  r.routeFailures=log.errors
  if(!(elapsed>0&&p95>0&&n===frames.length)||!log.done)r.misses.push('Incomplete clock')
  if(log.frames[0]?.sceneCost)r.misses.push('Cut on first frame')
  const totals={}
  for(const f of frames){
    const v=f.sceneCost
    if(!v||v.phases!==1||v.managers!==1||v.evaluations!==1||
       v.bypassed!==+cut.queue||v.emptied!==+cut.empty||!(v.draws>0)||
       (v.restricted??0)!==(cut.pixel?v.draws:0)||v.suppressed!==(cut.blank?v.draws:0)||v.omitted!==(cut.parts?v.submeshes:0)||
       (cut.queue?v.submeshes!==0:v.submeshes<=0)||
       (cut.queue?v.managerDraws!==0:!cut.parts&&!(v.managerDraws>0))||
       (cut.world?!(v.reused>0&&v.reused<=v.world):v.reused!==0)||
       (cut.empty?f.activeMeshes!==0:!(f.activeMeshes>0))){
      r.misses.push('Unverified phase coverage at '+f.index)
      break
    }
    for(const [k,x] of Object.entries(v))totals[k]=(totals[k]??0)+x/n
  }
  r.coverage=totals
  if(cut.surface)chartCoverage(r,frames,cut)
  if(events)try{r.cpu=clocks(events,log.sequence,n,elapsed)}catch(e){r.misses.push(String(e))}
  return r
}

export function differences(rows){
  const out=[]
  function compare(left,right){
    if(left.key==='full'||left.misses.length||right.misses.length)return
    const [a,b]=stack.indexOf(left.key)>stack.indexOf(right.key)?[right,left]:[left,right]
    const delta=k=>a.cpu&&b.cpu?[a.cpu[k][0]-b.cpu[k][1],a.cpu[k][1]-b.cpu[k][0]]:null
    out.push({passes:[a.sequence,b.sequence],from:a.key,to:b.key,main:delta('main'),page:delta('page'),
      callback:a.callback-b.callback,scene:a.render-b.render,land:a.land-b.land,wall:a.ms-b.ms})
  }
  for(let i=1;i<rows.length;i++){
    compare(rows[i-1],rows[i])
    // Also isolate the entire manager and candidate evaluation. In
    // particular, world is an independent stale-bounds intervention.
    if(i>=2&&['blank,parts,queue','queue,parts,blank','queue,world,empty','empty,world,queue']
      .includes(rows.slice(i-2,i+1).map(r=>r.key).join(',')))compare(rows[i-2],rows[i])
  }
  return out
}

async function main(){
  const s={type:'string'},b={type:'boolean'}
  const {values:v,positionals:[build,site,out]}=parseArgs({allowPositionals:true,options:{
    width:s,steps:s,warm:s,timeout:s,mode:s,rate:s,channel:s,arms:s,software:b,lowStreet:b,surface:b,clock:b,'no-clock':b,residual:b,reverse:b}})
  const width=+(v.width??1280),steps=+(v.steps??60),warm=+(v.warm??24),mode=v.mode??'timed'
  const timeout=1000*+(v.timeout??450),rate=+(v.rate??30),clock=!v['no-clock']
  if(!out||!['forest','city','dune'].includes(site)||!['timed','zoom'].includes(mode)||
      !Number.isInteger(width)||width<320||width>4096)throw Error('Expected BUILD forest|city|dune NEW_DIR')
  const keys=v.arms?.split(',')
  if(v.residual&&(keys||v.surface||width!==1280)||v.reverse&&!v.residual)throw Error('Use --residual [--reverse] without arm overrides')
  const plan=v.residual?residualPlan(mode,!!v.reverse):v.surface?chartOrder(site,mode,keys,design):design(mode,keys),render=fixture(build)
  const viewport={width,height:Math.round(width*9/16)}
  const {preview}=await import('vite'),{chromium}=await import('playwright')
  mkdirSync(out)
  const save=(name,value)=>writeFileSync(join(out,name+'.json'),JSON.stringify(value))
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  const url='http://127.0.0.1:'+server.httpServer.address().port
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel||'chromium',args})
    const host={build,site,viewport,steps,rate,warm,clock,plan,options:v,args,cpu:cpus()[0]?.model,
      cores:cpus().length,ram:totalmem(),version:browser.version()}
    save('host',host)
    const page=await browser.newPage({viewport,deviceScaleFactor:1})
    await page.route('**/assets/'+render.file,r=>r.fulfill({contentType:'text/javascript',body:render.body}))
    const init=[installMatrix,installSceneCost].map(fn=>'('+fn+')('+JSON.stringify(plan)+')').join(';')
    await page.addInitScript({content:init})
    const rows=[]
    let control,finish=clock&&await taskTrace(browser,true)
    await runRoutes({page,url,site,warm,steps,rate,timeout,settle:true,lowStreet:!!v.lowStreet,
      modes:plan.map(c=>c.mode),onLog:async log=>{
        const i=log.sequence
        save('pass-'+i,log)
        let events,error
        if(finish)try{events=await finish()}catch(e){error=String(e)}
        const r=summarize(log,plan[i],control,events)
        control??=log
        if(error)r.misses.push(error)
        if(!v.software&&(!log.gpu||/SwiftShader|llvmpipe|software/i.test(log.gpu)))r.misses.push('Unexpected renderer')
        rows.push(r)
        save('row-'+i,r)
        console.log('scene-cost',JSON.stringify(r))
        if(clock&&i+1<plan.length)finish=await taskTrace(browser,true)
      }})
    const deltas=v.surface?chartContrasts(rows):differences(rows)
    save('scene-cost',{host,rows,deltas,
      surface:v.surface?'Each phase is withheld from the empty-candidate workload. Times in phases are inclusive wall samples per frame. Population wraps begin through end, including populate and publish. Systems groups stream, streetLights and traffic. Outskirts groups transit, flights, districts and streetscape. Terrain is ground.follow, land is ground.update. Compare against both surrounding empty controls. Never add nested differences.':undefined,
      scope:'Fixed camera replay with paused simulation. All exclusions break images. CPU intervals bound task-edge uncertainty only. Repetition drift, observer effects, asynchronous traffic and deferred work can dominate these differences. No FPS claims.',
      cuts:v.residual?{full:'1280 x 720 with counters',small:'512 x 288 internal, full display',
        resident:'small with probe held',paused:'resident with new scenery requests queued',
        pixel:'paused with a one-pixel scissor in the main phase, including clears',
        hollow:'paused without sending main GL draws',dispatch:'hollow without main submesh calls',
        select:'hollow without main manager and candidates',rebase:'select without chart changes'}:
        {full:'Full route with counting hooks',pcw:'Quarter pixels, resident probe, scenery requests queued',
        blank:'pcw with GL draws suppressed during the main draw phase',
        parts:'blank without main SubMesh.render calls, retaining sort and group observers',
        queue:'blank without the main manager including sort and group observers',
        world:'queue with stale unforced Mesh transforms during evaluation, culling may change',
        empty:'queue with empty candidate provider, retaining evaluation callbacks',
        chart:'empty with chart update replaced by a rebase of the last terrain'}})
    console.log('differences',JSON.stringify(deltas))
    if(rows.some(r=>r.misses.length))process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main()
