// Compare the ordered records and clip positions of potentially visible
// Branch layers instances. No approximate tolerance or pixel claims.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { matchRoutes } from './route.mjs'

const [base,trial]=process.argv.slice(2)
if(!trial)throw Error('Use forest-match.mjs BASE TRIAL')
const read=(folder,name)=>JSON.parse(readFileSync(join(folder,name+'.json'),'utf8'))
const [a,b]=[base,trial].map(dir=>({...read(dir,'summary'),...read(dir,'forest')}))
const pairs=[],errors=[...a.failures,...b.failures,...a.errors,...b.errors]
const modes=Object.keys(a.summary)
if(!modes.length||modes.join()!==Object.keys(b.summary).join()||!Number.isInteger(a.sample)||a.sample<1||a.sample!==b.sample)
  throw Error('Different or missing samples')
function cards(trace,mode,index){
  const rows=trace.rows.filter(r=>r.mode===mode&&r.index===index&&r.kind==='Branch layers')
  return rows.length===1?rows[0]:null
}
for(const mode of modes){
  const x=read(base,mode),y=read(trial,mode)
  errors.push(...matchRoutes(x,y))
  let live=0
  for(let i=a.sample;i<=x.steps;i+=a.sample){
    const p=cards(a,mode,i),q=cards(b,mode,i)
    // At full zoom out a branch card can legitimately be absent from
    // every pixel. Require agreement on emptiness and at least one live
    // sample in each mode, plus recorded work even on an empty view.
    if(!p||!q||p.quads!==3||q.quads!==3||
        [p,q].some(r=>!Number.isInteger(r.copies)||r.copies<1||!Number.isInteger(r.empty)||r.empty<0||r.copies<r.empty)||
        !/^[a-f0-9]{64}$/.test(p.keptHash??'')||!/^[a-f0-9]{64}$/.test(q.keptHash??'')){
      errors.push('Missing or empty branch sample at '+mode+' '+i)
      continue
    }
    const same=p.keptHash===q.keptHash&&p.copies-p.empty===q.copies-q.empty
    if(same&&p.copies>p.empty)live++
    const phase=x.frames[i]?.phase===y.frames[i]?.phase
    pairs.push({mode,index:i,base:p.copies,trial:q.copies,baseKept:p.copies-p.empty,trialKept:q.copies-q.empty,phase,same})
    if(!same||!phase)errors.push('Different retained records, positions or temporal phase at '+mode+' '+i)
  }
  if(!live)errors.push('No live branch evidence for '+mode)
}
console.table(pairs)
if(!pairs.length||errors.length){console.error(errors);process.exitCode=1}
