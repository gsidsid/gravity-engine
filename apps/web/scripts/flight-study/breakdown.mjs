// node scripts/flight-study/breakdown.mjs DIRECTORY [DIRECTORY ...]
// Use instrumented pages only for work counts, waits and timer queries.
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

const sum=a=>a.reduce((s,v)=>s+v,0)
const round=x=>Math.round(1000*x)/1000
const mean=a=>a.length?round(sum(a)/a.length):null
function describe(a){
  const sorted=a.filter(Number.isFinite).sort((x,y)=>x-y)
  if(!sorted.length)return null
  const q=p=>round(sorted[Math.ceil(sorted.length*p)-1])
  return {n:sorted.length,mean:mean(sorted),median:q(.5),p95:q(.95),max:q(1)}
}

export function breakdown(dir){
  const json=file=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'))
  const {timer,gpu,disjoint,frames,programs,events,long}=json('trace')
  const failures=json('failures')
  if(!frames?.length||!programs?.length||failures.length)throw Error('Missing or failed profile '+dir+' '+failures.slice(0,2))
  const info=p=>({id:p.id,variant:p.shaders[1]?.variant,name:p.shaders[1]?.name,
    vertex:p.shaders[0]?.length,fragment:p.shaders[1]?.length})
  function work(list){
    const programsUsed=new Map()
    if(!list.length)return null
    const all=list.map(({draws})=>{
      const total=[0,0,0]
      for(const [id,values] of Object.entries(draws)){
        let count=programsUsed.get(+id)
        if(!count)programsUsed.set(+id,count=[0,0,0])
        for(let k=0;k<3;k++){
          total[k]+=values[k]
          count[k]+=values[k]
        }
      }
      return total
    })
    const out={draws:describe(all.map(a=>a[0])),verticesOrIndices:describe(all.map(a=>a[1])),
      instances:describe(all.map(a=>a[2])),newBufferBytes:sum(list.map(f=>f.buffers)),
      bufferWriteBytes:sum(list.map(f=>f.sub)),newBufferPerFrame:describe(list.map(f=>f.buffers)),
      updatedPerFrame:describe(list.map(f=>f.sub)),meshes:describe(list.map(f=>f.meshes)),
      evaluate:describe(list.map(f=>f.AfterActiveMeshesEvaluation-f.BeforeActiveMeshesEvaluation)),
      draw:describe(list.map(f=>f.AfterDrawPhase-f.BeforeDrawPhase)),scene:describe(list.map(f=>f.end-f.start))}
    const ids=new Set(list.map(f=>f.i))
    out.gpu={}
    if(timer&&!disjoint)for(const key of new Set(gpu.map(a=>a[1]))){
      out.gpu[key]=describe(gpu.filter(a=>ids.has(a[0])&&a[1]===key&&a[2]>0).map(a=>a[2]))
    }
    out.programs=Array.from(programsUsed,([id,v])=>({...info(programs[id]),calls:round(v[0]/list.length),
      count:round(v[1]/list.length),instances:round(v[2]/list.length)})).sort((a,b)=>b.count-a.count)
    return out
  }
  const report={dir,timer,disjoint,programCount:programs.length,
    contacts:programs.filter(p=>p.shaders.some(s=>s?.variant?.includes('CONTACT_GROUND'))).map(info),
    special:programs.filter(p=>p.shaders.some(s=>s?.variant?.some(k=>k==='DUNE_TILE'||k==='ALPINE_TILE'))).map(info),
    launch:work(frames.filter(f=>!f.ready)),events:events.slice(0,12)}
  for(const mode of ['timed','zoom']){
    if(!existsSync(join(dir,mode+'.json')))continue
    const log=json(mode)
    if(!log.done||log.errors.length)throw Error('Invalid motion '+dir+' '+log.errors.slice(0,2))
    const list=frames.filter(f=>f.mode===mode&&f.index>0)
    if(list.length!==log.steps||list.some((f,i)=>f.index!==i+1))throw Error('Unmatched trace frame count or order '+dir)
    // A few diagnostic hooks run after the flight callback. Verify all
    // timestamps before attributing a draw to a particular view.
    if(list.some((f,i)=>Math.abs(f.time-log.frames[i+1].ms)>100))throw Error('Mismatched trace clock '+dir)
    const begin=log.frames[0].ms, end=log.frames.at(-1).ms
    report[mode]={...work(list),newPrograms:programs.filter(p=>p.link>=begin&&p.link<end).map(info),
      longTasks:long.filter(([ms])=>ms>=begin&&ms<end),
      cpuBefore:describe(list.map((f,i)=>f.start-log.frames[i+1].began)),
      inner:describe(list.map(f=>f.render[0]*f.render[1])),issues:log.issues}
  }
  return report
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('Supply one or more profile directories')
  console.log(JSON.stringify(process.argv.slice(2).map(breakdown),null,2))
}
