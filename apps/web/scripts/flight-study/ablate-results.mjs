import {matchRoutes} from './route.mjs'

const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const q=(a,p)=>a.slice().sort((x,y)=>x-y)[Math.ceil(p*a.length)-1]
export function compareCuts(logs,keys,trace){
  const errors=[...(trace?.errors??['No trace'])]
  const rows=[]
  if(logs.length!==keys.length||JSON.stringify(trace?.arms)!==JSON.stringify(keys))errors.push('Arm list mismatch')
  const first={}
  for(const [i,log] of logs.entries()){
    const {mode,frames,steps,timing}=log,arm=keys[i]
    const error=what=>errors.push(i+' '+mode+' '+arm+' '+what)
    first[mode]??=log
    const mismatch=matchRoutes(first[mode],log)
    if(mismatch.length||log.sequence!==i||!timing||timing.n!==log.steps){
      error(mismatch.join(', ')||'Invalid timing')
      continue
    }
    const a=frames.slice(1),b=first[mode].frames
    if(frames.some((f,j)=>f.render[0]!==b[j].render[0]||f.render[1]!==b[j].render[1]))error('Different internal resolution')
    if(frames.some(f=>{
      const c=f.cut
      if(!c||c.arm!==arm||arm!=='raw'&&!(c.calls>0))return true
      const totals=[0,0,0,0]
      for(const values of Object.values(c.groups)){
        for(let k=0;k<4;k++){
          if(!Number.isSafeInteger(values[k])||values[k]<0||k>1&&values[k]>values[k-2])return true
          totals[k]+=values[k]
        }
      }
      return totals.some((n,k)=>n!==[c.calls,c.indices,c.changed,c.work][k])||
        (arm==='blank'||arm==='tiny-blank'||arm==='lean')&&c.calls!==c.changed||
        (arm==='lean'?c.bypasses!==1||!c.groups['screen/finish']:c.bypasses!==0)||
        (arm==='stock'||arm==='raw')&&c.changed
    })){error('Invalid draw coverage');continue}
    const times=a.map(f=>f.dt)
    const row={i,mode,arm,ms:timing.elapsed/steps,p50:q(times,.5),p95:q(times,.95),
      cpu:mean(a.map(f=>f.cpu)),turnsPerSecond:timing.fps,
      prepare:mean(a.map(f=>f.cut.began-f.began)),
      renderCall:mean(a.map(f=>f.cut.ended-f.cut.began)),
      after:mean(a.map(f=>f.ms-f.cut.ended)),
      outside:mean(a.map(f=>f.dt-f.cpu)),
      budget30:a.filter(f=>f.dt<=1000/30).length/steps,
      draws:mean(a.map(f=>f.cut.calls)),changed:mean(a.map(f=>f.cut.changed)),
      indices:mean(a.map(f=>f.cut.indices)),work:mean(a.map(f=>f.cut.work)),
      issues:log.issues,render:frames[0].render}
    rows.push(row)
    if(!['stock','raw'].includes(arm)&&row.changed===0)error('No affected draw')
  }
  for(const r of rows){
    if(r.arm==='stock'||r.arm==='raw')continue
    const locals=rows.filter(x=>x.mode===r.mode&&x.arm==='stock')
    const left=locals.findLast(x=>x.i<r.i),right=locals.find(x=>x.i>r.i)
    if(!left||!right){errors.push('Unbracketed '+r.arm+' at '+r.i);continue}
    const t=(r.i-left.i)/(right.i-left.i)
    const mix=(a,b)=>a*(1-t)+b*t
    const baseline=mix(left.ms,right.ms)
    const at=i=>logs[i].frames
    const deltas=at(r.i).slice(1).map((f,k)=>mix(at(left.i)[k+1].dt,at(right.i)[k+1].dt)-f.dt)
    Object.assign(r,{controls:[left.i,right.i],baseline,saved:baseline-r.ms,
      low:Math.min(left.ms,right.ms)-r.ms,high:Math.max(left.ms,right.ms)-r.ms,
      medianDelta:q(deltas,.5),positive:deltas.filter(d=>d>0).length/deltas.length})
  }
  return {errors,rows,description:'Diagnostic draw interventions only. Control spread is observed drift, not a confidence interval. Groups interact. Never add savings.'}
}
