// Independent admission check for the intervention study. Run from apps/web.
// node scripts/flight-study/cut-report.mjs REPORTS_DIR OUT_DIR
// Preserve incomplete attempts. Only complete blocks with valid paths, an
// actual change, identical output/internal size and surrounding controls
// may enter the table. Forward and reverse outcomes remain distinct.
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compareCuts} from './ablate-results.mjs'
import {routeSummary,matchRoutes} from './route.mjs'

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const read=(dir,file)=>JSON.parse(readFileSync(join(dir,file+'.json'),'utf8'))
const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]
const round=x=>Math.round(10*x)/10
const rowKey=(mode,arm)=>mode+'/'+arm
export function admission(measures){
  const both=measures.length===2&&new Set(measures.map(a=>a.order)).size===2
  if(!both)return 'one order only'
  if(measures.some(r=>!(r.changed>0)))return 'no affected draw'
  if(measures.every(r=>r.low>0&&r.saved>r.noise))return 'faster in both orders'
  if(measures.every(r=>r.high<0&&-r.saved>r.noise))return 'slower in both orders'
  return 'inconclusive'
}
export function ranking(passes){
  const rows=new Map()
  for(const p of passes){
    for(const r of p.rows){
      if(r.arm==='raw'||r.arm==='stock'||!r.controls||!r.changed)continue
      const controls=p.rows.filter(c=>c.mode===r.mode&&c.arm==='stock').map(c=>c.ms)
      const drift=controls.slice(1).map((v,i)=>Math.abs(controls[i]-v))
      if(!drift.length)continue
      const k=rowKey(r.mode,r.arm)
      if(!rows.has(k))rows.set(k,{mode:r.mode,arm:r.arm,orders:[]})
      rows.get(k).orders.push({...r,order:p.order,noise:median(drift)})
    }
  }
  return [...rows.values()].map(row=>{
    const status=admission(row.orders)
    return {...row,status,lower:Math.min(...row.orders.map(x=>x.low)),
      higher:Math.max(...row.orders.map(x=>x.high))}
  }).sort((a,b)=>a.mode.localeCompare(b.mode)||b.lower-a.lower)
}

function block(path,order){
  const dir=join(path,order)
  const host=read(dir,'host')
  const keys=host.modes.flatMap(()=>host.arms)
  const logs=keys.map((_,i)=>read(dir,'pass-'+i))
  const errors=[]
  for(const l of logs){
    if(!l.done||l.errors?.length||!l.timing){errors.push('pass '+l.sequence+' '+(l.errors?.[0]||'incomplete'));continue}
    const timing=structuredClone(l.timing)
    routeSummary(l)
    if(!same(l.timing,timing)||l.frames.some(f=>!same(f.render,[1280,720])||!same(f.output,[1280,720]))||
       !l.settle||l.speed!==160||l.steps!==60||l.rate!==15||
       !/Apple Paravirtual/i.test(l.gpu)||host.cores!==3||!host.cpu.includes('M1')||host.ram!==7*2**30||
       l.frames.some((f,i)=>[0,5,10,11,14,15].some(k=>Math.abs(f.projection[k]-logs.find(v=>l.mode===v.mode).frames[i].projection[k])>1e-5)))
      errors.push('pass '+l.sequence+' bad clock, projections or host')
  }
  if(errors.length)return {order,rows:[],errors:errors.slice(0,2),rejected:errors.length}
  const trace=read(dir,'trace')
  const result=compareCuts(logs,keys,trace)
  const negative=result.errors.filter(e=>e.endsWith('No affected draw'))
  errors.push(...result.errors.filter(e=>!negative.includes(e)))
  const rows=errors.length?[]:result.rows
  const data={order,rows,errors,negative,issues:logs.map((l,i)=>[i,l.issues]).filter(([,s])=>Object.keys(s).length)}
  return {data,logs,host}
}

export function report(dir){
  const attempts=[],ranked=[]
  for(const entry of readdirSync(dir).filter(file=>file.startsWith('reports-cuts-'))){
    const site=entry.slice(13),path=join(dir,entry),valid=[]
    let reference
    for(const order of ['forward','backward']){
      const get=()=>{
        try{return block(path,order)}
        catch(e){return {order,rows:[],errors:[String(e)]}}
      }
      const b=get(),d=b.data??b
      if(!d.errors.length){
        if(!reference)reference=b
        else{
          if(b.host.version!==reference.host.version||!same(b.host.args,reference.host.args)||
            !same(b.host.arms.slice().reverse(),reference.host.arms))d.errors.push('Unmatched orders')
          for(const mode of b.host.modes)d.errors.push(...matchRoutes(reference.logs.find(x=>x.mode===mode),b.logs.find(x=>x.mode===mode)))
        }
      }
      if(!d.errors.length)valid.push(d)
      attempts.push({site,...d})
    }
    for(const r of ranking(valid))ranked.push({site,...r})
  }
  if(!attempts.length)throw Error('No reports found')
  return {attempts,ranked}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,root,out]=process.argv
  if(!existsSync(root)||!out)throw Error('Supply a report directory and output path')
  const data=report(root)
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'diagnostics.json'),JSON.stringify(data))
  const lines=['# Intervention evidence','',
    'Positive numbers are milliseconds saved by intentionally breaking the image. Negative numbers mean the treatment slowed the frame. Every row uses the same 1280 × 720 route at 60 intervals on the same virtual M1 runner with three logical CPUs and 7 GiB RAM. These results estimate where optimizations could help. The costs interact and cannot be added.','',
    'For each intervention, compare with the full draws immediately before and after the group. The range uses the smaller and larger control mean across the two orders. A direction counts only if it beats both adjacent controls in both orders and the saving exceeds the median drift between consecutive full controls for that order. This is a screening rule. Independent run counts are too small for a statistical claim.','',
    '| Course | Motion | Omitted or constrained | Forward | Reverse | Range | Evidence |',
    '|---|---|---|---:|---:|---:|---|']
  for(const r of data.ranked){
    const num=s=>{const n=r.orders.find(x=>x.order===s)?.saved;return n==null?'—':round(n)}
    lines.push('| '+[r.site,r.mode,r.arm,num('forward'),num('backward'),round(r.lower)+' to '+round(r.higher),r.status].join(' | ')+' |')
  }
  lines.push('','## Run history','')
  for(const r of data.attempts){
    const result=r.errors.length?r.errors[0].slice(0,150):'completed'
    lines.push('- '+r.site+' '+r.order+' — '+result+(r.negative?.length?' ('+r.negative.join(', ')+')':''))
    console.log(r.site,r.order,r.rows.length,result)
  }
  lines.push('','Raw has no per-draw wrappers. Stock counts the draws. Blank skips all four standard WebGL2 draw methods. Lean also skips the main rendering manager after active mesh evaluation. World removes geometry and auxiliary draws. Screen omits downstream lighting and postprocessing stages. Tiny uses a one-pixel viewport on the indicated group. Details and all individual interval data are retained separately.')
  writeFileSync(join(out,'INTERVENTIONS.md'),lines.join('\n')+'\n')
}
