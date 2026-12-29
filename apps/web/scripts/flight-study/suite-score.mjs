// Assess one scene at a time. Paired reductions compare elapsed time on
// the same host. Never average FPS across hardware, routes or cameras.
import {framing,matrixPoint} from './suite-plan.mjs'
import {geometryFrame} from './geometry-budget.mjs'
import {terrainExcused,directSun} from './suite-visible.mjs'
const finite=Number.isFinite
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(finite)
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const at=(a,b,tol=.001)=>finite(a)&&finite(b)&&Math.abs(a-b)<=tol
const close=(a,b,tol)=>Array.isArray(a)&&a.length>0&&a.length===b?.length&&a.every((x,i)=>at(x,b[i],tol))
const sum=a=>a.reduce((x,y)=>x+y,0)
export const mean=a=>sum(a)/a.length
export const median=a=>{const s=a.toSorted((x,y)=>x-y);return .5*(s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])}

export function intervals(values) {
  if(!values.length||values.some(v=>!finite(v)||v<=0))throw Error('Invalid frame intervals')
  const sorted=values.toSorted((a,b)=>a-b),n=values.length,elapsed=sum(values)
  function budget(fps){
    const ms=1000/fps
    let debt=0,miss=0,gap=0,worst=0
    for(const v of values){
      debt+=Math.max(0,v-ms)
      if(v>ms){miss++;gap+=v;worst=Math.max(worst,gap)}else gap=0
    }
    // The denominator is real elapsed time. One 300 ms hitch should count
    // much more than one 34 ms interval, even at identical mean FPS.
    return {over:miss,fractionLate:debt/elapsed,excessMs:debt,longestRunMs:worst}
  }
  return {n,elapsed,ms:elapsed/n,fps:1000*n/elapsed,p50:median(values),p95:sorted[Math.ceil(.95*n)-1],max:sorted.at(-1),
    over100:values.filter(v=>v>100).length,at30:budget(30),at60:budget(60)}
}
export function identity(host,run) {
  return [host.platform,host.release,host.architecture,host.cpu,host.cpus,host.ram,host.browser,host.args,
    host.headed,host.software,run.device?.renderer,run.device?.threads,!!host.capacity]
}

// Treat consecutive unready submissions as one episode. "ms" ends at
// the first complete sample. If the last frame is still waiting, this
// duration is only a lower bound. Background prefetch is counted separately.
export function recovery(frames){
  if(!frames.length||frames.some(f=>typeof f.ready!=='boolean'||!finite(f.ms)))return null
  let count=0,first=null,start,begin,longest=0,ms=0,stable=0,episodes=0,streaming=0,uiLag=0
  let backlog=0
  for(const [i,f] of frames.entries()){
    if(f.tiles?.stale)streaming++
    if(f.uiMode!==undefined&&(f.mode!==f.uiMode||f.deck!==f.uiDeck))uiLag++
    if(finite(f.tiles?.wanted))backlog=Math.max(backlog,f.tiles.wanted)
    if(f.ready){
      if(start!=null)ms=Math.max(ms,f.ms-start)
      start=undefined
      stable++
    }else{
      if(start==null){start=f.ms;begin=i;episodes++}
      first??=i
      count++;stable=0
      ms=Math.max(ms,f.ms-start)
      longest=Math.max(longest,i-begin+1)
    }
  }
  return {frames:count,ms,first,longest,stable,episodes,unfinished:start!=null,streaming,uiLag,backlog}
}

export function auditLaunch(o,host,run){
  const r=run.launch,issues=[...run.errors??[],...run.issues??[]]
  if(host.surveyDiagnostic||host.progressDiagnostic)issues.push('Driver isolation run, ineligible for scoring')
  if((run.lensDiagnostic||run.landingDiagnostic)&&!o.work&&!o.film)
    issues.push('Instrumented terrain run, ineligible for timing')
  if(!run.done||o.schedule.length!==run.completed||!equal(run.files,o.schedule.map(c=>c.id+'-'+c.pass)))issues.push('Incomplete case set')
  if(!equal(host.options,o)||!host.cpu||!host.browser||!host.platform||!host.cpus||!(host.ram>0)||!run.device?.renderer||!(run.device.threads>0))
    issues.push('Missing or changed host')
  if(!r||r.mission!==(o.mission.actual??o.site)||r.world!==o.mission.world||!equal(r.output,[o.width,o.height])||
     o.mission.place&&!equal(r.place,o.mission.place)||!o.mission.space&&(!vector(r.place,2)||!Number.isInteger(r.seed)))
    issues.push('Unexpected mission, location or display')
  if(!(run.firstDraw>0&&run.ready>=run.firstDraw&&r?.ms>=run.ready&&finite(r.time)))issues.push('Invalid launch times')
  if(!o.mission.space&&(!run.whole||o.mission.port&&!run.port))issues.push('Missing scenery during launch')
  if(!o.film&&!o.work&&(!host.headed||host.software||/llvmpipe|software|swiftshader/i.test(run.device?.renderer)))issues.push('Timing requires a foreground GPU')
  return issues
}
// Independent check of view/dolly.ts, including the scale change across
// orbit. The GPU eye itself is compressed to local rendering units there.
function optics(o,f,l,chase){
  const clamp=t=>Math.max(0,Math.min(1,t))
  const smooth=(a,b)=>{const t=clamp((l-a)/(b-a));return t*t*(3-2*t)}
  const scale=(a,b,t)=>a*(b/a)**t
  // Only a port's shaft / bay camera can narrow its exterior radius.
  const standard=chase?50:o.mission.radius
  const r=f.trackRadius===undefined?standard:f.trackRadius
  if(!finite(r)||!(o.mission.port&&l<3.54?r>=9&&r<=standard:at(r,standard)))return false
  const close=Math.min(38,Math.max(18,.335*r)),far=Math.max(5800,r*15)
  const body=f.bodyRadius
  if(l>3&&(!(body>0)||!vector(f.position,3)||!at(body,Math.hypot(...f.position)-f.altitude,.05)))return false
  const map=5*body*Math.max(1,1.155*o.height/o.width),near=Math.max(1.152*body,map*.23)
  const range=l<=2?scale(close,r,clamp((l-1.72)/.28)):l<=3?scale(r,far,l-2):
    l<=3.74?scale(far,near,(l-3)/.74):l<=4?scale(near,map,(l-3.74)/.26):map*Math.exp(4.1*(l-4))
  const depth=1.08+((chase?.73:o.mission.fov)-1.08)*smooth(1.21,2)
  const fov=depth+(.69-depth)*smooth(3,3.75)
  return at(f.range,range,.02)&&at(f.fov,fov,.0001)&&at(f.projection?.[5],1/Math.tan(fov/2),.0001)&&
    at(f.seat,1-smooth(1.04,1.38),.00001)&&at(f.orbit,smooth(3.22,3.74),.00001)
}
// A full orbit is centred on the body, even though the recorded view
// uses compressed metres. Allow one output pixel of framing tolerance.
function centred(o,f){
  const m=f.view
  if(!vector(m,16)||!finite(f.projection?.[5]))return false
  const scale=Math.min(1,14500/f.range),y=-(f.bodyRadius+f.altitude)*scale
  const x=m[4]*y+m[12],up=m[5]*y+m[13],depth=-(m[6]*y+m[14])
  const pixel=2*depth/(o.height*f.projection[5])
  return depth>0&&Math.hypot(x,up,depth-f.range*scale)<=pixel
}
export function scoreCell(o,c,cell,run) {
  const errors=[],notes={},examples={},work=[],evidence={offscreen:[],traced:[],unresolved:[]}
  const fail=s=>{if(!errors.includes(s)&&errors.length<16)errors.push(s)}
  const flag=(s,i)=>{notes[s]=(notes[s]??0)+1;examples[s]??=i}
  const frames=cell.frames
  const timing=!o.work&&!o.film
  const chase=c.view==='chase'||c.view==='chasezoom'
  if(!Array.isArray(frames)||frames.length!==o.steps+1)return {errors:['Incomplete frame sequence'],notes,work}
  if(!cell.warm?.ready||!(cell.warm.frames>=o.warm&&cell.warm.ms>0))fail('Incomplete warm-up')
  if(cell.warm?.globe?.expired)fail('First map timed out')
  if(o.aligned&&(cell.warm.phase!==31||cell.warm.history<24))fail('Unaligned visual warm-up')
  for(const issue of cell.camera?.errors??[])fail(issue)
  for(const key of ['speed','view','route','pass','id'])if(cell[key]!==c[key])fail('Wrong scenario')
  const path=run.paths?.[c.route==='street'?'street':'low']
  if(c.route!=='launch'&&!o.mission.space){
    if(!path?.points?.length)fail('Missing route')
    else if(o.site==='forest'&&!(path.evidence?.roots>0))fail('Missing mature grove')
    else if(o.site==='dune'&&!(path.evidence?.desert>0&&path.evidence?.sand>0))fail('Missing dune field')
    else if(o.mission.port&&!(c.route==='street'?path.evidence?.street:path.evidence?.addresses>0))fail('Missing urban survey')
  }
  const framesMs=[]
  for(const [i,f] of frames.entries()){
    const k=i/o.steps
    const p=matrixPoint(o,c,run.paths??{},i)
    const spec=framing(c.view,k,p?.pitch??.38)
    const seconds=c.speed?i/o.rate:0
    if(f.i!==i||!finite(f.ms)||!finite(f.cpu)||f.cpu<0||!at(f.time,run.launch?.time+seconds,1e-5)||!at(f.seconds,seconds,1e-6)||
        i&&(!at(f.ms-frames[i-1].ms,f.dt)||!(f.dt>0)||f.cpu>f.dt+.1||f.turn!==frames[i-1].turn+1))fail('Clock, ordering or frame gap')
    if(i&&finite(f.dt)&&f.dt>0)framesMs.push(f.dt)
    if(p&&(!close(f.focus,[p.east,p.south],.01)||!at(f.altitude,p.altitude,.01)||!close(f.pose,[p.east,p.altitude,p.south],.01)))fail('Different position')
    if(p&&f.speed!==undefined&&(!at(f.speed,p.speed)||!at(f.airSpeed,Math.hypot(p.speed,p.climb),.001)))fail('Unexpected airspeed')
    if(!vector(f.position,3)||!vector(f.eye,3)||!vector(f.view,16)||!vector(f.projection,16)||!vector(f.sun,3)||
        !at(f.level,spec.level,1e-5)||!at(f.requested,spec.level,1e-5)||!(f.range>0)||!(f.fov>0&&f.fov<Math.PI)||
        !equal(f.output,[o.width,o.height])||!vector(f.render,2)||!f.render.every(v=>v>0)||!vector(f.jitter,2)||!(f.calls>0))fail('Invalid camera, draw or resolution')
    if(!Number.isInteger(f.phase)||f.phase<0||f.phase>31||o.aligned&&f.phase!==i%32)fail('Invalid sampling phase')
    if(f.band!==(spec.level<1.48?'cockpit':spec.level>=3.54?'orbit':'ship'))fail('Wrong camera band')
    const mode=chase?'chase':f.band==='cockpit'?'pilot':'track',deck=f.band==='orbit'?'map':'flight'
    if((chase||f.mode!==undefined||f.deck!==undefined)&&(f.mode!==mode||f.deck!==deck))fail('Wrong camera controls')
    if(cell.viewProof===1){
      if(f.mainCamera!==true)fail('Wrong active camera')
      if(f.seat>0&&f.cabinDrawn!==true)flag('missingCabin',i)
    }else if(spec.level<1.38||spec.level>3)fail('Missing camera evidence. Recapture this route')
    if(spec.level>=3.74&&!centred(o,f))fail('Off-centre orbit')
    if(!optics(o,f,spec.level,chase))fail('Unexpected lens scaling')
    // A ready globe does not require the dormant street and terrain list.
    // During the handover, keep checking the local view until it really
    // leaves (view/handover.ts, full), including levels just above 3.
    if(f.ready!==true)flag('pending',i)
    // Instant go() can leap past the unmapped navigation stop. A healthy
    // canvas alone cannot demonstrate that a visible planet had a map.
    if(spec.level>=3.74||(o.mission.space||f.range>=14100)&&f.mapInView!==false){
      if(f.mapped!==true)flag('unmapped',i)
      if(cell.viewProof===1&&f.skyPath!==1&&f.skyPath!==2)flag('missingSky',i)
    }
    if(!o.mission.space&&f.range>=14100){
      if(f.low!==false||f.globeShare!==1)flag('handover',i)
    }else if(!o.mission.space&&f.range>5800){
      if(!(finite(f.globeShare)&&f.globeShare>=0&&f.globeShare<=1))flag('handover',i)
      if(f.globeShare!==0&&f.mapped!==true)flag('unmapped',i)
    }
    const local=!o.mission.space&&(spec.level<=3||f.range<14100||f.low)
    if(local){
      if(!f.active||!f.low||!equal(f.chart,run.launch?.place)||f.scene!==o.mission.world||
        !vector(f.observer,3)||!finite(f.terrain)||!finite(f.floor))flag('incompleteView',i)
      if(finite(f.floor)&&f.observer?.[1]<f.floor-.05||f.altitude<f.terrain-.05)flag('belowGround',i)
      const traced=o.mission.port&&f.shadows==='loading'&&f.share===1&&directSun(f.solar)
      if(traced)evidence.traced.push(i)
      if(!f.lighting||f.shadows!=='ready'&&!traced||!f.whole||o.mission.port&&(!f.port||f.share<1))flag('unfinishedScene',i)
      if(!f.tiles?.covered||!f.tiles.focused||!f.tiles.lensReady){
        if(terrainExcused(f.tiles,f.visibility))evidence.offscreen.push(i)
        else{
          flag('missingDetail',i)
          evidence.unresolved.push({i,reason:f.visibility?.reason??'check projected bounds',visible:f.visibility?.visible,mask:f.visibility?.mask})
        }
      }
      if(f.tiles?.stale)flag('streaming',i)
    }
    if(o.width<=1280&&!equal(f.output,f.render))flag('differentResolution',i)
    const keyframe=i%Math.max(1,o.film||o.steps/4)===0||i===o.steps
    if(!!f.image!==(keyframe&&!!o.film)||!!f.draw!==(keyframe&&o.work))fail('Missing or unexpected diagnostic')
    if(f.draw)try{work.push({i,...geometryFrame({...f,index:i},{queries:true,screen:o.screen})})}catch(e){fail(e.message)}
  }
  if(timing&&framesMs.length!==o.steps)fail('Invalid timing sample')
  const costs=timing&&framesMs.length===o.steps?intervals(framesMs):undefined
  const ok=!errors.length&&!Object.keys(notes).some(k=>k!=='streaming')
  return {id:c.id,pass:c.pass,errors,notes,examples,evidence,eligible:ok,warm:cell.warm?.ms,work,costs,
    // The opening submission is the clock anchor, not a timed interval.
    recovery:timing?recovery(frames):undefined,camera:cell.camera,globe:cell.warm?.globe,
    // Preserve the actual lens and command interval at each step. A
    // transition can stall at a single zoom and still average under 33 ms.
    profile:costs&&!errors.length?frames.slice(1).map(f=>[f.level,f.range,f.fov,f.dt,f.cpu,f.calls]):undefined,
    firstReady:cell.warm?.firstReadyMs,warmWorst:cell.warm?.slowestMs,
    meanCalls:mean(frames.slice(1).map(f=>f.calls)),meanCpuMs:timing?mean(frames.slice(1).map(f=>f.cpu)):undefined}
}

// Matched comparisons must actually render the same scene. Exclude jitter
// offsets from the projection matrix in timing runs, never the lens or eye.
export function matchCell(a,b){
  if(!a?.frames?.length||a.frames.length!==b?.frames?.length)return 'Incomplete pair'
  for(const [i,x] of a.frames.entries()){
    const y=b.frames[i]
    if(directSun(x.solar)!==directSun(y.solar))return 'Different shadow paths at '+i
    if(x.i!==y.i||x.speed!==y.speed||x.band!==y.band||x.mode!==y.mode||x.deck!==y.deck||
       x.level>3&&(!at(x.bodyRadius,y.bodyRadius)||!at(x.globeShare,y.globeShare,.0001))||
       !at(x.time,y.time,1e-5)||!at(x.range,y.range,.005)||!at(x.fov,y.fov,1e-5)||
       !equal(x.output,y.output)||!equal(x.render,y.render)||!equal(x.chart,y.chart)||
       !close(x.position,y.position,.01)||!close(x.eye,y.eye,.01)||!close(x.view,y.view,.0001)||
       !close(x.sun,y.sun,.0001)||!close(x.projection?.filter((_,j)=>j!==8&&j!==9),y.projection?.filter((_,j)=>j!==8&&j!==9),.0001))
      return 'Camera, light, position or resolution changed at '+i
  }
}
export function crossover(blocks) {
  // Adjacent pairs are run in opposite orders. Give every pair the same
  // weight. This is a screening rule, not a statistical significance test.
  if(!blocks.length||blocks.length%4)throw Error('Missing crossover')
  const pairs=[],a=[],b=[],noise=[]
  for(let j=0;j<blocks.length;j+=4){
    const group=blocks.slice(j,j+4)
    if(!['ABBA','BAAB'].includes(group.map(r=>r.arm).join('')))throw Error('Unbalanced order')
    const ref=group.filter(g=>g.arm==='A'),alt=group.filter(g=>g.arm==='B')
    for(const list of [ref,alt]){
      const u=list[0].costs.ms,v=list[1].costs.ms
      noise.push(Math.abs(Math.log(u/v)))
    }
    for(let i=0;i<2;i++){
      const x=ref[i].costs,y=alt[i].costs
      if(![x.ms,y.ms,x.p95,y.p95].every(n=>finite(n)&&n>0))throw Error('Invalid comparison')
      a.push(x);b.push(y)
      pairs.push({deltaMs:y.ms-x.ms,logRatio:Math.log(y.ms/x.ms),tail:y.p95/x.p95})
    }
  }
  const logRatio=mean(pairs.map(g=>g.logRatio))
  const ratio=Math.exp(logRatio),drift=median(noise)
  const direction=Math.sign(logRatio)
  const consistent=!!direction&&pairs.every(g=>Math.sign(g.logRatio)===direction)
  // Compare to the worse same-build repeat, not just the average of the
  // two. Do not label even a large effect a win on a highly unstable host.
  const largest=Math.max(...noise)
  const noisy=largest>Math.log(1.20)
  const aboveNoise=!noisy&&Math.abs(logRatio)>Math.max(Math.log(1.05),largest)&&Math.abs(mean(pairs.map(g=>g.deltaMs)))>=1
  const spike=b.some((g,i)=>g.max>=100&&g.max>1.5*a[i].max&&g.max>a[i].max+33)
  const tails=spike||pairs.some(g=>g.tail>1.1)
  const status=!consistent||!aboveNoise?'inconclusive':direction>0?'slower':tails?'mixed':'faster'
  const summarize=group=>({ms:mean(group.map(g=>g.ms)),fps:1000/mean(group.map(g=>g.ms)),p95:median(group.map(g=>g.p95)),
    late30:mean(group.map(g=>g.at30.fractionLate)),late60:mean(group.map(g=>g.at60.fractionLate)),worst:Math.max(...group.map(g=>g.max))})
  return {status,noisy,tailRegression:tails,ratio,controlDrift:Math.expm1(drift),worstDrift:Math.expm1(largest),
    reference:summarize(a),trial:summarize(b),pairs}
}
