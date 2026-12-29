// Cold-launch diagnostic. Match programs by vertex role, not by fragment
// text. A shared source intentionally removes the two fragment flags.
import {readFileSync,writeFileSync} from 'node:fs'
import {join,basename} from 'node:path'
import {pathToFileURL} from 'node:url'

export function launch(marks,arm){
  const last=marks.find(m=>['ready','lost','failed'].includes(m.kind))
  const q=marks.findLast(m=>m.kind==='joint')?.report
  const issues=[]
  if(!last)issues.push('no terminal event')
  if(!q||q.arm!==arm||q.errors?.length!==0||q.contact!==1||q.tile!==1||
      q.compiles!==(arm==='shared'?1:2)||q.skipped!==(arm==='shared'?1:0)||
      q.attachments?.length!==2||q.attachments[0].kind!=='contact'||q.attachments[0].reused||
      q.attachments[1].kind!=='tile'||q.attachments[1].reused!==(arm==='shared'))
    issues.push('both programs were not verified')
  const stages={}
  const gates=marks.filter(m=>m.kind==='retired').map(m=>m.item)
  const seen=new Set()
  for(const m of marks){
    if(m.kind!=='first'||m.row?.count<=0||!['cube','mrt'].includes(m.row?.target))continue
    const vertex=m.program?.shaders?.find(s=>s.name.startsWith('vertex:'))
    const flags=vertex?.flags??[]
    if(!flags.includes('GLOBE')||flags.some(x=>/_TILE$|PRIME_CONTACT|CUT/.test(x)))continue
    const role=flags.includes('CONTACT_GROUND')?'contact':flags.includes('TILED')?'tile':null
    if(!role)continue
    const key=role+'-'+m.row.target
    if(stages[key])continue
    const gate=gates.find(g=>g.op>=m.row.op&&g.ms>=m.row.ms&&g.completed>=g.ms)
    if(!gate)continue
    if(seen.has(gate.op))issues.push('first uses share a gate')
    seen.add(gate.op)
    stages[key]={op:m.row.op,program:m.row.program,frame:m.row.frame,through:gate.op,
      drawToObservedMs:gate.completed-m.row.ms,waitMs:gate.completed-gate.ms}
  }
  for(const role of ['contact','tile']){
    const a=stages[role+'-mrt'],b=stages[role+'-cube']
    if(!a||!b||a.program!==b.program)issues.push('missing or mismatched '+role+' target')
  }
  return {arm,terminal:last?.kind??'missing',ageMs:last?.ms,stages,issues,shader:q,
    sumWaitMs:issues.length||last?.kind!=='ready'?null:Object.values(stages).reduce((s,x)=>s+x.waitMs,0)}
}
export function read(folder){
  const pressure=JSON.parse(readFileSync(join(folder,'pressure.json'),'utf8'))
  return pressure.runs.map(r=>{
    const dir=join(folder,r.arm)
    const marks=readFileSync(join(dir,'marks.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x))
    const v=launch(marks,r.arm.split('-').at(-1))
    if(v.terminal!==r.status||r.errors?.length||r.events?.length){
      v.issues.push('launch or watchdog failure')
      v.sumWaitMs=null
    }
    return {host:basename(folder),label:r.arm,watchdog:r.events?.length??0,preflight:r.preflight,...v}
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [out,...roots]=process.argv.slice(2)
  if(!roots.length)throw Error('Expected NEW.json REPORTS_JOB...')
  const rows=roots.flatMap(read)
  writeFileSync(out,JSON.stringify({scope:'Elapsed time from enclosing fence to observed retirement. Counts all outstanding work. No isolated shader cost.',rows},null,2),{flag:'wx'})
  const s=x=>Number.isFinite(x)?(x/1000).toFixed(2):'-'
  for(const r of rows)console.log(r.label,r.terminal,s(r.ageMs),...['contact-mrt','contact-cube','tile-mrt','tile-cube'].map(k=>s(r.stages[k]?.waitMs)),s(r.sumWaitMs),r.issues.join(', '))
}
