// Node 24 from apps/web. One instrumented profile.mjs --families directory.
// Sum contiguous query spans per frame before aggregation. Compare frame,
// coarse, target, and family totals to expose timer-boundary perturbation.
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {routeSummary} from './route.mjs'

const round=n=>Math.round(n*1000)/1000
function stats(list){
  if(!list.length)return null
  assert(list.every(n=>Number.isFinite(n)&&n>=0),'Missing or invalid samples')
  const s=[...list].sort((a,b)=>a-b),p=k=>round(s[Math.ceil(k*s.length)-1])
  return {n:s.length,mean:round(s.reduce((a,b)=>a+b)/s.length),p50:p(.5),p95:p(.95),max:p(1)}
}
const sum=list=>list.reduce((a,b)=>a+b,0)
const late=['lighting','shade','resolve','post']
export function group(rows,queries){
  const ids=new Map(rows.map(r=>[r.i,r]))
  assert.equal(ids.size,rows.length)
  const times=new Map()
  for(const [i,k,v] of queries){
    if(!ids.has(i))continue
    assert(Number.isFinite(v)&&v>=0,'Invalid timer result')
    if(!times.has(i))times.set(i,new Map())
    const t=times.get(i)
    t.set(k,(t.get(k)||0)+v)
  }
  return rows.map(r=>{
    const table=times.get(r.i)
    assert(table?.size,'Missing frame '+r.i)
    const total=sum([...table.values()])
    assert(total>0&&Number.isFinite(total),'Empty timer '+r.i)
    const view={},parts={}
    const all=Object.entries(r.groups)
    const submitted=all.reduce((s,[,r])=>s+r[1],0)
    assert(submitted>0,'Missing grouped submissions '+r.i)
    for(const [key,n] of table){
      if(key==='frame'||late.includes(key))continue
      const target=key.split('/')[0]
      view[target]=(view[target]||0)+n
      parts[key]=n
    }
    if(r.scheme==='frame')assert(table.size===1&&table.has('frame'))
    else{
      assert(!table.has('frame')&&late.every(k=>table.has(k)),'Missing late pass '+r.i)
      if(r.scheme==='target'||r.scheme==='family'){
        for(const [key] of all)assert(table.has(r.scheme==='target'?key.split('/')[0]:key),'Missing draw time '+r.i+' '+key)
      }
    }
    return {i:r.index,scheme:r.scheme,total,capture:all.some(([k])=>k.startsWith('cube/')),
      early:sum(Object.values(view)),view,parts,groups:r.groups,submitted}
  })
}
export function aggregate(frames){
  const report={}
  for(const scheme of ['frame','geometry','target','family']){
    const f=frames.filter(r=>r.scheme===scheme)
    if(!f.length)continue
    const m=report[scheme]={total:stats(f.map(r=>r.total))}
    if(scheme==='frame')continue
    m.early=stats(f.map(r=>r.early))
    m.noCube=stats(f.filter(r=>!r.capture).map(r=>r.early))
    m.withCube=stats(f.filter(r=>r.capture).map(r=>r.early))
    if(scheme==='geometry')continue
    m.parts={}
    for(const key of new Set(f.flatMap(r=>Object.keys(r.parts)))){
      const seen=f.filter(r=>r.parts[key]!=null),v=seen.map(r=>r.parts[key])
      m.parts[key]={whenDrawn:stats(v),amortizedMs:round(sum(v)/f.length),
        meanSubmitted:round(sum(f.map(r=>sum(Object.entries(r.groups)
          .filter(([k])=>k===key||k.startsWith(key+'/')).map(([,g])=>g[1]))))/f.length)}
    }
    m.parts=Object.fromEntries(Object.entries(m.parts).sort((a,b)=>b[1].amortizedMs-a[1].amortizedMs))
  }
  return report
}
export function cost(dir){
  const read=k=>JSON.parse(readFileSync(join(dir,k+'.json'),'utf8'))
  const trace=read('trace'),host=read('host')
  assert(host.values.families&&trace.timer&&trace.byFamily&&!trace.pending&&!trace.disjoint&&trace.gpu.length)
  assert.deepEqual(read('failures'),[])
  const result={host,programs:trace.programs.filter(p=>p.labels),modes:{},diagnostic:true}
  for(const mode of (host.values.modes||'timed,zoom').split(',')){
    const log=read(mode)
    assert.deepEqual(log.errors,[])
    routeSummary(log)
    assert.deepEqual(log.errors,[])
    const rows=trace.frames.filter(f=>f.mode===mode&&f.index>0&&f.scheme)
    assert.equal(rows.length,log.steps,'Mismatched route length')
    assert(rows.every((r,j)=>r.index===j+1&&Math.abs(r.time-log.frames[j+1].ms)<100),'Mismatched route clock')
    const frames=group(rows,trace.gpu)
    result.modes[mode]={gpu:log.gpu,issues:log.issues,summary:aggregate(frames),frames}
  }
  return result
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const result=cost(process.argv[2])
  if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(result))
  for(const [mode,{gpu,issues,summary:s}] of Object.entries(result.modes)){
    console.log(mode,gpu,issues)
    console.log('Total times',Object.entries(s).map(([k,v])=>[k,v.total.mean,v.total.p50,v.noCube?.p50,v.withCube?.p50]))
    for(const name of ['target','family']){
      if(!s[name])continue
      console.log(name,Object.entries(s[name].parts).slice(0,15).map(([k,x])=>k+' '+x.amortizedMs+' / '+x.whenDrawn.p50+' ('+x.whenDrawn.n+' samples)').join(', '))
    }
  }
}
