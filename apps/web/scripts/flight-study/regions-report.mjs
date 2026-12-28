import {compareCuts} from './ablate-results.mjs'

export function regionVariant(key){
  const blank=key==='blank'||key.endsWith('-blank')
  const omit=key==='stock'||key==='blank'?'':key.replace(/-blank$/,'')
  if(!['stock','blank'].includes(key)&&!['plants','lawn','contact','tiles','woods','clumps'].includes(omit))
    throw Error('Unknown region '+key)
  return {key,draw:blank?'blank':'stock',omit}
}

export function validateRegion(frame,variant){
  const r=frame.cut?.regions
  if(!r||r.key!==variant.key||!r.calls||!r.gap)return 'Missing region measurements'
  const skip=frame.index?variant.omit:''
  for(const [k,t] of Object.entries(r.calls)){
    const cut=(k==='clumpList'?'clumps':k)===skip
    if(t[3]!==Number(cut)*t[0]||cut&&t[1]!==0)return 'Unexpected suppression '+k
  }
  for(const t of [...Object.values(r.calls),...Object.values(r.gap)]){
    if(t.length!==4||t.some(x=>!Number.isFinite(x)||x<0)||t[2]>t[1]+1e-5)return 'Invalid sample'
  }
  if(Object.values(r.gap).some(t=>t[3]))return 'Suppressed callback'
  for(const k of ['chart','follow','land','plants','tiles','lawn']){
    if((r.calls[k]?.[0]??0)!==Number(!(skip==='plants'&&k==='lawn')))return 'Unverified '+k
  }
}

function groups(frames,field){
  const result={}
  for(const f of frames){
    for(const [k,[n,ms,peak,skipped]] of Object.entries(f.cut.regions[field])){
      const a=result[k]??={n:0,ms:0,peak:0,skipped:0}
      a.n+=n
      a.ms+=ms/frames.length
      a.peak=Math.max(a.peak,peak)
      a.skipped+=skipped
    }
  }
  return result
}

export function regionReport(logs,variants,trace){
  const {errors,rows}=compareCuts(logs,variants.map(v=>v.draw),trace,{bracket:false})
  if(JSON.stringify(trace?.regions?.variants)!==JSON.stringify(variants))errors.push('Wrong regions')
  for(const r of rows){
    const v=variants[r.i],frames=logs[r.i].frames
    r.key=v.key
    for(const frame of frames){
      const problem=validateRegion(frame,v)
      if(problem){errors.push(r.i+' frame '+frame.index+' '+problem);break}
    }
    if(errors.length)continue
    const measured=frames.slice(1)
    r.calls=groups(measured,'calls')
    r.gap=groups(measured,'gap')
    r.chartMs=r.calls.chart.ms
    r.callbacks=Object.entries(r.gap).reduce((s,[k,t])=>s+(k.startsWith('worker.')?t.ms:0),0)
    r.fallback=measured.some(f=>f.grove?.floor?.fallback>0)
    r.deltaWoods=frames.at(-1).woods?.grown-frames[0].woods?.grown
    r.workerTreeMs=(frames.at(-1).woods?.ms-frames[0].woods?.ms)/measured.length
    const start=frames[0].cut.regions.lawn,end=frames.at(-1).cut.regions.lawn
    if(start&&end){
      r.deltaLawn=end.sown-start.sown
      r.workerLawnMs=(end.ms-start.ms)/measured.length
    }
  }
  if(!errors.length)for(const r of rows){
    const {draw,omit}=variants[r.i]
    if(!omit)continue
    const controls=rows.filter(c=>c.mode===r.mode&&c.key===draw)
    const a=controls.findLast(c=>c.i<r.i),b=controls.find(c=>c.i>r.i)
    if(!a||!b){errors.push('Unbracketed '+r.key+' at '+r.i);continue}
    if(!r.calls[omit]?.skipped){
      r.inactive=true
      if(omit!=='contact'||r.mode!=='zoom')errors.push('No affected '+omit+' calls at '+r.i)
      continue
    }
    r.controls=[a.i,b.i]
    const w=(r.i-a.i)/(b.i-a.i)
    r.delta={}
    for(const field of ['ms','chartMs','prepare','callbacks','outside','renderCall','indices']){
      const left=a[field]-r[field],right=b[field]-r[field]
      r.delta[field]={left,right,mix:left*(1-w)+right*w}
    }
  }
  return {errors,rows,description:'Broken-image diagnostic. Times are wall milliseconds per frame, n and skipped are totals. Calls include child calls. Worker callbacks run between frames and can include receive, settle and rubble. workerTreeMs is elapsed on another thread. Never sum inclusive measurements. A positive delta is time removed against a same-draw control. Contact skips setDetail delivery only, tiles skips the scheduler only. A stationary camera may have no contact changes.'}
}
