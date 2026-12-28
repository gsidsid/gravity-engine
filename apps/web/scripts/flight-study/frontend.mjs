// No build changes. On a diagnostic --plain page, before runRoutes:
//   await page.addInitScript(recordFrontend)
// After runRoutes save window.__flightFrontend as frontend.json.
// Legacy CI4 diagnostic directories use existing trace.json instead.
// node scripts/flight-study/frontend.mjs CONTROL_DIR [TRIAL_DIR]
import { existsSync,readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { matchRoutes } from './route.mjs'

export function recordFrontend(){
  const out=window.__flightFrontend={frames:[],issues:[]}
  const now=()=>performance.now(),seen=new WeakSet()
  let row,rendering=false,inside=false,cityRoot=false
  function bind(key,run){
    let handler=window[key]
    Object.defineProperty(window,key,{configurable:true,get:()=>run.bind(null,handler),set:fn=>{handler=fn}})
  }
  function wrap(obj,key,run){
    if(typeof obj?.[key]!=='function'){out.issues.push('Missing '+key);return}
    const fn=obj[key]
    obj[key]=function(...args){return run(this,fn,args)}
  }
  function instrument({camera,scene,surface}){
    if(!seen.has(scene)){
      seen.add(scene)
      wrap(scene,'render',(self,fn,args)=>{
        if(!row)return fn.apply(self,args)
        row.start=now()
        rendering=true
        try{return fn.apply(self,args)}
        finally{row.end=now();rendering=false}
      })
      // Babylon notifies this observer after animations and camera.update()
      // whether input runs early or at the scene's ordinary update stage.
      scene.onBeforeRenderObservable.add(()=>{if(row&&rendering)row.afterCamera=now()})
      wrap(camera,'update',(self,fn,args)=>{
        if(!row)return fn.apply(self,args)
        const t=now()
        try{return fn.apply(self,args)}
        finally{
          row.cameras++
          if(rendering)row.late+=now()-t
          else row.early+=now()-t
        }
      })
      wrap(camera,'getTransformationMatrix',(self,fn,args)=>{
        if(inside&&cityRoot){
          row.city.push(now())
          cityRoot=false
        }
        return fn.apply(self,args)
      })
      const radar=document.getElementById('radar')
      if(radar)wrap(radar,'getContext',(self,fn,args)=>{
        // view/gizmo.fitCanvas gets the radar 2D context after sizing it.
        // This tags a refresh, without claiming an exact radar-only span.
        if(row&&row.surfaceEnd!=null&&row.start==null)row.radar??=now()
        return fn.apply(self,args)
      })
    }
    if(surface&&!seen.has(surface)){
      seen.add(surface)
      wrap(surface,'update',(self,fn,args)=>{
        if(!row)return fn.apply(self,args)
        row.surfaceStart=now()
        inside=true
        cityRoot=false
        try{return fn.apply(self,args)}
        finally{row.surfaceEnd=now();inside=false}
      })
    }
    if(!out.cityHook&&window.__routeLog?.site==='city'){
      const root=scene.getTransformNodeByName?.('City streets')
      if(root){
        out.cityHook=true
        // In an active city there are two clipping-matrix reads after this
        // forced transform. Streets.begin then standing.update in urban/index.
        // Reject ambiguous marker counts instead of inventing a boundary.
        wrap(root,'computeWorldMatrix',(self,fn,args)=>{
          if(inside&&args[0]===true)cityRoot=true
          return fn.apply(self,args)
        })
      }
    }
  }
  bind('__beforeFlightFrame',(fn,sample,ctx)=>{
    const result=fn?.(sample,ctx)
    const log=window.__routeLog
    row=log?.ready&&log?.route&&!log.done?{mode:log.mode,index:log.frames.length,
      cameras:0,early:0,late:0,city:[]}:undefined
    return result
  })
  bind('__probeLand',(fn,arg)=>{
    if(!row)return fn?.(arg)
    row.probe=now()
    try{return fn?.(arg)}
    finally{row.probeEnd=now()}
  })
  bind('__afterFlightFrame',(fn,f)=>{
    const result=fn?.(f)
    if(row){
      const frame=window.__routeLog?.frames[row.index]
      if(frame){
        row.ms=frame.ms
        out.frames.push(row)
      }
      row=undefined
    }
    if(window.__routeLog?.ready)instrument(f)
    return result
  })
}

const avg=xs=>xs.reduce((a,b)=>a+b,0)/xs.length
const round=x=>Math.round(x*1000)/1000
function stats(xs){
  const a=xs.filter(Number.isFinite).sort((x,y)=>x-y)
  const n=a.length,k=Math.floor(n/10)
  if(!n)return
  return {n,mean:round(avg(a)),trim10:round(avg(a.slice(k,n-k))),median:round((a[(n-1)>>1]+a[n>>1])/2),
    p95:round(a[Math.ceil(.95*n)-1]),max:round(a.at(-1))}
}
const summarize=rows=>Object.fromEntries([...new Set(rows.flatMap(Object.keys))].filter(k=>k!=='i')
  .map(k=>[k,stats(rows.map(r=>r[k]))]).filter(([,v])=>v))

export function samples(log,trace,front){
  if(!log.done||log.errors.length||log.frames.length!==log.steps+1)throw Error('Invalid motion '+log.mode)
  const select=a=>a?.filter(f=>f.mode===log.mode&&f.index>0)
  const list=select(front?.frames??trace?.frames),probe=front?null:select(trace?.probe?.frames)
  if(list?.length!==log.steps||probe&&probe.length!==log.steps)throw Error('Incomplete frame trace '+log.mode)
  return list.map((f,j)=>{
    const i=j+1,r=log.frames[i],p=probe?.[j],afterCamera=front?f.afterCamera:p?.start
    if(f.index!==i||p&&p.index!==i||r.index!==i||!(r.began<=f.start&&f.start<=f.end&&f.end<=r.ms)||
        front&&r.ms!==f.ms||p&&!(p.began>=r.began&&p.began<=f.start&&p.start>=f.start&&p.start<=f.end))
      throw Error('Unpaired frame '+log.mode+' '+i)
    // Exclusive intervals share the same clock. Callback gaps and stalls
    // include browser scheduling and GPU backpressure, not CPU use alone.
    const row={i,interval:r.dt,between:r.began-log.frames[i-1].ms,total:r.ms-r.began,
      before:f.start-r.began,scene:f.end-f.start,tail:r.ms-f.end,
      prelude:afterCamera-f.start,throughCamera:afterCamera-r.began,
      afterCamera:f.end-afterCamera,renderMP:r.render[0]*r.render[1]/1e6,calls:r.calls}
    if(!front){
      if(p){
        row.probeLead=p.began-r.began
        row.cubeFaces=p.captures?.length*6
      }
      row.bufferKiB=(f.buffers+f.sub)/1024
      row.evaluate=f.AfterActiveMeshesEvaluation-f.BeforeActiveMeshesEvaluation
      row.draw=f.AfterDrawPhase-f.BeforeDrawPhase
      return row
    }
    if(!(f.cameras===1&&r.began<=f.surfaceStart&&f.surfaceStart<=f.surfaceEnd&&f.surfaceEnd<=f.probe&&
        f.probe<=f.probeEnd&&f.probeEnd<=f.start&&f.start<=afterCamera&&afterCamera<=f.end))
      throw Error('Missing camera or surface evidence '+log.mode+' '+i)
    Object.assign(row,{earlyCamera:f.early,lateCamera:f.late,camera:f.early+f.late,
      beforeSurface:f.surfaceStart-r.began-f.early,surface:f.surfaceEnd-f.surfaceStart,
      afterSurface:f.probe-f.surfaceEnd,probe:f.probeEnd-f.probe,remaining:f.start-f.probeEnd,
      radarRefresh:Number(f.radar!=null),cityMarkers:f.city.length})
    if(f.radar!=null)row.radarThroughEffects=f.probe-f.radar
    if(f.city.length===2){
      row.beforeCapital=f.city[0]-f.surfaceStart
      row.capital=f.city[1]-f.city[0]
      row.afterCapital=f.surfaceEnd-f.city[1]
    }
    return row
  })
}

function read(dir){
  const file=name=>join(dir,name+'.json')
  const load=name=>JSON.parse(readFileSync(file(name),'utf8'))
  const front=existsSync(file('frontend'))?load('frontend'):null
  if(front?.issues?.length)throw Error('Frontend probe failed '+front.issues)
  const trace=front?null:load('trace')
  const modes={}
  for(const mode of ['timed','zoom'])if(existsSync(file(mode))){
    const log=load(mode)
    modes[mode]={log,rows:samples(log,trace,front)}
  }
  return {dir,kind:front?'frontend':'legacy',modes}
}

export function compareFrontend(base,trial){
  const a=read(base),b=trial?read(trial):null
  if(b&&a.kind!==b.kind)throw Error('Cannot pair different probes')
  const report={base,trial,kind:a.kind,units:'Wall ms. trim10 excludes the lowest and highest 10%. Positive paired differences mean slower trial.'}
  for(const [mode,{log,rows}] of Object.entries(a.modes)){
    const result=report[mode]={control:summarize(rows)}
    if(!b)continue
    const other=b.modes[mode]
    if(!other)throw Error('Missing trial mode '+mode)
    const mismatch=matchRoutes(log,other.log)
    if(mismatch.length)throw Error(mismatch.join(', '))
    result.trial=summarize(other.rows)
    const paired=rows.map((r,i)=>Object.fromEntries(Object.keys(r).map(k=>[k,k==='i'?r.i:other.rows[i][k]-r[k]])))
    result.delta=summarize(paired)
    result.large=paired.slice().sort((x,y)=>Math.abs(y.before)-Math.abs(x.before)).slice(0,4)
    result.legs=Array.from({length:4},(_,i)=>{
      const part=paired.slice(i*rows.length/4,(i+1)*rows.length/4)
      return Object.fromEntries(['before','throughCamera','total','surface','capital'].filter(k=>part.every(r=>Number.isFinite(r[k]))).map(k=>[k,round(avg(part.map(r=>r[k])))]))
    })
  }
  return report
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,base,trial]=process.argv
  if(!base)throw Error('Use frontend.mjs CONTROL_DIR [TRIAL_DIR]')
  console.log(JSON.stringify(compareFrontend(base,trial)))
}
