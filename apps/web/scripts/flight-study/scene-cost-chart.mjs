import {surfaceCuts} from './scene-cost-build.mjs'

const groups={
  outskirts:['transit','districts','streetscape','flights'],
  systems:['traffic','stream','streetLights'],
}
const defaults={
  city:['boroughs','capital','population','systems','yards','outskirts','port','terrain'],
  forest:['terrain','tiles','rocks','land','growth','stands','woods','turf'],
  dune:['terrain','tiles','rocks','land'],
}
export function chartOrder(site,mode,keys,design){
  const order=['full','pcw','empty']
  for(const [i,key] of defaults[site].entries()){
    order.push(key)
    if(i%2)order.push('empty')
  }
  order.push('chart','empty','pcw')
  const names=keys??order
  const controls=['full','pcw','empty','chart']
  const plan=design(mode,names.map(k=>controls.includes(k)?k:'empty'))
  return plan.map((cut,i)=>{
    const key=names[i]
    const surface=controls.includes(key)?[]:Object.hasOwn(groups,key)?groups[key]:[key]
    if(!surface.every(k=>surfaceCuts.includes(k)))throw Error('Unknown or observation-only phase '+key)
    if(surface.length&&(!names.slice(0,i).includes('empty')||!names.slice(i+1).includes('empty')))
      throw Error('Bracket each phase with empty-candidate controls')
    return {...cut,key,surface}
  })
}

export function chartCoverage(result,frames,cut){
  const phases=result.phases={}
  const fail=msg=>{if(!result.misses.includes(msg))result.misses.push(msg)}
  for(const frame of frames){
    const c=frame.chartCost
    if(!c||(!cut.lock&&!c.terrain)||(cut.lock&&Object.keys(c).length))
      fail('No active chart hook or locked chart ran')
    for(const [key,[n,held,ms,start]] of Object.entries(c??{})){
      if(!Number.isInteger(n)||n<1||held!==(cut.surface.includes(key)?n:0)||
          !Number.isFinite(ms)||ms<0||start!==null||held&&ms!==0)fail('Invalid chart phase '+key)
      const r=phases[key]??={visits:0,held:0,ms:0}
      r.visits+=n;r.held+=held;r.ms+=ms/frames.length
    }
  }
  if(cut.surface.length&&!cut.surface.some(k=>phases[k]?.held))fail('No requested phase withheld')
}

export function chartContrasts(rows){
  const out=[]
  for(const [i,row] of rows.entries()){
    if(['full','pcw','empty'].includes(row.key))continue
    const a=rows.slice(0,i).findLast(r=>r.key==='empty')
    const b=rows.slice(i+1).find(r=>r.key==='empty')
    if([a,row,b].some(r=>!r||r.misses.length))continue
    const delta=(lo,hi=lo)=>[Math.min(lo(a),lo(b))-hi(row),Math.max(hi(a),hi(b))-lo(row)]
    const cpu=key=>a.cpu&&b.cpu&&row.cpu?delta(r=>r.cpu[key][0],r=>r.cpu[key][1]):null
    out.push({key:row.key,passes:[a.sequence,row.sequence,b.sequence],
      main:cpu('main'),page:cpu('page'),callback:delta(r=>r.callback),land:delta(r=>r.land),
      wall:delta(r=>r.ms),mainDrift:a.cpu&&b.cpu?Math.abs(a.cpu.main[0]-b.cpu.main[0]):null})
  }
  return out
}
