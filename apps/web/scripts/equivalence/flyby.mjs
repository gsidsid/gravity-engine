// Reproduce the pressure on the one close-tree worker, without a browser.
// Observed root records and packing costs, simulated camera and scheduling.
// No change to the visible forms or the set admitted to the high tier.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { weight, forecast } from './dwell.mjs'

export function median(values) {
  if (!values.length || !values.every(Number.isFinite)) throw Error('Expected finite samples')
  const a=[...values].sort((x,y)=>x-y)
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
}
const snap = v => Math.round(v/8)*8
export function selection(trees, eye) {
  const angle = eye.fov < .91 ? Math.round(Math.atan2(Math.cos(eye.yaw),Math.sin(eye.yaw))*4)*.25 : null
  const x=snap(eye.x), y=snap(eye.y), z=snap(eye.z)
  const dx=angle===null?0:Math.cos(angle), dz=angle===null?0:Math.sin(angle)
  const near=[]
  for (let i=0;i<trees.length;i++) {
    const t=trees[i], a=t.x-x, b=t.y-y, c=t.z-z
    if(t.species===7 || a*dx+c*dz < -12)continue
    const d=a*a+b*b+c*c
    if(d<=55*55)near.push({i,d})
  }
  near.sort((a,b)=>a.d-b.d)
  return {key:[x,y,z,angle].join('/'), near:near.map(n=>n.i),fine:near.slice(0,8).filter(n=>n.d<22*22).map(n=>n.i)}
}

export function route(data, speed, motion, hz) {
  const [x,z]=data.origin, floor=median(data.trees.map(t=>t.y))
  const stop=motion==='brake'?200:400
  const frames=[]
  for(let i=0;i<=Math.ceil((stop/speed+(motion==='brake'?3:0))*hz);i++){
    const time=i/hz,d=Math.min(stop,time*speed)
    const zoom=motion==='zoom'?(1-Math.cos(time*7))/2:0
    const yaw=motion==='side'?Math.PI/2:motion==='turn'?Math.PI*Math.sin(time*3):0
    const eye={x,y:floor+8+6*zoom,z:z+d-26*zoom,yaw,fov:.82-.38*zoom}
    frames.push({time,eye,stopped:motion==='brake'&&d===stop,...selection(data.trees,eye)})
  }
  return frames
}

// Compare the same actual opportunities between schedulers. A root can
// leave and return, so measure uninterrupted windows, not total time per ID.
export function windows(trees,frames,hz) {
  const active=new Map(), durations=[]
  let candidates=0, onScreen=0
  for (const {fine,eye} of frames) {
    const visible=new Set(fine.filter(i=>weight(trees[i],eye)>0))
    candidates+=fine.length
    onScreen+=visible.size
    for(const [i,n] of active)if(!visible.has(i)){durations.push(n/hz);active.delete(i)}
    for(const i of visible)active.set(i,(active.get(i)??0)+1)
  }
  for(const n of active.values())durations.push(n/hz)
  return {candidates,onScreen,windows:durations.length,medianMs:durations.length?1000*median(durations):null,
    under100ms:durations.filter(v=>v<.1).length}
}

function pool(size) {
  return {slots:Array.from({length:size},()=>({id:-1,used:-1})), pending:new Map(), live:new Map()}
}
export function simulate(data,frames,hz,policy,scale=1) {
  const {trees,samples}=data, fine=pool(8), coarse=pool(100)
  const service={}
  for(const name of ['fine','coarse']){
    const ms=median(samples.map(s=>s[name].ms))
    const bytes=median(samples.map(s=>s[name].bytes))
    if(!(ms>0&&bytes>0))throw Error('Invalid packing sample')
    service[name]={time:ms/1000*scale,bytes}
  }
  if(!['fifo','cancel','forecast','replace','defer','complete'].includes(policy))throw Error('Unknown policy')
  const stats={requested:0,cancelled:0,completed:0,stale:0,staleMs:0,staleBytes:0,
    fineInstalled:0,fineUsed:0,visible:0,full:0,middle:0,weighted:0,weightedFull:0,
    stopFirstMs:null,stopAllMs:null,stopFirstNewMs:null}
  const outcomes={replaced:0,deferred:0,ready:0,coarseAfterFine:0,workerMs:0,workerBytes:0,
    seenNear:0,seenHighOrMedium:0,weightNear:0,weightHighOrMedium:0}
  let waiting=[], done=[], active=null, next=Infinity, surveyAt=Infinity, tick=0
  let stopped, atStop, lastKey, previous, visibleFine=new Set(), visibleCoarse=new Set()
  const launch=t=>{
    if(active||!waiting.length)return
    active=waiting.shift()
    next=t+service[active.name].time
  }
  function want(name,pool,ids,eye) {
    const {slots,live,pending}=pool
    const keep=new Set(ids.slice(0,slots.length))
    for(const j of done) if(j.name===name){
      pending.delete(j.id)
      if(!keep.has(j.id)){
        stats.stale++
        stats.staleMs+=service[name].time*1000
        stats.staleBytes+=service[name].bytes
        continue
      }
      live.delete(j.slot.id)
      Object.assign(j.slot,{id:j.id,used:tick,seen:false})
      live.set(j.id,j.slot)
      if(name==='fine')stats.fineInstalled++
    }
    // The worker can already be computing one and have its successor posted.
    if(policy!=='fifo')waiting=waiting.filter((j,k)=>{
      if(k===0||j.name!==name||keep.has(j.id))return true
      pending.delete(j.id)
      stats.cancelled++
      return false
    })
    for(const id of keep)if(live.has(id))live.get(id).used=tick
    const reserved=new Set(pending.values())
    const missing=[...keep].filter(i=>!live.has(i)&&!pending.has(i))
    if(policy==='forecast'){
      const wait=service[name].time+(active?Math.max(0,next-frames[tick].time):0)
      const score=new Map(missing.map(i=>[i,forecast(trees[i],eye,previous,1/hz,wait)]))
      missing.sort((a,b)=>score.get(b)-score.get(a))
    }
    for(const id of missing){
      if(pending.size>=12)break
      // Only the same survey, species, instance and serial worker qualify.
      // The comparison leaves resident substitutes in place.
      if((policy==='replace'||policy==='defer')&&name==='coarse'&&fine.pending.has(id)){
        outcomes.deferred++
        continue
      }
      let slot
      for(const s of slots)if(s.used<tick&&!reserved.has(s)&&(!slot||s.used<slot.used))slot=s
      if(!slot)break
      reserved.add(slot)
      pending.set(id,slot)
      const ix=policy==='replace'&&name==='fine'?
        waiting.findIndex((j,k)=>k>0&&j.name==='coarse'&&j.id===id):-1
      if(ix>=0){
        coarse.pending.delete(id)
        waiting[ix]={name,id,slot}
        outcomes.replaced++
      }else waiting.push({name,id,slot})
      stats.requested++
    }
    return new Set(ids.filter(i=>live.has(i)))
  }
  for(const {eye,time,key,near,fine:goal,stopped:brake} of frames){
    if(brake&&stopped===undefined){stopped=time;atStop=new Set(visibleFine)}
    while(next<=time){
      stats.completed++
      outcomes.workerMs+=service[active.name].time*1000
      outcomes.workerBytes+=service[active.name].bytes
      if(active.name==='coarse'&&done.some(j=>j.name==='fine'&&j.id===active.id))
        outcomes.coarseAfterFine++
      if(policy==='complete'&&active.name==='fine'){
        // waiting[0] has already crossed the worker boundary.
        const i=waiting.findIndex((j,k)=>k>0&&j.name==='coarse'&&j.id===active.id)
        if(i>=0){
          waiting.splice(i,1)
          coarse.pending.delete(active.id)
          outcomes.ready++
        }
      }
      done.push(active)
      surveyAt=Math.min(surveyAt,next+.060)
      active=null
      const end=next
      next=Infinity
      launch(end)
    }
    if(key!==lastKey || time>=surveyAt){
      if(time>=surveyAt)surveyAt=Infinity
      lastKey=key
      visibleFine=want('fine',fine,goal,eye)
      visibleCoarse=want('coarse',coarse,near.filter(i=>!visibleFine.has(i)),eye)
      done=[]
      launch(time)
    }
    let seen=0,full=0
    for(const id of near){
      const pixels=weight(trees[id],eye)
      if(!pixels)continue
      outcomes.seenNear++
      outcomes.weightNear+=pixels
      if(visibleFine.has(id)||visibleCoarse.has(id)){
        outcomes.seenHighOrMedium++
        outcomes.weightHighOrMedium+=pixels
      }
    }
    for(const i of goal){
      const w=weight(trees[i],eye)
      if(!w)continue
      seen++
      stats.visible++
      stats.weighted+=w
      if(visibleFine.has(i)){
        const slot=fine.live.get(i)
        if(!slot.seen){slot.seen=true;stats.fineUsed++}
        full++
        stats.full++
        stats.weightedFull+=w
        if(brake&&!atStop.has(i))stats.stopFirstNewMs??=1000*(time-stopped)
      }else if(visibleCoarse.has(i))stats.middle++
    }
    if(brake&&seen){
      if(full)stats.stopFirstMs??=1000*(time-stopped)
      if(full===seen)stats.stopAllMs??=1000*(time-stopped)
    }
    previous=eye
    tick++
  }
  return {...stats,outcomes,awaitingInstall:done.length,unfinished:waiting.length+Number(!!active),
    coverage:stats.visible?stats.full/stats.visible:null,weightedCoverage:stats.weighted?stats.weightedFull/stats.weighted:null}
}

export function study(data) {
  const cases=[]
  for(const hz of [15,60])for(const speed of [25,90,180])for(const motion of ['forward','side','turn','zoom','brake']){
    const frames=route(data,speed,motion,hz)
    for(const scale of [1,.25]){
      const run={hz,speed,motion,scale,...windows(data.trees,frames,hz)}
      for(const policy of ['fifo','cancel','forecast'])run[policy]=simulate(data,frames,hz,policy,scale)
      cases.push(run)
    }
  }
  return {approved:false,roots:data.trees.length,samples:data.samples.length,cases,
    limits:'Model with cold empty slots, median measured service or a 4x faster sensitivity case, no other plants, ideal survey on snapped camera changes, plus a 60ms arrival timer. No collisions, occlusion, falling trees, GPU cost, display quality or FPS prediction. Fine coverage counts requested high-tier tree-frames inside a conservative frustum. Stop times are censored after 3 s. A null means no observation.'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(study(JSON.parse(readFileSync(process.argv[2]))),null,2))
