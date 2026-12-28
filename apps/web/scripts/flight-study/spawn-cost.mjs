// Native play with diagnostic cuts. Count the work that actually passed the
// API boundary. Submission calls can include driver waits. Never add worker
// time to callback time, or report these measurements as game FPS.
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
const p95=a=>a.slice().sort((x,y)=>x-y)[Math.ceil(.95*a.length)-1]
const sum=a=>a.reduce((s,x)=>s+x,0)
export function spawnCost(log){
  const {arm,start,frames,paused,errors,duration,trace,plans,before}=log
  if(!trace||!frames?.length||!before||!Array.isArray(plans)||!Number.isFinite(start)||
     trace.arms?.length!==1||trace.arms[0]!==arm||trace.errors?.length){
    errors.push('Missing native draw trace')
    return
  }
  const rows=frames.filter(f=>f.ms<=start+duration)
  function report(frames,prior,key){
    if(!frames.length)return
    const seen={},prep=[],draw=[],rest=[],gap=[],elapsed=[],land=[],uploads=[],volume=[],wall=[]
    for(const [i,f] of frames.entries()){
      const c=f.cut,prev=frames[i-1]??prior
      if(!c||!c.gap||!c.traffic||!prev||!(prev.ms<=c.entered&&c.entered<=c.began&&c.began<=c.ended&&c.ended<=f.ms)||
          c.arm!==key||c.updates!==1||c.suspended||!(c.chartMs>=0&&c.chartMs<=c.began-c.entered+.01)||
          (key==='lean'?c.bypasses!==1:c.bypasses!==0)||!(c.calls>0)||!(c.indices>0)||
          !f.render?.every((x,i)=>x===before.render[i])||!f.output?.every((x,i)=>x===before.output[i])){
        errors.push('Incomplete callback, changed resolution or inactive chart for '+key+' '+i)
        return
      }
      const totals=[0,0,0,0]
      for(const [name,v] of Object.entries(c.groups)){
        const d=seen[name]??=[0,0,0,0]
        if(v.length!==4||v.some((n,k)=>!Number.isSafeInteger(n)||n<0||k>1&&n>v[k-2])){
          errors.push('Invalid submission group '+name)
          return
        }
        for(let k=0;k<4;k++){d[k]+=v[k];totals[k]+=v[k]}
      }
      if(totals.some((n,j)=>n!==[c.calls,c.indices,c.changed,c.work][j])||
          key==='stock'&&c.changed||['blank','lean'].includes(key)&&c.calls!==c.changed){
        errors.push('Missed suppression or invalid draw totals')
        return
      }
      if(key==='terminal'){
        const group=c.groups['main/terminal']
        let calls=0,indices=0
        for(const [target,table] of Object.entries(c.meshes??{}))for(const [id,row] of Object.entries(table)){
          const info=trace.meshes?.[id]
          const selected=target==='main'&&info?.[0]==='Terminal • shell and glazing'&&info[2]?.length===0
          if(row[3]!== (selected?row[1]:0)){
            errors.push('Terminal cut affected an unexpected mesh or missed a draw')
            return
          }
          if(selected){calls+=row[0];indices+=row[1]}
        }
        if(!group||!calls||!indices||c.changed!==calls||c.work!==indices||
          group[0]!==calls||group[1]!==indices||group[2]!==calls||group[3]!==indices){
          errors.push('Missing or partial main terminal cut')
          return
        }
      }
      const transfers=[...Object.values(c.traffic),...Object.values(c.gap)]
      if(transfers.some(v=>v.length!==5||v.some(n=>!Number.isFinite(n)||n<0)||v[3]>v[2]+1e-4)){
        errors.push('Invalid upload times')
        return
      }
      uploads.push(sum(transfers.map(v=>v[2])))
      volume.push(sum(transfers.map(v=>v[1])))
      prep.push(c.began-c.entered)
      land.push(c.chartMs)
      draw.push(c.ended-c.began)
      rest.push(f.ms-c.ended)
      gap.push(c.entered-Math.max(prev.ms,prior.ms))
      elapsed.push(f.ms-Math.max(prev.ms,prior.ms))
      wall.push(f.ms-prev.ms)
    }
    const count=frames.length
    const stats=a=>({mean:mean(a),p95:p95(a),max:Math.max(...a)})
    const changed=mean(frames.map(f=>f.cut.changed))
    if(key!=='stock'&&!changed)errors.push('No '+key+' work affected')
    return {count,interval:stats(elapsed),continuation:stats(wall),prepare:stats(prep),chart:stats(land),scene:stats(draw),
      after:stats(rest),outside:stats(gap),transfer:stats(uploads),requestedBytes:stats(volume),
      calls:mean(frames.map(f=>f.cut.calls)),indices:mean(frames.map(f=>f.cut.indices)),changed,
      groups:Object.fromEntries(Object.entries(seen).map(([k,v])=>[k,v.map(n=>n/count)]))}
  }
  const active=report(rows,{ms:start},arm)
  if(!active)errors.push('Missing active diagnostic interval')
  const ready=paused?.length>1?report(paused.slice(1),paused[0],'stock'):undefined
  const end=start+duration
  const jobs=plans.filter(p=>p.sentMs<=end&&(p.replyMs??Infinity)>=start)
  return {active,ready,plans:jobs.length,
    pendingMs:sum(jobs.map(p=>Math.min(end,p.replyMs??end)-Math.max(start,p.sentMs))),
    label:'Instrumented spawn. Chart is inside prepare. Transfers overlap callbacks and outside time.'}
}
