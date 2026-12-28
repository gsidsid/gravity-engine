// Hosted Node 24. Use the real orbital models and the actual selector. The
// test Streets holds deliberately delayed, expired and re-acquired uploads.
import {readFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
const {railBatch,railRuns}=await library('orbits/railbatch.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {orbits}=await library('orbits/survey.ts')
const {radialCut,radialGates}=await library('mobility/interlock.ts')
const {sections}=await library('orbits/traffic.ts')
const {deflections}=await library('orbits/advance.ts')
const {braking}=await library('orbits/surfacing.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {bufferBytes,IdleDrawings}=await library('layers/residency.ts')
const {wearing}=await library('orbits/steel.ts')
const errors=new Set()
function check(condition,name,value){
  if(condition)return
  if(!errors.has(name)&&errors.size<24)console.log('FAIL',name,value)
  errors.add(name)
}
let frames=0,joins=0,uploads=0,layouts=0,groups=0,pairs=0
const format=p=>p.map(x=>Math.round(Math.fround(x)*1000)).join(',')
const original=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t})
function prove(section,theme,tag,measure){
  const runs=railRuns(section.spans),flat=runs.flat(),queue=new Map(),horizon=[]
  const {x,y,z,radius}=section,origin=[x,y,z]
  const checkHere=(pass,label,value)=>check(pass,tag+' '+label,value)
  groups+=runs.length
  checkHere(flat.length===section.spans.length&&flat.every((s,j)=>s===section.spans[j]),'coverage')
  for(const a of runs)checkHere(a.length===1||a.reduce((s,v)=>s+v.a.length,0)<=248.001,'oversize')
  let shown=[],asks=[],hidden=false,seen=0
  const yard={
    part(key,make,transient=false){
      if(!queue.has(key))queue.set(key,{key,make,transient,loaded:!transient,retired:false})
      return queue.get(key)
    },
    stand(part,u,v,w,c,s){
      shown.push(part.key)
      checkHere(part.loaded&&!part.retired&&u===x&&v===y&&w===z&&c===1&&s===0,'stale or shifted',part.key)
    },
    request(part,d){
      checkHere(Number.isFinite(d)&&d>=0&&!part.retired,'request',part.key)
      part.rank=d
      asks.push(part)
      return part.loaded
    },
    visible(){return !hidden||seen++%2===0}
  }
  const draw=railBatch(yard,theme,section,3,horizon)
  const key=(j,l)=>'Orbital 3.'+j+'/'+l
  const far='Orbital 3/0'
  checkHere(horizon.length===1&&horizon[0]?.key===far&&queue.size===1,'horizon')
  function frame(eye,state){
    shown=[];asks=[];seen=0
    draw(eye,Math.hypot(eye.x-x,eye.y-y,eye.z-z)-radius)
    frames++
    if(state==='far'){
      checkHere(shown.length===1&&shown[0]===far,'fallback',shown)
      return
    }
    const accounted=new Set()
    for(const [i,spans] of runs.entries()){
      const mid=shown.includes(key(i,1)),fine=shown.includes(key(i,2))
      const required=!(hidden&&i%2===1)
      checkHere(Number(mid)+Number(fine)===Number(required),'missing or overlapping draw',[i,shown])
      if(state==='mid')checkHere(!fine,'premature detail')
      if(mid||fine)for(const span of spans)accounted.add(span)
    }
    checkHere(!shown.includes(far)&&new Set(shown).size===shown.length,'overdraw',shown)
    if(!hidden)checkHere(accounted.size===section.spans.length,'dropped span')
  }
  const load=()=>{for(const p of asks)p.loaded=true}
  const start=section.spans[Math.floor(section.spans.length/2)].a
  frame({x,y:y+radius+1520,z},'far')
  checkHere(asks.length===0,'unneeded far acquisition')
  frame(start,'far')
  checkHere(asks.length===runs.length,'cold queue',asks.length)
  load()
  checkHere(asks.every(p=>p.rank<8.001),'visible segment priority inversion',asks.map(p=>p.rank))
  const stale=asks[0]
  stale.retired=true
  queue.delete(stale.key)
  frame(start,'far')
  load()
  frame(start,'mid')
  load()
  frame(start,'full')
  checkHere(shown.some(k=>k.endsWith('/2')),'missed close upgrade')
  const best=queue.get(shown.find(k=>k.endsWith('/2')))
  if(best){
    queue.delete(best.key);best.retired=true
    frame(start,'full')
    checkHere(!shown.includes(best.key),'stale fine')
    load()
    hidden=true
    frame(start,'full')
    if(runs.length>1){
      // A missing drawing behind the viewer must not hold up the road.
      const rear=queue.get(key(1,1))
      rear.loaded=false
      frame(start,'full')
      checkHere(rear.rank>=17,'offscreen bid ousted near rail')
      hidden=false
      frame(start,'far')
      load()
      frame(start,'full')
    }
    hidden=false
  }
  if(!measure)return

  // Force each transient draw through a relocation. The single permanent
  // drawing remains separate and the worker-visible station list stays put.
  const views=[]
  for(const run of runs){
    const eye=original(run[0].a,run.at(-1).b,.5)
    views.push(eye,run[0].a)
    frame(run[0].a,'full');load()
    frame(eye,'full');load()
  }
  let peakStep=0,peakPart=0,full=0,farMid=0
  const fit=new Map()
  const crown=theme==='ice'?[6.09,2.194]:theme==='badlands'?[6.147,2.121]:[6.146,2.108]
  for(let i=0;i<runs.length;i++)for(const lod of [1,2]){
    const run=runs[i],label=key(i,lod),part=queue.get(label)
    if(!part){checkHere(false,'unavailable model',label);continue}
    const w=new Works(),g=w.g,task=part.make(w)
    let steps=0,from=0
    for(const _ of task){
      const span=run[steps++]
      const n=g.idx.length/3
      peakStep=Math.max(peakStep,n-from)
      from=n
      if(!span)checkHere(false,'overshot step',label)
    }
    checkHere(steps===run.length,'missing step',label)
    const tris=g.idx.length/3
    if(lod===2)full+=tris
    else farMid+=tris
    peakPart=Math.max(peakPart,tris)

    // A direct whole-run draw and a sequence of fabrication steps must
    // produce identical geometry before any position or index packing.
    if(i===Math.floor(runs.length/2)){
      const control=new Works()
      wearing(control,theme,run,origin,lod)
      for(const k of ['pos','norm','idx','finish','tint']){
        const a=control.g[k],b=g[k]
        checkHere(a.length===b.length&&a.every((x,j)=>x===b[j]),'changed '+k,label)
      }
    }
    const bake=prepareWorks(w,false,true)
    let state=bake.next()
    while(!state.done)state=bake.next()
    const output=state.value,{position,indices}=output.data
    uploads++
    checkHere(!output.optical&&position.every(Number.isFinite)&&indices.length===tris*3,'packed buffers',label)
    fit.set(label,{tris,bytes:bufferBytes(output)})
    const ends=[]
    for(const [span,p] of [[run[0],run[0].a],[run.at(-1),run.at(-1).b]]){
      const wanted=new Set()
      for(const sign of [-1,1]){
        const samples=[[6.4,0],[6.4,-.64],[3.28,-9.5]]
        if(!(sign<0&&span.a.opening)&&!radialCut(span.a,sign))samples.push([6.126,1.276],crown)
        for(const [w,h] of samples)wanted.add(format([
          p.x-x-Math.sin(p.tangent)*sign*w,p.y-y+h,p.z-z+Math.cos(p.tangent)*sign*w]))
      }
      ends.push(wanted)
      joins+=wanted.size
    }
    const begin=run[0].a,last=run.at(-1).b
    for(let k=0;k<position.length;k+=3){
      const u=position[k],v=position[k+1],w=position[k+2]
      const d0=(u+x-begin.x)*Math.cos(begin.tangent)+(w+z-begin.z)*Math.sin(begin.tangent)
      const d1=(last.x-x-u)*Math.cos(last.tangent)+(last.z-z-w)*Math.sin(last.tangent)
      if(Math.abs(d0)<.003)ends[0].delete(format([u,v,w]))
      if(Math.abs(d1)<.003)ends[1].delete(format([u,v,w]))
      // A terminal web diaphragm intentionally overlaps 187 mm below
      // the deck. No road, shoulder or rail may overrun either cut.
      if(d0<-.001&&v+y>begin.y-.4||d1<-.001&&v+y>last.y-.4)
        checkHere(false,'overrun',[label,u,v,w,d0,d1])
    }
    if(ends[0].size||ends[1].size)checkHere(false,'open end',[label,...ends])
  }
  measured.set(section,fit)
  let high=0,bytes=0,draws=0,minimum=Infinity
  for(const eye of views){
    frame(eye,'full')
    const active=shown.map(id=>fit.get(id))
    if(active.some(p=>!p)){checkHere(false,'missing measurements',shown);continue}
    const level=active.reduce((n,p)=>n+p.tris,0)
    high=Math.max(high,level)
    bytes=Math.max(bytes,active.reduce((n,p)=>n+p.bytes,0))
    minimum=Math.min(minimum,level)
    draws=Math.max(draws,active.length)
    for(let i=1;i<shown.length;i++)if(shown[i].at(-1)!==shown[i-1].at(-1))pairs++
  }
  checkHere(!measure||runs.length<5||high<full*.72,'weak saving',{high,full})
  console.log(tag,{spans:flat.length,draws,full,farMid,minimum,high,peakPart,peakStep,
    peakMiB:+(bytes/1048576).toFixed(2),savingPct:+(100-100*high/full).toFixed(2)})
}

// Walk four consecutive live sections at high survey speed. Model the
// actual 180-survey expiry and call the project's own idle reserve on
// packed model sizes. Count one 64-float initial instance buffer per key.
// The city-wide reserve deliberately excludes currently used, visible
// and just-acquired assets. Never use 128 MiB as a cap on a visible view.
const measured=new WeakMap()
function residency(chunks,best,theme){
  const loop=chunks.filter(c=>c.lanes===best.lanes),middle=loop.indexOf(best)
  const path=[-1,0,1,2].map(d=>loop[(middle+loop.length+d)%loop.length])
  const stocks=new Map(),map=new Map(),horizon=[],idle=new IdleDrawings()
  const frames=[],runs=path.map(b=>railRuns(b.spans))
  const mib=n=>+(n/1048576).toFixed(2)
  const asset=(p)=>p.bytes+p.data.byteLength
  const verify=(ok,name,why)=>check(ok,theme+' residency '+name,why)
  let tick=0,expired=0,evictions=0,reacquired=0,bakes=0,farFrames=0,mixed=0
  let sparePeak=0,inUsePeak=0,visiblePeak=0,peak=0,loading=false
  const queue=[]
  const yard={
    part(key,make,transient=false){
      if(!map.has(key)){
        if(stocks.has(key))reacquired++
        const p={key,make,count:0,used:0,transient,data:new Float32Array(64),bytes:0}
        if(!transient)p.mesh={}
        map.set(key,p)
      }
      return map.get(key)
    },
    request(p,distance){
      verify(map.get(p.key)===p,'stale request',p.key)
      p.used=tick
      if(!p.mesh)queue.push({p,distance})
      return !!p.mesh
    },
    stand(p){
      verify(map.get(p.key)===p&&!p.disposed&&p.mesh&&!p.count,'draw conflict',p.key)
      p.count+=16
      p.used=tick
    },
    visible(){return true}
  }
  const draw=path.map((b,i)=>railBatch(yard,theme,b,i+2,horizon))
  const install=p=>{
    if(!stocks.has(p.key)){
      const index=Number(p.key.match(/^Orbital (\d+)\./)[1])-2
      const known=measured.get(path[index])?.get(p.key)
      if(known)stocks.set(p.key,known.bytes)
      else{
        const w=new Works()
        for(const _ of p.make(w)){}
        const upload=prepareWorks(w,false,true)
        let out=upload.next()
        while(!out.done)out=upload.next()
        stocks.set(p.key,bufferBytes(out.value))
        bakes++
      }
    }
    p.bytes=stocks.get(p.key)
    p.mesh={dispose(){
      verify(!p.disposed,'duplicate dispose',p.key)
      p.disposed=true
      if(loading)evictions++
      else expired++
    }}
  }
  function step(eye,quota=3){
    tick++
    queue.length=0
    for(const p of map.values()){
      p.count=0
      if(p.transient&&tick-p.used>180){
        p.mesh?.dispose(false,false)
        map.delete(p.key)
      }
    }
    for(const [i,b] of path.entries()){
      draw[i](eye,Math.hypot(b.x-eye.x,b.y-eye.y,b.z-eye.z)-b.radius)
      const base='Orbital '+(i+2),far=map.get(base+'/0').count>0
      let fine=0
      for(let j=0;j<runs[i].length;j++){
        const a=!!map.get(base+'.'+j+'/1')?.count,h=!!map.get(base+'.'+j+'/2')?.count
        verify(+far + +a + +h===1,'gap or overlap',[tick,base,j])
        if(h)fine++
      }
      if(far)farFrames++
      if(fine&&fine<runs[i].length)mixed++
    }
    for(const p of map.values())if(p.mesh&&!p.count)idle.consider(p,tick)
    loading=true
    idle.release(map)
    loading=false
    let spare=0,active=0,drawn=0,total=0
    for(const p of map.values())if(p.transient&&p.mesh){
      verify(!p.disposed,'dead resident',p.key)
      total+=asset(p)
      if(p.count)drawn+=asset(p)
      if(p.used===tick)active+=asset(p)
      if(!p.count&&tick-p.used>8)spare+=asset(p)
    }
    verify(spare<=128*1048576,'unused reserve',[tick,mib(spare)])
    sparePeak=Math.max(spare,sparePeak)
    inUsePeak=Math.max(active,inUsePeak)
    visiblePeak=Math.max(drawn,visiblePeak)
    peak=Math.max(total,peak)
    queue.sort((a,b)=>a.distance-b.distance)
    for(let i=0;i<Math.min(quota,queue.length);i++)install(queue[i].p)
  }
  let next=0
  for(const batch of path)for(const {a,b} of batch.spans){
    for(;next<a.length;next+=68)frames.push(original(a,b,next/a.length))
    next-=a.length
  }
  for(let i=0;i<12;i++)step(frames[0])
  for(const eye of frames)step(eye)
  const outside={x:0,y:60000,z:0}
  for(let i=0;i<10;i++)step(outside)
  for(const eye of frames.reverse())step(eye)
  for(let i=0;i<182;i++)step(outside)
  verify(horizon.length===4&&map.size===4&&horizon.every(m=>m===map.get(m.key)),'expiry',map.size)
  verify(mixed>0&&evictions>0&&reacquired>0,'no pressure',{mixed,evictions,reacquired})
  console.log(theme,'residency',{ticks:tick,bakes,evictions,reacquired,expired,farFrames,mixed,
    visibleMiB:mib(visiblePeak),requestedMiB:mib(inUsePeak),idleMiB:mib(sparePeak),residentMiB:mib(peak)})
}

function survey(loops,theme,tag,measure){
  layouts++
  for(const route of loops)braking(route.marks,route.length,deflections(route).map(r=>r.start))
  const chunks=sections(loops)
  const score=b=>b.spans.reduce((n,s)=>n+Math.min(s.a.length,120)+(s.a.junction?11:0)+(s.web?6:0),0)
  const best=chunks.reduce((a,b)=>score(b)>score(a)?b:a)
  for(const [i,batch] of chunks.entries())prove(batch,theme,tag+'/'+i,measure&&batch===best)
  if(measure)residency(chunks,best,theme)
  console.log(tag,'sections',chunks.length)
}

const paths=process.argv.slice(2)
for(const path of paths){
  const data=JSON.parse(readFileSync(path,'utf8')),city=streetPlan(data.capital??data)
  const {loops}=orbits(city)
  radialGates(city,loops)
  const theme=['alpine','badlands','ice'][city.gate[6]]
  survey(loops,theme,theme+(path.endsWith('live.json')?'-live':'-sample'),path.endsWith('live.json')||!paths.some(p=>p.endsWith('live.json')))
}
if(!paths.length){
  const marks=Array.from({length:25},(_,i)=>({x:104*i,z:0,y:0,length:104,dx:1,dz:0,tangent:0,station:i*104}))
  const spans=marks.slice(0,-1).map((a,i)=>({a,b:marks[i+1]}))
  for(const theme of (process.env.THEMES??'alpine').split(','))
    prove({x:1248,y:0,z:0,radius:1269,spans},theme,theme,true)
}
check(uploads>0&&pairs>0,'no measured transitions',{uploads,pairs})
console.log('layouts',layouts,'groups',groups,'frames',frames,'uploads',uploads,'cut vertices',joins,'mixed seams',pairs,'flagged',errors.size)
if(errors.size&&process.env.STRICT!=='0')process.exitCode=1
