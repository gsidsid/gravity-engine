// Recompute the full within-session experiment from raw clocks and counters.
// Search summaries never enter the score. Independent paired releases are
// still required. Each job has one device and two reverse-order launches.
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {design,analyze} from './pass-search.mjs'
import {routeSummary,matchRoutes} from './route.mjs'

const read=(...xs)=>JSON.parse(readFileSync(join(...xs),'utf8'))
const labels={noWalls:'early wall depth',noContact:'early contact depth',neither:'both early depths',
  direct:'tree upload batches',fifo:'tree priority',early:'early depths and tree scheduling',
  split:'split GPU submission',storage:'replace both stores',images:'texture updates',buffers:'buffer replacement',
  flatEarth:'constant terrain',flatWalls:'constant walls',flatOther:'constant other surfaces',flatAll:'constant eligible surfaces'}
const inverted=new Set(['noWalls','noContact','neither','direct','fifo','early'])
const round=x=>Math.round(x*100)/100
const check=(ok,reason)=>{if(!ok)throw Error(reason)}
export function validate(p,host,device,flip,logs){
  const {v,cpu,cores,ram,version,platform,args,site,plan,options}=host
  check(platform==='darwin'&&cpu===device.cpu&&cores===device.threads&&ram===device.ram&&
    version===device.version&&cpu&&cores>0&&ram>0&&v.channel==='chrome'&&args.includes('--use-angle=metal')&&
    device.gl?.glError===0&&!device.gl.lost&&same(device.gl.pixel,[255,0,0,255])&&
    /Metal/.test(device.gl.renderer)&&!v.software,'Unverified hardware')
  check(same(options,{size:[1280,720],steps:120,warm:45,software:false})&&flip===!!v.flip&&
    same(plan,design(v.arms.split(','),(v.modes??'timed,zoom').split(','),flip))&&
    plan.length===logs.length,'Unmatched plan')
  for(const [i,log] of logs.entries()){
    check(!log.errors?.length,log.errors?.[0]?.slice(0,150)||'Failed launch')
    check(log.gpu===device.gl.renderer&&log.timed&&log.site===site&&!!log.lowStreet===!!v.lowStreet&&
      log.warm===45&&log.rate===30&&log.speed===160&&log.steps===120&&log.frames.length===121&&
      log.frames.every(f=>f.projection.length===16&&f.projection.every(Number.isFinite)),
      'Wrong workload '+p+' pass '+i)
    const prior=log.timing
    routeSummary(log)
    check(!log.errors.length&&log.timing&&same(prior,log.timing),log.errors[0]||'Clock disagreement')
  }
  const {errors,rows}=analyze(logs,plan,options)
  check(!errors.length,errors[0])
  return rows
}
export function decide(r,s){
  check(r.mode===s.mode&&r.arm===s.arm&&r.arm!=='stock'&&r.arm!=='sham','Wrong order or control')
  const {arm,mode}=r,sign=inverted.has(arm)?-1:1
  const both=[r,s],pair=(x,k)=>['before','after'].map(side=>sign*x.delta[k][side])
  const delta=both.map(x=>pair(x,'ms')),tail=both.flatMap(x=>pair(x,'p95'))
  check([...delta.flat(),...tail,r.noise,s.noise].every(Number.isFinite)&&r.noise>=0&&s.noise>=0,'Invalid effect')
  // Work counts prove that the switch took effect, even on tests that
  // disable one feature never used at this site. Report the actual subset.
  const active=same(r.exposure,s.exposure)&&r.exposure.length&&!both.some(x=>x.missing.length)
  const passed=delta.every((a,i)=>Math.min(...a)>both[i].noise)
  const slower=delta.every((a,i)=>Math.max(...a)<-both[i].noise)
  const result=!active?'inactive':both.some(x=>x.warning)?'scenery warning':
    slower?'slower':!passed?'unresolved':Math.min(...tail)<0?'mixed tail':'faster'
  return {arm,mode,label:labels[arm]??arm,exposure:both.map(x=>x.exposure),
    sample:both.map(x=>({index:x.i,armMs:round(x.ms),work:x.work})),
    minimum:round(Math.min(...delta.flat())),maximum:round(Math.max(...delta.flat())),
    savings:delta.map(a=>a.map(round)),noise:both.map(x=>round(x.noise)),
    tail:tail.map(round),result}
}
export function rank(folder){
  const rows=[],failures=[]
  for(const key of readdirSync(folder).sort().filter(s=>s.startsWith('reports-cycle-')&&!s.startsWith('reports-cycle-cold-'))){
    const course=key.slice('reports-cycle-'.length),where=join(folder,key)
    try{
      const device=read(where,'device.json')
      const [a,b]=['1','2'].map(order=>{
        const host=read(where,order,'host.json')
        if(host.plan.some(a=>a.flat)){
          const {probe}=read(where,order,'search.json')
          check(probe?.programs.length&&!probe.errors.length,'Surface experiment failed')
        }
        const logs=host.plan.map((_,i)=>read(where,order,'pass-'+i+'.json'))
        return {logs,host,rows:validate(course,host,device,order==='2',logs)}
      })
      check(a.host.build===b.host.build&&a.host.v.arms===b.host.v.arms&&a.host.v.modes===b.host.v.modes,
        'Different build or treatments')
      for(const l of a.logs.filter(x=>x.intervention==='stock')){
        const other=b.logs.find(x=>x.mode===l.mode&&x.intervention==='stock')
        const errors=matchRoutes(l,other)
        check(!errors.length,errors[0])
        check(l.frames.every((f,j)=>[0,5,10,11,14,15].every(k=>Math.abs(f.projection[k]-other.frames[j].projection[k])<=1e-5)),
          'Different projection across orders')
      }
      const comparisons=a.rows.filter(r=>!['stock','sham'].includes(r.arm)).map(r=>({course,
        ...decide(r,b.rows.find(s=>s.arm===r.arm&&s.mode===r.mode))}))
      rows.push(...comparisons)
    }catch(e){failures.push({course,message:e.message})}
  }
  check(rows.length+failures.length,'No studies found')
  return {rows:rows.sort((a,b)=>b.minimum-a.minimum),failures}
}
export function markdown(report){
  const out=['# Which changes saved frame time?','',
    'All differences are in milliseconds per frame. Positive values favour the named feature. In removal tests the feature is on in the adjacent controls. Each order compares a 120-step pass with the runs immediately before and after it, on the same 1280 × 720 game and runner. The second launch reverses the sequence.','',
    'The noise column uses the larger of the adjacent control spread and the no-op deviations in each launch. A speed gain must beat that limit in both launches. Mixed tail means a gain in mean time came with at least one worse 95th percentile. One failed launch drops the whole comparison. Relative effects may interact. Do not add rows.','',
    '| Course | Mode | Feature | Order 1 savings | Order 2 savings | Noise | Worst p95 saving | Decision |',
    '|---|---|---|---:|---:|---:|---:|---|']
  for(const r of report.rows){
    const label=r.arm==='neither'&&r.exposure[0].length===1?labels[r.exposure[0][0]]+' only':r.label
    out.push('| '+[r.course,r.mode,label,...r.savings.map(a=>a.join(' / ')),r.noise.join(' / '),Math.min(...r.tail),r.result].join(' | ')+' |')
  }
  if(report.rows.some(r=>r.arm.startsWith('flat')))out.push('',
    'Constant material rows deliberately break the image. The numbers include any changes in downstream lighting and are only for diagnosis.')
  out.push('','## Exclusions','')
  for(const f of report.failures)out.push('- '+f.course+' — '+f.message.replaceAll('|','/').slice(0,160))
  out.push('','Use these experiments to select work for a full release comparison. Only such a comparison can establish the total FPS change. Consult the output images separately.','')
  return out.join('\n')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,source,out]=process.argv,report=rank(source)
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'decisions.json'),JSON.stringify(report,null,2))
  writeFileSync(join(out,'CHANGES.md'),markdown(report))
  console.log(markdown(report))
}
