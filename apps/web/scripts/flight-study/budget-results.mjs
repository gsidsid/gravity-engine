// A whole release is the unit of replication. Do not infer independent
// samples from adjacent frames. Only score the explicit, same-job A B B A
// protocol. Keep losses and unexpected workloads in the denominator.
// node scripts/flight-study/budget-results.mjs ROOT OUT ci-29 ci-31
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual as equal} from 'node:util'
import {pathToFileURL} from 'node:url'
import {loadSide,pairErrors} from './flight-results.mjs'

const arms=['1-staged','1-trial','2-trial','2-staged']
const goals=[30,60]
const mean=(a,b)=>(a+b)/2
const round=x=>Math.round(x*100)/100
const sum=x=>x.reduce((s,n)=>s+n,0)
const hz=ms=>1000/ms
const ok=x=>Number.isFinite(x)&&x>0
export function judge(rows){
  if(rows.length!==4||rows.some((r,i)=>r.side!==arms[i]||![r.ms,r.p95,r.fps].every(ok)||
    Math.abs(1000/r.ms-r.fps)>.01||![r.within30,r.within60,r.issueFrames].every(x=>Number.isInteger(x)&&x>=0)||
    r.within60>r.within30||r.within30>120||r.issueFrames>121))throw Error('Incomplete or misordered release results')
  const [a,b,c,d]=rows
  const baseMs=mean(a.ms,d.ms),trialMs=mean(b.ms,c.ms)
  const saving=[a.ms-b.ms,d.ms-c.ms]
  const spread=[Math.abs(a.ms-d.ms),Math.abs(b.ms-c.ms)]
  const floor=Math.min(a.ms,d.ms)-Math.max(b.ms,c.ms)
  const ceiling=Math.max(a.ms,d.ms)-Math.min(b.ms,c.ms)
  const drift=Math.max(...spread),tails=[a.p95-b.p95,d.p95-c.p95]
  // These are screening rules, not confidence intervals. Require both
  // runs to beat both controls by more than the observed same-arm drift.
  const issues=sum(rows.map(r=>r.issueFrames))
  const decision=issues?'scenery warning':ceiling < -drift?'slower':
    floor<=drift?'unresolved':Math.min(...tails)<0?'slower tail':'faster'
  const targets=goals.map(rate=>{
    const target=1000/rate,gap=baseMs-target
    return {rate,before:a['within'+rate]+d['within'+rate],after:b['within'+rate]+c['within'+rate],
      left:round(Math.max(0,trialMs-target)),closed:gap>0?round(100*(baseMs-trialMs)/gap):null}
  })
  return {decision,issues,baseMs:round(baseMs),trialMs:round(trialMs),baseFps:round(hz(baseMs)),
    trialFps:round(hz(trialMs)),savings:saving.map(round),drift:round(drift),floor:round(floor),
    tailSavings:tails.map(round),targets}
}

export function compare(folder,course,run){
  const site=course==='street'?'city':course,errors=[]
  const logs=arms.map(name=>loadSide(folder,name,site,false))
  const slices=[[0,1],[3,2]].map(([x,y])=>{
    const failed=pairErrors(logs[x],logs[y])
    errors.push(...failed)
    return {control:arms[x],candidate:arms[y],valid:!failed.length,failed}
  })
  if(!errors.length)errors.push(...pairErrors(logs[0],logs[3]),...pairErrors(logs[1],logs[2]))
  const records=logs.map(({record:r})=>r)
  let device
  try{device=JSON.parse(readFileSync(join(folder,'device.json'),'utf8'))}catch{errors.push('No runner information')}
  for(const r of records){
    if(r.errors.length)continue
    const h=r.host,opt=Object.fromEntries(h.options)
    if(!r.settle||r.street!==(course==='street')||!!opt.lowStreet!==r.street||opt.channel!=='chrome'||!opt.plain||
       h.platform!=='darwin'||!h.args.includes('--use-angle=metal'))errors.push('Unexpected protocol')
    if(!device||h.cpu!==device.cpu||h.cores!==device.threads||h.ram!==device.ram||h.version!==device.version||
        r.gpu!==device.gl?.renderer||device.gl.glError!==0||device.gl.lost||!equal(device.gl.pixel,[255,0,0,255]))
      errors.push('Device check failed')
  }
  const launches=records.map(r=>({name:r.side,ready:r.ready,errors:r.errors,
    timed:r.timed?.fps,zoom:r.zoom?.fps}))
  const result={run,course,errors:[...new Set(errors)],slices,launches,
    device:device&&{cpu:device.cpu,threads:device.threads,ram:device.ram,version:device.version,gpu:device.gl?.renderer}}
  if(!errors.length){
    for(const mode of ['timed','zoom'])result[mode]=judge(records.map(r=>({...r[mode],side:r.side})))
    result.readySavings=[round(records[0].ready-records[1].ready),round(records[3].ready-records[2].ready)]
  }
  return result
}

export function markdown(scores){
  const lines=['# Real game frame budget','',
    'Each row requires two matches from one job in opposite launch orders. The control is main with the same startup workaround. The reported FPS is 240 intervals divided by the elapsed time across both valid runs. Unpaired samples are excluded. The frame viewer keeps all failed launches.','',
    'The flight covers 640 m at 160 simulated m/s in 120 steps. Zoom is a second stationary 120-step pass at the midpoint. The simulator is paused. Frame callbacks include real draws, worker arrivals and CPU stalls. They do not measure scanout or live input. No screenshots or timer queries run during timing.','',
    'Faster requires both trials to beat both controls by more than the larger within-version swing, zero scenery warnings and no paired 95th percentile regression. This is a conservative screen with two runs, not statistical significance. A result still needs a separate visual check.','',
    '| Run | Route | Pairs | Outcome | FPS | Mean ms | Saved ms by order | Slow-frame savings ms¹ | Swing ms | Gap to 30 closed | Still needed for 30 | Frames ≤33⅓ ms | Frames ≤16⅔ ms |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|']
  const group=new Set()
  for(const r of scores){
    if(r.device)group.add([r.device.cpu,r.device.threads+' logical CPUs',(r.device.ram/2**30).toFixed(1)+' GiB','Chrome '+r.device.version,r.device.gpu].join(' · '))
    const valid=r.slices.filter(p=>p.valid).length
    if(r.errors.length){
      lines.push('| '+[r.run,r.course,valid+'/2','excluded',...Array(9).fill('—')].join(' | ')+' |')
      continue
    }
    for(const m of ['timed','zoom']){
      const v=r[m],a=v.targets[0],b=v.targets[1]
      lines.push('| '+[r.run,r.course+' '+(m==='timed'?'flight':'zoom'),'2/2',v.decision,
        v.baseFps+' → '+v.trialFps,v.baseMs+' → '+v.trialMs,v.savings.join(' / '),v.tailSavings.join(' / '),
        v.drift,a.closed==null?'—':a.closed+'%',a.left+' ms',a.after+'/240',b.after+'/240'].join(' | ')+' |')
    }
  }
  lines.push('','¹ The 95th-percentile frame interval. Negative savings indicate slower frames.','','## Runner details','',
    'GitHub Actions macOS 15, 1280 × 720 internally and on output.','',''+[...group].join('\n\n'),'','## Launch checks','')
  for(const r of scores){
    const durations=r.launches.map(l=>l.name+' '+(l.errors.length?'failed':l.ready+'s')).join(' · ')
    lines.push('- '+r.run+' '+r.course+' · '+durations+(r.errors.length?' · '+r.errors.join(', '):''))
    for(const l of r.launches)if(l.errors.length)lines.push('  - '+l.name+' '+l.errors[0].slice(0,90).replaceAll('|','/'))
  }
  return lines.join('\n')+'\n'
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,out,...runs]=process.argv.slice(2)
  if(!out||!runs.length||runs.some(k=>!/^ci-\d+$/.test(k)))throw Error('Use ROOT OUT ci-N ...')
  const scores=runs.flatMap(run=>{
    const jobs=readdirSync(join(root,run))
    const protocols=['play','isolation'].filter(label=>jobs.some(x=>x.startsWith('reports-'+label+'-')))
    if(protocols.length!==1)throw Error('Missing or ambiguous protocol for '+run)
    return ['dune','forest','city','street'].map(course=>
      compare(join(root,run,'reports-'+protocols[0]+'-'+course),course,run))
  })
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'budget.json'),JSON.stringify(scores,null,2))
  writeFileSync(join(out,'BUDGET.md'),markdown(scores))
  for(const s of scores)console.log(s.run,s.course,s.errors.length?s.errors:s.timed.decision+' '+s.zoom.decision)
}
