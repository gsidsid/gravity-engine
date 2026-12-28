// The CI fixture and the fixed-sample harness stay untouched. Specialize the
// trusted local harness in memory. Only cadence, point interpolation and sample
// indices change. A missing or ambiguous anchor aborts before launching a page.
import { readFileSync } from 'node:fs'

export function pointAt(points,i){
  const j=Math.floor(i),a=points[j],b=points[j+1]
  if(j===i)return a
  const mix=k=>a[k]+(b[k]-a[k])*(i-j)
  return {east:mix('east'),south:mix('south'),altitude:mix('altitude'),ground:mix('ground')}
}

export async function wallHarness(){
  const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
  let code=read('./route-page.mjs')+'\n'+read('./route.mjs')
  function swap(from,to){
    if(code.split(from).length!==2)throw Error('Review wall-clock adapter for '+from)
    code=code.replace(from,()=>to)
  }
  swap("import { recordRoute,photoWarm,terrainWarm } from './route-page.mjs'",'')
  for(const file of ['../flight-paths.mjs','./route-plan.mjs','./route-street.mjs'])
    swap("'"+file+"'","'"+new URL(file,import.meta.url).href+"'")
  // The browser serializes recordRoute by itself, including this helper.
  swap('let zoom,photos,log',pointAt.toString()+'\n  let zoom,photos,log')
  swap('const i=zoom?Math.floor(steps/2):Math.max(0,n), p=points[i]',`
      const clockMs=performance.now()
      if(n===0)log.wallStart=clockMs
      const progress=n<0?0:Math.min(steps,(clockMs-log.wallStart)*rate/1000)
      const i=zoom?Math.floor(steps/2):progress,p=pointAt(points,i)
      const quarter=Math.floor(4*progress/steps)
      const checkCity=quarter!==log.frames.at(-1)?.quarter`)
  swap('level=levelAt(n)','level=levelAt(progress)')
  swap('seconds=zoom?0:Math.max(n,0)/rate','seconds=zoom?0:i/rate')
  swap('const climb=(points[Math.min(steps,i+1)].altitude-points[Math.max(0,i-1)].altitude)*rate/(i===0||i===steps?1:2)',`
      const hi=Math.min(steps,i+1),lo=Math.max(0,i-1)
      const climb=(pointAt(points,hi).altitude-pointAt(points,lo).altitude)*rate/(hi-lo)`)
  swap('planned={i,level,seconds','planned={clockMs,quarter,checkCity,i,level,seconds')
  swap("site==='city'&&capture.has(n)","site==='city'&&planned.checkCity")
  swap('index:n,ms,at:ms','index:n,ms,clockMs:planned.clockMs,quarter:planned.quarter,at:ms')
  // Submit the exact end pose once even after an overrun. Count its lateness
  // separately and never credit a late submission to the fixed window.
  swap('if(n++===steps&&!photos)stop()','n++;if(row.clockMs-log.wallStart>=steps*1000/rate)stop()')

  // Reconstruct each expected position independently from the start and
  // heading, not from the submitted camera or a rounded survey index.
  swap("if(!log.done||frames.length!==steps+1)errors.push('Incomplete replay '+frames.length+'/'+(steps+1))",`
  const duration=1000*steps/rate
  if(!log.done||frames.length<2||!finite(log.wallStart)||frames[0]?.clockMs!==log.wallStart||
     !(frames.at(-1)?.clockMs-log.wallStart>=duration))errors.push('Incomplete wall replay')`)
  swap('const point=zoom?Math.floor(steps/2):i,p=route.points[point]',`
    const age=r.clockMs-log.wallStart,prev=frames[i-1]
    if(!finite(age)||age<0||!(r.clockMs<=r.began)||i&&(r.clockMs<prev.ms||prev.clockMs-log.wallStart>=duration)){
      bad('Invalid wall clock',i)
      continue
    }
    const progress=Math.min(steps,age*rate/1000),point=zoom?Math.floor(steps/2):progress
    const j=Math.min(steps-1,Math.floor(point)),w=point-j
    const p={east:route.x+dx*point*speed/rate,south:route.z+dz*point*speed/rate,
      altitude:route.points[j]?.altitude*(1-w)+route.points[j+1]?.altitude*w}
    if(r.quarter!==Math.floor(4*progress/steps))bad('Wrong wall quarter',i)`)
  swap('origin.time+(zoom?0:i/rate)','origin.time+(zoom?0:progress/rate)')
  swap('const t=4*i/steps','const t=4*progress/steps')
  swap('if(i%(steps/4)===0&&','if(r.quarter!==prev?.quarter&&')
  // Do not produce the fixed-sample timing estimate.
  swap('if(!log.timed||times.length!==steps||errors.length)return','return')
  return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
}

// A deadline is missed if no new submission arrived in that slot. Extra
// submissions never pay off a prior miss. These are fixed wall bins from
// the first measured pre-render hook, not estimates of display vsync.
export function deadlines(frames,start,duration,hz){
  const total=duration*hz/1000
  let next=0,missed=0,longest=0,run=0
  for(let slot=1;slot<=total;slot++){
    const prior=next
    while(next<frames.length&&frames[next].ms-start<=slot*1000/hz)next++
    if(next===prior){missed++;longest=Math.max(longest,++run)}
    else run=0
  }
  return {total,missed,longest}
}

export function summarizeWall(log){
  const {frames,wallStart:start,steps,rate,mode}=log
  const duration=steps*1000/rate,end=start+duration
  const inside=frames.filter(r=>r.ms<=end),last=frames.at(-1)
  if(!last||!Number.isFinite(start))return
  const distance=r=>r?.focus&&frames[0].focus?Math.hypot(r.focus[0]-frames[0].focus[0],r.focus[1]-frames[0].focus[1]):0
  const gaps=frames.map((r,i)=>r.ms-(frames[i-1]?.ms??start))
  const heldMs={}
  // Attribute the span until the next submission to the current scene.
  // This is a CPU-side estimate and explicitly leaves the first gap unscored.
  for(const [i,r] of inside.entries()){
    for(const key of r.issues??[])heldMs[key]=(heldMs[key]??0)+(inside[i+1]?.ms??end)-r.ms
  }
  const elapsed=last.ms-start,byDeadline=distance(inside.at(-1))
  const quarters=[0,1,2,3].map(q=>inside.filter(r=>r.quarter===q).length)
  const levels=inside.map(r=>r.level)
  const zoom=mode==='zoom'
  if(!log.errors.length&&(!quarters.every(Boolean)||zoom&&!(Math.max(...levels)>2.25&&Math.min(...levels)<2)))
    log.errors.push('Insufficient submitted coverage of the four legs')
  return {
    durationMs:duration,updates:inside.length,updatesPerSecond:inside.length*1000/duration,
    deadline30:deadlines(frames,start,duration,30),deadline60:deadlines(frames,start,duration,60),
    firstMs:gaps[0],maxGapMs:Math.max(...gaps),over50Ms:gaps.filter(d=>d>50).length,
    endpointMs:elapsed,overrunMs:elapsed-duration,lateUpdates:frames.length-inside.length,
    metresByDeadline:byDeadline,metresPerSecond:byDeadline*1000/duration,
    endpointMetres:distance(last),throughEndpointMps:distance(last)*1000/elapsed,
    quarters,zoomLevels:zoom&&levels.length?[Math.min(...levels),Math.max(...levels)]:undefined,
    heldMs,unscoredMs:Math.min(duration,gaps[0]),
  }
}
