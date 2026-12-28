import {matchRoutes} from './route.mjs'
const mean=(rows,get)=>rows.reduce((s,f)=>s+get(f),0)/rows.length
const even=x=>Math.max(2,Math.round(Math.round(x)/2)*2)
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)

export function summarizeSurface(logs,variants,trace){
  const errors=[...(trace?.errors||['Missing instrumentation'])]
  const rows=[],controls={}
  if(!same(trace?.variants,variants)||logs.length!==variants.length)errors.push('Wrong variants')
  if(trace?.inject&&!trace?.programs?.some(p=>p.draws>0))errors.push('No active material')
  for(const [i,log] of logs.entries()){
    const {mode,frames,timing,steps}=log,v=variants[i]
    const bad=why=>errors.push([i,mode,v.key,why].join(' '))
    controls[mode]??=log
    const mismatch=matchRoutes(controls[mode],log)
    if(i!==log.sequence||mismatch.length||!timing||timing.n!==steps){bad(mismatch.join(' ')||'Wrong timing');continue}
    if(frames.some(f=>!same(f.render,f.output.map(n=>even(n*v.scale))))){bad('Wrong internal size');continue}
    if(frames.some(f=>{
      const t=f.treatment
      return !t||t.wanted!==v.knob||t.scale!==v.scale||
        !trace.inject&&v.knob!==0||trace.inject&&(!(t.draws>0)||t.cube>t.draws||
        Object.values(t.ids).reduce((a,x)=>a+x,0)!==t.draws||
        Object.keys(t.ids).some(k=>!trace.programs[+k]?.draws))
    })){bad('Unverified shader switch');continue}
    const f=frames.slice(1)
    rows.push({i,mode,...v,render:f[0].render,output:f[0].output,issues:log.issues,
      ms:timing.elapsed/steps,p50:timing.p50,p95:timing.p95,
      overBudget:f.filter(r=>r.dt>1000/30).length,
      cpu:mean(f,r=>r.cpu),draws:mean(f,r=>r.calls),tiles:mean(f,r=>r.tiles.shown),
      surface:mean(f,r=>r.treatment.draws),reflection:mean(f,r=>r.treatment.cube)})
  }
  for(const r of rows){
    if(r.key==='full')continue
    const c=rows.filter(f=>f.key==='full'&&f.mode===r.mode)
    const a=c.findLast(f=>f.i<r.i),b=c.find(f=>f.i>r.i)
    if(!a||!b){errors.push('Missing brackets '+r.i);continue}
    const baseline=a.ms+(b.ms-a.ms)*(r.i-a.i)/(b.i-a.i)
    Object.assign(r,{controls:[a.i,b.i],baseline,saved:baseline-r.ms,low:Math.min(a.ms,b.ms)-r.ms,
      high:Math.max(a.ms,b.ms)-r.ms})
  }
  return {errors,rows,description:'Severity controls only. Keep shader diagnostic and scale-only control groups separate. Changed images do not qualify as gains.'}
}
