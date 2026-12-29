// Run AFTER Chrome has closed. No timings from diagnostic or photographed runs.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const read=(root,key)=>JSON.parse(readFileSync(join(root,key+'.json'),'utf8'))
const hist=arr=>arr.reduce((a,v)=>(a[v]=(a[v]||0)+1,a),{})
const total=x=>x.reduce((a,b)=>a+b,0)
const round=x=>Math.round(100*x)/100
const average=x=>round(total(x)/x.length)
export function summarize(c){
  const f=c.frames, first=f[0],last=f.at(-1), sample=f.slice(1)
  const n=sample.length, elapsed=last.ms-first.ms
  if(!n||!(elapsed>0)||sample.some((x,i)=>!(x.dt>0&&x.ms>f[i].ms&&Math.abs(x.ms-f[i].ms-x.dt)<.01)))throw Error('Bad clock')
  const dt=sample.map(x=>x.dt).sort((a,b)=>a-b)
  const counts=hist(sample.map(x=>x.lab?.frame??'direct'))
  const fresh=(counts.direct??0)+(counts.full??0), panels=f.filter(x=>x.ready===false).length
  const group=key=>hist(sample.map(x=>x.lab?.[key]??'-'))
  const result={id:c.id,frames:n,seconds:round(elapsed/1000),fps:round(n*1000/elapsed),fresh:round(fresh*1000/elapsed),
    meanMs:round(elapsed/n),p95:round(dt[Math.ceil(.95*n)-1]),max:round(dt.at(-1)),over50:dt.filter(t=>t>50).length,
    inPage:average(sample.map(x=>x.cpu)),calls:average(sample.map(x=>x.calls)),warmReady:c.warm.ready,partial:panels,
    actual:counts,light:group('light'),retained:group('retained'),reprojection:group('mode'),reason:group('reason'),flight:group('flight'),direct:group('direct'),optics:group('optics'),
    range:[Math.min(...f.map(x=>x.range)),Math.max(...f.map(x=>x.range))],
    output:hist(sample.map(x=>x.output.join('x'))),inner:hist(sample.map(x=>x.render.join('x'))),camera:c.camera}
  result.stride=hist(sample.map(x=>x.lab?.stride||'none'))
  result.probe=hist(sample.map(x=>x.lab?.probe||'none'))
  const probe=sample.filter(x=>x.lab?.probeDraws).map(x=>x.lab.probeDraws)
  if(probe.length)result.reflections=Object.fromEntries(Object.keys(probe[0]).filter(k=>Number.isFinite(probe[0][k])).map(k=>[k,average(probe.map(x=>x[k]))]))
  result.vault=hist(sample.map(x=>x.lab?.vault||'none'))
  const stats=sample.filter(x=>x.lab?.stats).map(x=>x.lab.stats)
  if(stats.length)result.retainedWork=Object.fromEntries(Object.keys(stats[0]).filter(k=>Number.isFinite(stats[0][k])).map(k=>[k,average(stats.map(x=>x[k]))]))
  return result
}
export function analyze(root){
  const results=[]
  for(const entry of readdirSync(root).filter(n=>n.match(/-\d+-\d+-[AB]$/))){
    const at=join(root,entry),host=read(at,'host'),run=read(at,'run'),o=host.options
    if(!o.lab||o.lights||o.sentry||o.pairs||o.film||o.screen||o.work||o.profile||o.durations||host.software||!host.headed)throw Error('Timing requires foreground hardware')
    const errors=[...run.issues,...run.errors]
    if(!run.done||run.files.length!==o.schedule.length)errors.push('incomplete')
    const cases=run.files.map(file=>summarize(read(at,file)))
    if(!cases.length)errors.push('missing frames')
    for(const r of cases){
      if(r.frames!==o.steps||r.camera?.errors?.length||r.output[o.width+'x'+o.height]!==r.frames)errors.push('invalid camera or dimensions '+r.id)
      if((o.lab==='light'||o.lab==='all')&&r.light.active!==r.frames)errors.push('inactive lighting '+r.id)
      if(o.lab==='reprojection'&&r.reprojection.active!==r.frames)errors.push('inactive reprojection '+r.id)
      if((o.lab==='retained'||o.lab==='all')&&!r.retainedWork)errors.push('missing retained path '+r.id)
      if(['direct','compat'].includes(o.lab)&&r.direct[o.lab]!==r.frames)errors.push('inactive direct lighting '+r.id)
      if(['raster','raster64','balanced'].includes(o.lab)&&r.flight.raster!==r.frames)errors.push('inactive raster lighting '+r.id)
      if(/^stride|^weave|^restore|^sprint/.test(o.lab)&&r.stride[o.lab]!==r.frames)errors.push('inactive scale '+r.id)
      if(/^(probe|runner|sprint.*)$/.test(o.lab)&&!r.reflections)errors.push('no reflection counters '+r.id)
      if(r.actual.none)errors.push('empty presentation '+r.id)
    }
    results.push({entry,lab:o.lab,device:run.device,host:{cpu:host.cpu,cores:host.cpus,ram:host.ram,browser:host.browser,os:host.release},
      ready:run.ready,build:host.buildId,errors,cases})
  }
  if(!results.length)throw Error('No recordings')
  return results
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=process.argv[2], rows=analyze(root)
  writeFileSync(join(root,'summary.json'),JSON.stringify(rows,null,2))
  for(const r of rows){
    console.log(r.lab,r.host,r.device,r.errors)
    console.table(r.cases.map(c=>({id:c.id,fps:c.fps,fresh:c.fresh,p95:c.p95,miss:c.partial,slow:c.over50,calls:c.calls})))
    if(r.errors.length)process.exitCode=1
  }
}
