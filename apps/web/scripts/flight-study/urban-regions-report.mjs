import {compareCuts} from './ablate-results.mjs'

const groups={
  district:['districts','streetscape'],terminal:['port','transit','flights'],
  mobility:['arrivals','freight','traffic','express','aerial','walkers','media','signs'],
  standing:['standing','streetLights'],
}
const single=['land','follow','tiles','contact','lawn','plants','boroughs','capital','selection','stream','ocean','port','transit',
  'districts','streetscape','heat','sky','traffic','freight','media','aerial','walkers','signs']
export function variant(key){
  const blank=key==='blank'||key.endsWith('-blank')
  const omit=['stock','blank'].includes(key)?'':key.replace(/-blank$/,'')
  if(!omit&&!['stock','blank'].includes(key)||omit&&!Object.hasOwn(groups,omit)&&!single.includes(omit))
    throw Error('Unsupported urban intervention '+key)
  return {key,draw:blank?'blank':'stock',omit}
}
const mean=a=>a.reduce((p,n)=>p+n,0)/a.length
const percentile=(values,p)=>values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*p)-1]
function validate(f,v){
  const row=f.cut?.regions,omit=f.index?v.omit:''
  if(!row||row.key!==v.key||!row.gl||!row.gap||!row.calls||row.partial)return 'Missing or partial measurement'
  const c=row.calls
  for(const [k,t] of Object.entries(c)){
    const skip=omit===k||groups[omit]?.includes(k)
    if(t[3]!== (skip?t[0]:0)||skip&&t[1]!==0)return 'Unexpected region suppression '+k
  }
  for(const t of [...Object.values(row.gap),...Object.values(c),...Object.values(row.gl)]){
    if(t.length!==4||t.some(x=>!Number.isFinite(x)||x<0)||t[2]>t[1]+1e-4)return 'Malformed region timing'
  }
  if(Object.values(row.gap).some(t=>t[3]))return 'Suppressed worker callback'
  for(const k of ['chart','follow','land','boroughs'])if(c[k]?.[0]!==1)return 'Unverified '+k
  const active=omit!=='boroughs'
  if((c.capital?.[0]??0)!==Number(active))return 'Unexpected capital visits'
  const city=active&&omit!=='capital'
  for(const k of ['selection','stream'])if((c[k]?.[0]??0)!==Number(city))return 'Unverified '+k
  if((c.publish?.[0]??0)!==(c.populate?.[0]??0)||omit==='selection'&&c.publish)return 'Partial street survey'
  if(city&&omit!=='stream'&&!row.queue)return 'Missing queue state'
}
function aggregate(rows,field){
  const kinds=new Set(rows.flatMap(r=>Object.keys(r[field])))
  return Object.fromEntries([...kinds].map(k=>{
    const calls=rows.map(r=>r[field][k]??[0,0,0,0]),ms=calls.map(t=>t[1])
    return [k,{n:calls.reduce((n,t)=>n+t[0],0),ms:mean(ms),p50:percentile(ms,.5),p95:percentile(ms,.95),
      peak:Math.max(...calls.map(t=>t[2])),over20:ms.filter(m=>m>=20).length,skipped:calls.reduce((n,t)=>n+t[3],0)}]
  }))
}

// Large outliers can be extra render passes, not chart work. Classify by
// actual draw families rather than assuming every camera update uses a cube.
export function frameGroups(frames){
  const a=frames.map(f=>{
    const groups=Object.entries(f.cut.groups)
    const count=prefix=>groups.reduce((n,[k,g])=>n+(k.startsWith(prefix)?g[0]:0),0)
    const uploadMs=Object.values(f.cut.regions.gl).reduce((n,t)=>n+t[1],0)
    return {i:f.index,dt:f.dt,cpu:f.cpu,chart:f.cut.regions.calls.chart[1],uploadMs,
      render:f.cut.ended-f.cut.began,outside:f.dt-f.cpu,cube:count('cube/'),aux:count('aux/'),main:count('main/')}
  })
  const fields=['dt','cpu','chart','uploadMs','render','outside','cube','aux','main']
  const stats=list=>list.length?{n:list.length,...Object.fromEntries(fields.map(k=>[k,mean(list.map(x=>x[k]))]))}:null
  return {withCube:stats(a.filter(x=>x.cube)),withoutCube:stats(a.filter(x=>!x.cube)),
    worst:a.sort((p,q)=>q.dt-p.dt).slice(0,5)}
}

export function summarize(logs,variants,trace){
  const {errors,rows}=compareCuts(logs,variants.map(v=>v.draw),trace,{bracket:false})
  if(JSON.stringify(trace?.regions?.variants)!==JSON.stringify(variants))errors.push('Incorrect variant list')
  for(const r of rows){
    const v=variants[r.i],frames=logs[r.i].frames
    r.key=v.key
    for(const frame of frames){
      const issue=validate(frame,v)
      if(issue){errors.push(r.i+'/'+frame.index+' '+issue);break}
    }
    if(errors.length)continue
    const data=frames.slice(1).map(f=>f.cut.regions)
    r.frameGroups=frameGroups(frames.slice(1))
    r.calls=aggregate(data,'calls')
    r.gap=aggregate(data,'gap')
    r.gl=aggregate(data,'gl')
    r.chartMs=r.calls.chart.ms
    r.uploadMs=Object.values(r.gl).reduce((n,t)=>n+t.ms,0)
    r.chartMinusUploadsMs=r.chartMs-r.uploadMs
    r.callbacks=Object.entries(r.gap).reduce((n,[k,t])=>n+(k.startsWith('worker.')?t.ms:0),0)
    const cancelled=new Set()
    const queue=r.queue={active:0,pending:0,stale:0,backlogMax:0,modelsMax:0,cancel:0,install:0,load:0,promote:0,restarts:0}
    for(const {queue:q,events} of data){
      if(q){
        queue.active+=Number(q.active)
        queue.pending+=Number(q.pending)
        queue.stale+=Number(q.stale)
        queue.backlogMax=Math.max(queue.backlogMax,q.backlog)
        queue.modelsMax=Math.max(queue.modelsMax,q.models)
      }
      for(const [action,key] of events){
        queue[action]++
        if(action==='cancel')cancelled.add(key)
        if(action==='load'&&cancelled.delete(key))queue.restarts++
      }
    }
    r.spikes=data.map((d,i)=>({index:i+1,chart:d.calls.chart[1],blocked:d.blocked,
      slow:Object.fromEntries(Object.entries(d.calls).filter(([k,t])=>k!=='chart'&&t[1]>=5).map(([k,t])=>[k,t[1]]))}))
      .filter(s=>s.chart>=20).sort((a,b)=>b.chart-a.chart).slice(0,5)
  }
  if(!errors.length)for(const r of rows){
    const {draw,omit}=variants[r.i]
    if(!omit)continue
    const controls=rows.filter(c=>c.mode===r.mode&&c.key===draw)
    const a=controls.findLast(c=>c.i<r.i),b=controls.find(c=>c.i>r.i)
    if(!a||!b){errors.push('Need bracketing '+draw+' controls for '+r.key);continue}
    if(!Object.values(r.calls).some(t=>t.skipped)){
      errors.push('No affected '+omit+' calls in '+r.mode);continue
    }
    r.controls=[a.i,b.i]
    r.delta={}
    const w=(r.i-a.i)/(b.i-a.i)
    for(const k of ['ms','chartMs','chartMinusUploadsMs','uploadMs','prepare','callbacks','renderCall','outside','indices']){
      const left=a[k]-r[k],right=b[k]-r[k]
      r.delta[k]={left,right,mix:left*(1-w)+right*w}
    }
  }
  return {errors,rows,description:'Diagnostic only. Omitted updates leave stale state and can change image and future work. Compare blank controls to blank cuts to remove shader contention. Times are ms per frame, n and skipped are totals. Calls include children. populate spans begin return to end entry. GL time includes browser stalls and copying. Chart minus uploads still includes scheduling delays. Pending and stale are counts of observed frames. Restarts are same-key loads after cancellation within one pass. Positive differences mean time removed. Never sum nested timings or interventions.'}
}
