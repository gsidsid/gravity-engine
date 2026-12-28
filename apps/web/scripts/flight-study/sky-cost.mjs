// Build with --import ./scripts/flight-study/sky-cost-build.mjs.
// node scripts/flight-study/sky-cost.mjs BUILD NEW_DIR --lowStreet --headed
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {cityBound} from './city-bound-page.mjs'
import {runRoutes,matchRoutes} from './route.mjs'

// A remote triangle can write a real material and exactly 1.0 depth under
// LEQUAL. Test each cleared pixel, including occupied ties at the far plane.
export function clearSky(z,meta,hitDepth,covered){
  let inside=0,far=0
  for(let i=0;i<z.length;i++){
    const marked=!!meta[i*4+3]
    if(!(z[i]>=0&&z[i]<=1)||(!marked&&z[i]!==1))throw Error('Unmarked depth or invalid value')
    if(z[i]<1)inside++
    else if(marked)far++
  }
  if(!inside||inside!==hitDepth||inside+far!==covered||meta.length!==4*z.length)
    throw Error('Missing or inconsistent clear-depth skyline')
  return far
}

// Local adaptation of the shared wall proof. Keep its raw stock-vs-flat
// and stock-vs-lean comparisons of every occupancy flag and every depth bit.
export function skyProof(){
  const guard="if(current.proof==='clear')check(hitDepth>0&&hitDepth===flat.covered,'Clear-depth control failed')"
  const draw="check(gl.isEnabled(gl.DEPTH_TEST)&&gl.getParameter(gl.DEPTH_WRITEMASK)&&"
  const source=String(cityBound)
  for(const s of [guard,draw])if(source.split(s).length!==2)throw Error('Unexpected city proof')
  return source.replace(draw,draw+'gl.getParameter(gl.DEPTH_FUNC)===gl.LEQUAL&&')
    .replace(guard,()=>"if(current.proof==='clear')summary.occupiedFar=("+clearSky+")(depth,a.meta,hitDepth,flat.covered)")
}

// cityBound owns the three shape programs, their GL switches and proof.
// The cheaper ceiling test runs without that hook or alternate programs.
export function installSky(plan,direct=false){
  let installed,row
  function install({scene,camera,lumen}){
    const engine=scene.getEngine()
    let p=scene.meshes.find(m=>m.getClassName()==='Mesh')
    while(p&&!Object.hasOwn(p,'_draw'))p=Object.getPrototypeOf(p)
    if(!p)throw Error('No Babylon mesh draw')
    const draw=p._draw
    p._draw=function(part,mode,copies){
      if(row&&this.metadata?.streetInstances&&lumen.drawing&&scene.activeCamera===camera&&
         engine._currentRenderTarget===lumen.targets?.main){
        if(this.metadata.cityShapes){
          if(!(copies>0&&part.indexCount>0))throw Error('Unexpected city shape')
          row.shapes++
          row.indices+=part.indexCount*copies
          if(direct&&(row.key==='bare'||row.hold)){row.dropped+=part.indexCount*copies;return this}
        }
        if(this.name.startsWith('Urban • distant street ')){
          if(!(copies>0&&part.indexCount>0))throw Error('Unexpected distant street')
          row.base+=part.indexCount*copies
          if(row.key==='bare'||row.hold){row.omitted+=part.indexCount*copies;return this}
        }
      }
      return draw.apply(this,arguments)
    }
    installed=true
  }
  function link(name,wrap){
    if(direct){
      let prior=window[name]
      const next=wrap((...args)=>prior?.(...args))
      Object.defineProperty(window,name,{configurable:true,get:()=>next,set:f=>{prior=f}})
      return
    }
    const hook=Object.getOwnPropertyDescriptor(window,name),next=wrap(hook.get())
    Object.defineProperty(window,name,{...hook,get:()=>next})
  }
  link('__beforeFlightFrame',next=>(...args)=>{
    const sample=next(...args)
    if(sample){
      const key=plan[window.__routeLog.sequence].key
      row=window.__skyFrame={key,hold:key==='remote',ms:0,passes:0,skipped:0,base:0,omitted:0,shapes:0,indices:0,dropped:0}
    }
    return sample
  })
  link('__afterFlightFrame',next=>f=>{
    if(!installed&&f.canvas.dataset.state==='ready')install(f)
    const log=window.__routeLog,n=log.frames.length
    const value=next(f)
    if(row&&log.frames.length===n+1)log.frames[n].sky=row
    row=window.__skyFrame=undefined
    return value
  })
}

export function summarizeSky(logs,plan,trace){
  const errors=[...trace.errors],rows=[],controls={},proof=trace.proof
  if(logs.length!==plan.length||(!trace.direct&&!trace.programs.length))errors.push('Incomplete skyline experiment')
  for(const [i,log] of logs.entries()){
    const {mode,arm,key}=plan[i],hold=key==='remote',cut=key==='bare'||hold
    const fail=msg=>errors.push(i+' '+msg)
    const ref=controls[mode]??=log
    const issues=matchRoutes(ref,log)
    if(log.sequence!==i||mode!==log.mode||!log.timing||log.errors.length||issues.length){
      fail(['Invalid route',...log.errors,...issues].join(' '));continue
    }
    const frames=log.frames.slice(1)
    if(frames.some(({index,sky:s,bound:b,render})=>!s||s.key!==key||s.hold!==hold||
      (trace.direct?b||s.dropped!==(cut?s.indices:0):
        !b||b.sequence!==i||b.index!==index||b.arm!==arm||s.shapes!==b.calls||s.indices!==b.indices||
        b.switched!==(['lean','flat'].includes(arm)?b.calls:0))||
      s.omitted!==(cut?s.base:0)||hold&&s.base||!hold&&s.skipped||
      !(s.ms>=0)||render.join('/')!==ref.frames[index].render.join('/'))){
      fail('Unverified draw or placement intervention');continue
    }
    const avg=f=>frames.reduce((x,r)=>x+f(r),0)/frames.length
    const row={i,mode,key,ms:log.timing.elapsed/log.steps,p50:log.timing.p50,p95:log.timing.p95,
      population:avg(r=>r.sky.ms),passes:avg(r=>r.sky.passes),skipped:avg(r=>r.sky.skipped),
      calls:avg(r=>r.sky.shapes),indices:avg(r=>r.sky.indices),base:avg(r=>r.sky.base),issues:log.issues}
    if(!row.passes||hold&&!row.skipped||!hold&&!(row.indices&&row.base))fail('Missing work or placement hook')
    if(key==='proof'){
      const tests=proof.filter(t=>t.mode===mode)
      if(tests.length!==3||!tests.some(t=>t.depth==='clear'&&t.hitDepth>0&&t.occupiedFar>=0&&
         t.hitDepth+t.occupiedFar===t.lean.covered&&t.flat.covered===t.lean.covered)||
         tests.some(t=>t.calls!==log.frames[t.index]?.bound?.calls||t.indices!==log.frames[t.index]?.bound?.indices||
         [t.flat,t.lean].some(r=>!r||r.depth||r.added||r.missing)))fail('No depth and silhouette proof')
    }else rows.push(row)
  }
  for(const r of rows){
    if(r.key==='stock')continue
    const key=r.key==='remote'?'bare':'stock'
    const pair=rows.filter(a=>a.mode===r.mode&&a.key===key)
    if(pair.length!==2||pair[0].i>=r.i||pair[1].i<=r.i){errors.push('Missing bracket '+r.i);continue}
    const range=k=>pair.map(a=>a[k]-r[k])
    r.bracket={key,wall:range('ms'),population:range('population')}
    if(key==='stock'&&pair.some(a=>Math.abs(a.indices/r.indices-1)>.05||Math.abs(a.base/r.base-1)>.05))
      errors.push('Different work '+r.i)
  }
  return {errors,rows,proof,direct:!!trace.direct,
    limits:'Diagnostic exclusions break imagery. Flat keeps the full vertex path. Lean retains positions, silhouettes, depth and constant material. Omit drops only CITY_SHAPES. Bare also drops distant street bases. Remote additionally skips far ordinary ward residency. Population is inclusive submission time, including any GL stalls. Compare both controls, inspect quality issues and never sum the deltas.'}
}

async function run(){
  const s={type:'string'},b={type:'boolean'}
  const {positionals:[build,out],values:v}=parseArgs({allowPositionals:true,options:{
    width:s,steps:s,warm:s,rate:s,modes:s,timeout:s,channel:s,software:b,lowStreet:b,headed:b,reverse:b,proofOnly:b,ceiling:b}})
  const modes=(v.modes??'timed').split(','),width=+(v.width??1280),steps=+(v.steps??60)
  if(!out||new Set(modes).size!==modes.length||!modes.every(m=>['timed','zoom'].includes(m)))
    throw Error('Use BUILD NEW_DIR [--modes timed,zoom]')
  const direct=!!v.ceiling
  if(v.proofOnly&&direct)throw Error('The ceiling uses no shader replacements')
  const cuts=v.proofOnly?[]:['stock',...(direct?[]:['flat','lean','omit']),'bare','remote','bare','stock']
  if(v.reverse)cuts.reverse()
  const plan=modes.flatMap(mode=>(direct?cuts:['proof',...cuts]).map(key=>({mode,key,arm:['bare','remote'].includes(key)?'omit':key})))
  mkdirSync(out)
  const save=(name,o)=>writeFileSync(join(out,name+'.json'),JSON.stringify(o))
  const {chromium}=await import('playwright'),{preview}=await import('vite')
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(build)},preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    const args=['--enable-gpu','--mute-audio']
    if(v.software)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader')
    else if(process.platform==='darwin')args.push('--use-angle=metal')
    browser=await chromium.launch({channel:v.channel??'chromium',headless:!v.headed,args})
    const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},deviceScaleFactor:1})
    const config={family:'CITY_SHAPES',arms:plan.map(p=>p.arm)}
    save('host',{build,plan,v,args,browser:browser.version()})
    const shader=direct?'':'('+skyProof()+')('+JSON.stringify(config)+');'
    await page.addInitScript({content:shader+'('+installSky+')('+JSON.stringify(plan)+','+direct+')'})
    const logs=await runRoutes({page,url:'http://127.0.0.1:'+server.httpServer.address().port,site:'city',settle:true,
      steps,rate:+(v.rate??30),modes:plan.map(p=>p.mode),warm:+(v.warm??24),timeout:1000*+(v.timeout??450),
      lowStreet:!!v.lowStreet,onLog:async log=>{
        save('pass-'+log.sequence,log)
        const errors=direct?[]:await page.evaluate(()=>window.__cityBound.errors)
        console.log(log.sequence,plan[log.sequence],log.frames[1]?.sky,log.frames[1]?.bound,log.errors,errors)
        if(errors.length||log.errors.length){
          if(!direct)save('trace',await page.evaluate(()=>window.__cityBound))
          throw Error('Invalid capture')
        }
      }})
    const trace=direct?{direct,errors:[],proof:[],renderer:logs[0].gpu}:await page.evaluate(()=>window.__cityBound)
    save('trace',trace)
    const summary=summarizeSky(logs,plan,trace)
    if(!v.software&&(!trace.renderer||/SwiftShader|llvmpipe|software/i.test(trace.renderer)))summary.errors.push('Missing hardware')
    save('sky-cost',summary)
    console.log(JSON.stringify(summary))
    if(summary.errors.length)process.exitCode=1
  }finally{await browser?.close();await server.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run()
