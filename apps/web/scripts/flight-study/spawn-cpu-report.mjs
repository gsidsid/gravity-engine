// Attribute samples on the native browser input clock. None of these
// counts includes worker CPU or GPU execution. V8 can sample a caller
// blocked in native code, so report sample counts rather than CPU ms.
import {SourceMap} from 'node:module'
import {existsSync,readFileSync} from 'node:fs'
import {join,basename} from 'node:path'

const inc=(map,key,n=1)=>map.set(key,(map.get(key)??0)+n)
const rank=(map,n=20)=>[...map].sort((a,b)=>b[1]-a[1]).slice(0,n)
const assert=(ok,message)=>{if(!ok)throw Error(message)}

// Trust only the served fixture's JS assets, never paths named by maps.
// V8 and node:module use zero-based coordinates. Reports are one-based.
export function assetReader(build,origin){
  const cache=new Map()
  return ({url,lineNumber,columnNumber})=>{
    if(!url?.startsWith(origin+'/assets/')||lineNumber<0||columnNumber<0)return
    const name=url.slice((origin+'/assets/').length)
    if(!/^[\w.-]+\.js$/.test(name))return
    const path=join(build,'assets',name)
    if(!cache.has(name)){
      const lines=readFileSync(path,'utf8').split('\n')
      const map=existsSync(path+'.map')?new SourceMap(JSON.parse(readFileSync(path+'.map','utf8'))):null
      cache.set(name,{lines,map})
    }
    const {lines,map}=cache.get(name),line=lines[lineNumber]
    assert(line!=null&&columnNumber<=line.length,'Missing generated source for '+name)
    const generated=name+':'+(lineNumber+1)+':'+(columnNumber+1)
    const excerpt=line.slice(Math.max(0,columnNumber-25),columnNumber+140)
    const loc=map?.findEntry(lineNumber,columnNumber)
    if(loc?.originalSource&&loc.generatedLine===lineNumber){
      const file=loc.originalSource.replaceAll('\\','/').replace(/^.*\/node_modules\//,'')
        .replace(/^.*\/(src\/sandbox\/|src\/sandbox\.tsx)/,'$1').replace(/^(\.\.\/)+/,'')
      return {generated,excerpt,file,original:file+':'+(loc.originalLine+1)+':'+(loc.originalColumn+1),
        name:loc.name||undefined}
    }
    return {generated,excerpt,file:name}
  }
}

export function nativeWindows(log){
  const frames=log.frames.filter(f=>f.ms<=log.start+log.duration)
  assert(log.mode==='spawn-cost'&&!log.errors.length&&log.wall&&frames.length&&
    frames.length===log.cost.active.count,'No complete native cost interval')
  let prev=log.start
  const windows=[]
  for(const [index,f] of frames.entries()){
    const c=f.cut
    assert(c&&Math.abs(c.chartMs-(c.chartEnd-c.chartStart))<.001,'Missing chart timestamps')
    for(const [phase,end] of [['outside',c.entered],['prepare',c.chartStart],['chart',c.chartEnd],
      ['prepare',c.began],['scene',c.ended],['after',f.ms]]){
      assert(Number.isFinite(end)&&prev<=end,'Bad '+phase+' boundary at '+index)
      if(end>prev)windows.push({phase,start:prev,end,index})
      prev=end
    }
  }
  return {start:log.start,end:prev,frames:frames.length,windows}
}

// Optional trace. Identify the page via two performance marks *and*
// renderer main thread metadata. Never pool concurrent renderer tasks.
export function taskReport(events,clock,flight){
  const names=['flight-cpu-start','flight-cpu-stop']
  const [a,b]=names.map(name=>{
    const matches=events.filter(e=>e.name===name)
    assert(matches.length===1,'Missing or duplicate marker '+name)
    return matches[0]
  })
  const own=e=>a.pid===e.pid&&a.tid===e.tid
  const origin=clock.before.NavigationStart*1e6
  assert(own(b)&&events.some(e=>own(e)&&e.name==='thread_name'&&e.thread==='CrRendererMain'),
    'Marks are not on the same renderer main thread')
  assert(Math.abs((a.ts-origin)/1000-clock.start)<2&&Math.abs((b.ts-origin)/1000-clock.stop)<2,
    'Trace/DOM clock mismatch')
  const all=events.filter(e=>own(e)&&e.dur>0&&/^(?:ThreadControllerImpl::)?RunTask$/.test(e.name))
  const count=new Map()
  for(const e of all)inc(count,e.name)
  const name=rank(count,1)[0]?.[0]
  const tasks=all.filter(e=>e.name===name&&e.ts+e.dur>origin+flight.start*1000&&e.ts<origin+flight.end*1000)
    .sort((x,y)=>x.ts-y.ts)
  assert(tasks.length>=flight.frames,'No usable main-thread task stream')
  let previous=flight.start,cpuMs=0,whole=0
  const spans=[]
  for(const t of tasks){
    const from=(t.ts-origin)/1000,to=from+t.dur/1000
    const start=Math.max(flight.start,from),end=Math.min(flight.end,to)
    assert(start>=previous-.002&&end>start,'Overlapping renderer task records')
    previous=end
    if(t.tdur>=0&&from>=flight.start&&to<=flight.end){cpuMs+=t.tdur/1000;whole++}
    spans.push({start,end})
  }
  const byPhase={}
  let i=0
  for(const {phase,start,end} of flight.windows){
    const group=byPhase[phase]??={insideMs:0,outsideMs:0}
    while(i<spans.length&&spans[i].end<=start)i++
    let time=0
    for(let j=i;j<spans.length&&spans[j].start<end;j++)
      time+=Math.min(end,spans[j].end)-Math.max(start,spans[j].start)
    group.insideMs+=time
    group.outsideMs+=end-start-time
  }
  return {pid:a.pid,tid:a.tid,name,tasks:tasks.length,wholeWithTicks:whole,cpuMs:whole?cpuMs:null,byPhase}
}

export function spawnProfile(log,profile,clock,read,events){
  const flight=nativeWindows(log)
  const {start,end,frames,windows}=flight,{before,after}=clock
  const origin=before.NavigationStart*1e6
  assert(clock.target==='page'&&origin>0&&before.NavigationStart===after.NavigationStart&&
    (before.Timestamp-before.NavigationStart)*1000<=clock.start+1&&
    (after.Timestamp-after.NavigationStart)*1000>=clock.stop-1&&
    clock.start<=start&&clock.stop>=end&&profile.startTime<=origin+start*1000&&
    profile.endTime>=origin+end*1000&&profile.endTime-after.Timestamp*1e6<5e6,
    'Wrong profiler target or clock')
  const {samples,timeDeltas,nodes}=profile
  assert(samples.length===timeDeltas.length,'Incomplete profile')
  const metrics={}
  for(const k of ['ThreadTime','TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration']){
    if(Number.isFinite(after[k]-before[k]))metrics[k]=(after[k]-before[k])*1000
  }
  const records=new Map(nodes.map(n=>[n.id,n.callFrame])),parent=new Map()
  for(const n of nodes)for(const c of n.children??[])parent.set(c,n.id)
  const info=new Map(),locations={},stacks=new Map()
  function describe(id){
    if(info.has(id))return info.get(id)
    const f=records.get(id)
    assert(f,'Unknown V8 node')
    const fn=f.functionName||'<anonymous>',src=read(f)
    const type=fn==='(idle)'?'idle':fn==='(garbage collector)'?'gc':
      ['(program)','(root)'].includes(fn)?'program':src?.file?.endsWith('.fixture')?'fixture':
      src?'script':!f.url&&f.lineNumber>=0?'injected':f.url?.startsWith('wasm:')?'wasm':'other'
    const generated=src?.generated??[(f.url&&basename(f.url).slice(0,60))||'#'+f.scriptId,f.lineNumber+1,f.columnNumber+1].join(':')
    const key=(src?.name||fn).slice(0,72)+' '+(src?.original??generated)
    const item={key,type,file:src?.file??type,mapped:!!src?.original}
    if(src)locations[key]={...src,function:fn}
    info.set(id,item)
    return item
  }
  function stack(id){
    if(stacks.has(id))return stacks.get(id)
    const chain=[]
    for(let n=id;n;n=parent.get(n)){
      assert(chain.length<=nodes.length,'Invalid V8 parent graph')
      const f=describe(n)
      if(!['idle','program','gc'].includes(f.type))chain.push(f.key)
    }
    const entry={self:describe(id),chain:[...new Set(chain)]}
    stacks.set(id,entry)
    return entry
  }
  const bucket=()=>({wallMs:0,samples:0,script:0,mapped:0,classes:new Map(),self:new Map(),
    inclusive:new Map(),files:new Map(),paths:new Map()})
  const groups={all:bucket()}
  for(const w of windows){
    const g=groups[w.phase]??=bucket()
    g.wallMs+=w.end-w.start
    groups.all.wallMs+=w.end-w.start
  }
  let us=profile.startTime-origin
  // V8 can interleave a few samples out of order. Keep the true sample
  // timestamps and never spread a single stack across a scheduling stall.
  const marks=samples.map((id,j)=>({id,t:(us+=timeDeltas[j])/1000}))
    .filter(m=>m.t>=start&&m.t<end).sort((a,b)=>a.t-b.t)
  let k=0,prev=start,longest=0
  for(const {id,t} of marks){
    while(windows[k].end<=t)k++
    longest=Math.max(longest,t-prev)
    prev=t
    const {self,chain}=stack(id)
    for(const g of [groups.all,groups[windows[k].phase]]){
      g.samples++
      inc(g.classes,self.type)
      if(self.type!=='script')continue
      g.script++
      if(self.mapped)g.mapped++
      inc(g.files,self.file)
      inc(g.self,self.key)
      for(const label of chain)inc(g.inclusive,label)
      inc(g.paths,chain.slice(0,5).join(' ← '))
    }
  }
  assert(marks.length>=100&&groups.all.script>0,'No useful page script samples')
  for(const g of Object.values(groups)){
    g.wallMsPerFrame=g.wallMs/frames
    g.classes=Object.fromEntries(g.classes)
    g.files=rank(g.files)
    g.self=rank(g.self,35)
    g.inclusive=rank(g.inclusive,35)
    g.paths=rank(g.paths,12)
  }
  const tasks=events?taskReport(events,clock,flight):undefined
  return {start,end,frames,profileWindowMs:(after.Timestamp-before.Timestamp)*1000,metrics,
    maxUnsampledMs:Math.max(longest,end-prev),groups,tasks,locations,
    scope:'Page V8 samples within completed callback intervals. Prepare excludes chart. Idle, program, GC and injected self frames excluded from script ranks. Inclusive counts overlap. Short stacks are leaf first. No worker or GPU time. V8 can sample native waits under JS callers. CDP metrics cover a slightly wider interval around the inputs. Trace task wall times include waits. Thread ticks count only fully contained tasks that provided them.'}
}
