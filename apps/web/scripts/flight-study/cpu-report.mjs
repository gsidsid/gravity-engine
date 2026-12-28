// Cross-check monotonic browser timestamps against the V8 profiler.
// Samples describe JS ownership of time, not GPU execution or display FPS.
// node scripts/flight-study/cpu-report.mjs PROFILE_DIR BUILT_TRIAL
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {pathToFileURL} from 'node:url'
const add=(map,key,value=1)=>{map[key]=(map[key]||0)+value}
function top(map,n){return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,n)}
function average(a){
  const b=a.slice().sort((x,y)=>x-y)
  return [a.reduce((s,x)=>s+x,0)/a.length,b[Math.floor(b.length/2)],b[Math.ceil(.95*b.length)-1]]
}
export function timeline(profile,clock,log,waits,source=()=>''){
  const rows=waits.frames.filter(r=>r.mode===log.mode&&r.measured&&r.submitted)
  if(!log.timing||log.errors.length||rows.length!==log.steps+1||
    rows.some((f,i)=>f.index!==i||Math.abs(f.at-log.frames[i].ms)>5||
      !(f.began<=f.draw&&f.draw<=f.end&&f.end<=f.at)))
    throw Error('Incomplete phases for '+log.mode)
  const first=rows[0].at,last=rows.at(-1).at
  const table={},counts={},spans={},maxima={}
  for(const [i,r] of rows.entries()){
    if(i===0)continue
    for(const [key,ms] of Object.entries({before:r.draw-r.began,render:r.end-r.draw,after:r.at-r.end,
      between:r.began-rows[i-1].at,total:r.at-rows[i-1].at,waits:r.ms})){
      ;(spans[key]??=[]).push(ms)
    }
    for(const [k,v] of Object.entries(r.calls)){
      add(table,k,v.ms/log.steps)
      add(counts,k,v.n/log.steps)
      maxima[k]=Math.max(maxima[k]||0,v.max)
    }
  }
  const result={n:log.steps,state:waits.state,phases:Object.fromEntries(Object.entries(spans).map(([k,v])=>[k,average(v)])),
    calls:top(table,32).map(([k,ms])=>[k,ms,counts[k],maxima[k]])}
  if(!profile)return result
  if(!clock?.NavigationStart||profile.timeDeltas.length!==profile.samples.length)throw Error('Missing CPU sample clock')
  const offset=clock.NavigationStart*1e6
  if(profile.startTime-offset>first*1000||profile.endTime-offset<last*1000||
    Math.abs(clock.Timestamp-profile.endTime/1e6)>4)throw Error('CPU clock mismatch')
  const nodes=new Map(profile.nodes.map(n=>[n.id,n]))
  const parents=new Map(profile.nodes.flatMap(n=>(n.children||[]).map(id=>[id,n.id])))
  const key=frame=>[frame.functionName.slice(0,70),basename(frame.url).slice(-60),frame.lineNumber,frame.columnNumber].join('|')
  const entries=new Map(),buckets={},self={},inclusive={}
  let time=profile.startTime,i=1,total=0
  for(const [j,id] of profile.samples.entries()){
    time+=profile.timeDeltas[j]
    const t=(time-offset)/1000
    if(t<=first||t>last)continue
    while(i<rows.length-1&&rows[i].at<t)i++
    const r=rows[i]
    const group=t<r.began?'between':t<r.draw?'before':t<r.end?'render':'after'
    total++
    const bucket=buckets[group]??={calls:{},parents:{},samples:0}
    bucket.samples++
    const seen=new Set()
    for(let p=id;p;p=parents.get(p)){
      const f=nodes.get(p)?.callFrame
      if(!f)break
      const label=key(f)
      if(p===id){add(bucket.calls,label);add(self,label)}
      if(!seen.has(label)){add(bucket.parents,label);add(inclusive,label)}
      seen.add(label)
      entries.set(label,f)
    }
  }
  if(total<100)throw Error('Insufficient CPU samples')
  const excerpts={}
  const rank=map=>top(map,40).map(([label,n])=>{
    const frame=entries.get(label)
    if(!(label in excerpts))excerpts[label]=source(frame)
    return [label,n]
  })
  for(const b of Object.values(buckets)){b.calls=rank(b.calls);b.parents=rank(b.parents)}
  return {...result,samples:total,elapsed:last-first,self:rank(self),inclusive:rank(inclusive),buckets,excerpts}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,root,dist]=process.argv
  const read=key=>JSON.parse(readFileSync(join(root,key+'.json'),'utf8'))
  const cpu=existsSync(join(root,'cpu.json'))?read('cpu'):null,clock=cpu?read('clock'):null
  const buffers=new Map()
  const snippet=f=>{
    if(!f?.url||!dist||!/^http:\/\/127\.0\.0\.1:\d+\/assets\/[\w.-]+\.js$/.test(f.url))return ''
    const file=join(dist,'assets',basename(f.url))
    if(!existsSync(file))return ''
    if(!buffers.has(file))buffers.set(file,readFileSync(file,'utf8').split('\n'))
    return buffers.get(file)[f.lineNumber]?.slice(Math.max(0,f.columnNumber-38),f.columnNumber+125)||''
  }
  const waits=read('waits'),out={}
  for(const mode of ['timed','zoom']){
    if(!existsSync(join(root,mode+'.json')))continue
    const r=out[mode]=timeline(cpu,clock,read(mode),waits,snippet)
    console.log(mode,JSON.stringify({phases:r.phases,calls:r.calls.slice(0,4),self:r.self?.slice(0,4)}))
    writeFileSync(join(root,'ownership.json'),JSON.stringify(out))
  }
}
