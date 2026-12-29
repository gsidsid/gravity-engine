// Build a self-contained, offline replay index. No browser automation or
// renderer instrumentation is necessary to view an existing recording.
import { copyFileSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { auditPictures, flightIntervals } from './flight-paths.mjs'
import { depthFault } from './flight-depth.mjs'

// Preserve the original event stream in frames.json. Provide a combined
// index for finding a frozen picture and any smaller local change.
export function reviewIndex(frames, faults, realtime, budget) {
  const events = new Map()
  const add = (id, reason) => {
    if(!events.has(id)) events.set(id,new Set())
    events.get(id).add(reason)
  }
  for (const {frame,reasons} of faults) for(const reason of reasons) add(frame,reason)
  const marks = []
  for(let i=0;i<frames.length;i++){
    const f = frames[i]
    if (i && f.survey!=null && frames[i-1].survey!=null && f.survey!==frames[i-1].survey)
      add(f.frame,'survey replacement')
    const held = (frames[i+1]?.ms ?? f.ms)-f.ms
    if (realtime && f.fenceByMs-(f.frameBeganMs??f.ms)>budget)
      add(f.frame,'GPU completion unconfirmed at deadline')
    if (realtime && held>=100) add(f.frame,'hold over 100 ms')
    for(const reason of f.issues??[]) add(f.frame,reason)
    if(f.contactEdge?.suspect){
      add(f.frame,'possible contact seam')
      marks[i]={cell:f.contactEdge.best.cell,offset:0}
    }
    if(f.grid?.worst)marks[i]={cell:f.grid.worst.cell,offset:0}
    if(f.surveyChange?.suspect){
      add(f.frame,'survey discontinuity')
      if(f.surveyChange.cell)marks[i]={cell:f.surveyChange.cell,offset:0}
    }
    const corners=f.surveyChange?.corners
    if(corners?.suspect){
      add(f.frame,'grid-aligned corners')
      marks[i]={cell:corners.cell,offset:0,size:16}
    }
    const fault = depthFault(f.depth)
    if (!fault) continue
    add(f.frame,fault)
    // Rebuild an older film without rewriting the original trace.
    if (f.issues && !f.issues.includes(fault)) f.issues=[...f.issues,fault]
    const key = fault==='geometry discrepancy'?'gap':'stain'
    const {forward,backward}=f.depth
    const side=forward[key]>backward[key]?forward:backward
    if (!f.surveyChange?.suspect && !corners?.suspect && side[key+'At']) marks[i]={cell:side[key+'At'],offset:side===forward?-1:0}
  }
  const counts={}
  const alerts=Array.from(events,([frame,set])=>{
    const reasons=[...set]
    for (const reason of reasons) counts[reason]=(counts[reason]||0)+1
    return {frame,reasons}
  }).sort((a,b)=>a.frame-b.frame)
  return {alerts,counts,marks}
}

export function replayIndex(dir,caption='Synthetic flight using the production renderer.'){
  const flights=[]
  for(const x of readdirSync(dir,{withFileTypes:true})){
    // World launches keep signs, decimal points and coordinate separators
    // in the directory key. Keep each replay a single non-hidden component.
    if(!x.isDirectory()||!/^[a-zA-Z0-9_-][a-zA-Z0-9_.,-]*$/.test(x.name))continue
    const folder=x.name
    const src=join(dir,folder,'frames.json')
    if(!existsSync(src))continue
    const {site,params,frames,summary,viewport,devicePixelRatio,faults,sheets,handoffs,plates}=JSON.parse(readFileSync(src,'utf8'))
    if(!frames?.length||!sheets?.total)continue
    if(sheets.total!==Math.ceil(frames.length/64))throw Error('Incomplete recording in '+folder)
    for(let i=0;i<sheets.total;i++)if(!existsSync(join(dir,folder,'frames-'+i+'.jpg')))throw Error('Missing sheet '+i)
    const d=summary?.delivery
    const {alerts,counts,marks}=reviewIndex(frames,faults,params.realtime,d?.budget)
    const start=Math.max(0,frames.findIndex(f=>f.at>=0)-1)
    if(params.realtime&&d&&frames.slice(start).every(f=>Array.isArray(f.issues))){
      const audit=d.pixels && auditPictures(frames,start,d.budget,{...params,errors:summary.errors})
      d.audit=audit?.summary ?? null
      d.phases=flightIntervals(frames,start,d.budget,audit)
    }
    // Plate IDs are waypoints. A held pose or an extra launch draw can
    // make their recorded frame numbers very different from their names.
    const photos=(plates??[]).filter(p=>p.name==='waypoint-'+p.at+'.png' &&
      Number.isSafeInteger(p.at) && Number.isSafeInteger(p.frame) &&
      frames[p.frame]?.at===p.at && existsSync(join(dir,folder,p.name)))
    flights.push({caption,folder,site,params,viewport,devicePixelRatio,handoffs,photos,faults:alerts,counts,summary,
      frames:frames.map(({survey,frame,at,ms,frameBeganMs,fenceByMs,sim,alt,clearance,rise,hard,active,share,portShare,port,lighting,issues,requiredMetres,tiles,depth,grid,gpuMs,width,internalHeight,output,outputWidth,zoomLeg,level,band,distance,fov},i)=>({
        zoomLeg,level,band,distance,fov,
        survey,mark:marks[i],gpuMs,width,internalHeight,output,outputWidth,assessment:depth?.assessment,
        grid:grid&&{tested:grid.tested,short:grid.short,worst:grid.worst},
        frame,at,ms,frameBeganMs,fenceByMs,sim,alt,clearance,rise,hard,active,share,portShare,port,lighting,issues,requiredMetres,
        tiles:tiles&&{covered:tiles.covered,metres:tiles.metres,focused:tiles.focused}
      }))})
  }
  if(!flights.length)return
  flights.sort((a,b)=>a.site.localeCompare(b.site))
  copyFileSync(new URL('./renderer-replay.html',import.meta.url),join(dir,'index.html'))
  writeFileSync(join(dir,'flights.js'),'window.flights='+JSON.stringify(flights).replaceAll('<','\\u003c')+';\n')
  console.log('Replay',join(dir,'index.html'),flights.length,'flights')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(!process.argv[2])throw Error('Pass a directory of flight recordings')
  replayIndex(resolve(process.argv[2]),process.argv[3])
}
