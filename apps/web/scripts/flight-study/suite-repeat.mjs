// Node 24. Run on one hardware host. Repeat only a whole order-balanced
// block exposed to measured contention. No timing result can trigger a retry.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual as equal,parseArgs} from 'node:util'
import {pathToFileURL} from 'node:url'
import {options,plan,record} from './suite.mjs'
import {scorerIdentity,buildIdentity} from './suite-identity.mjs'
import {suiteReport,markdown} from './suite-report.mjs'
import {crossover,matchCell,median} from './suite-score.mjs'
import {boardHTML} from './suite-board.mjs'
import {workload,pressureGate,uncertainPressure,report,analysisId} from './suite-workload.mjs'

const need=(v,m)=>{if(!v)throw Error(m)}
const save=(dest,data)=>writeFileSync(dest,JSON.stringify(data,null,2))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const fmt=(x,n=1)=>Number.isFinite(x)?x.toFixed(n):'—'
const usable=new Set(['control','faster','slower','mixed','inconclusive'])
const station=x=>['ABBA','BAAB'].includes(x)
const name=n=>'attempt-'+String(n+1).padStart(2,'0')

export function strategy(args){
  const {positionals:p,values:v}=parseArgs({args,allowPositionals:true,
    options:{...options,extra:{type:'string'}}})
  need(p.length===3&&v.trial&&v.headed&&!v.software&&!v.work&&!v.screen&&!v.film,
    'Use BUILD SITE NEW_DIR --trial BUILD2 --headed [--rounds 2 --extra 1] with hardware timing only')
  const config=plan(...p,{...v,rounds:v.rounds??'2',capacity:true})
  const extra=Number(v.extra??1)
  need(config.opts.length===1&&Number.isSafeInteger(extra)&&extra>=0&&extra<=3,
    'Use one site per job and zero to three spare quartets')
  return {config,extra}
}

// A missing monitor, broken renderer or incomplete launch is a failure,
// not a competing task. Keep it and never ask for a replacement for it.
// Readiness is evaluated per case. It cannot trigger a retry either.
export function exposure(cells){
  if(!cells.length)return {state:'incomplete',reasons:['no recordings']}
  const reasons=new Set()
  for(const c of cells){
    if(c.status==='invalid'||!station(c.rows.map(r=>r.arm).join('')))
      return {state:'incomplete',reasons:['invalid recording or order']}
    const why=pressureGate(c.rows.map(r=>r.load))
    if(why.some(x=>/missing|invalid/.test(x)))return {state:'incomplete',reasons:why}
    for(const r of why)reasons.add(r)
  }
  // Uncertainty alone cannot qualify a quartet or authorize a replacement.
  const state=!reasons.size?'matched':[...reasons].some(r=>r!==uncertainPressure)?'busy':'unknown'
  return {state,reasons:[...reasons]}
}
export function nextAttempt(rounds,extra,history){
  const busy=history.filter(h=>h.state==='busy').length
  return history.length<rounds+Math.min(extra,busy)
}

function stats(blocks,control){
  if(!blocks.length)return null
  const s=crossover(blocks)
  const gaps=s.pairs.map(p=>Math.abs(p.logRatio))
  const result={...s,index:100*s.ratio,medianGap:Math.expm1(median(gaps)),worstGap:Math.expm1(Math.max(...gaps))}
  if(control){result.signal=s.status;result.status='control'}
  return result
}

// All attempts contribute to the raw columns. A missing asset, changed
// camera or broken launch withholds the entire cell. Never promote a
// filtered result. The unit here is a fresh launch, not a single frame.
export function aggregate(attempts,rounds){
  need(attempts.length,'Missing attempts')
  const order=attempts[0].rows.map(r=>[r.site,r.id,r.pass])
  need(attempts.every(a=>equal(a.rows.map(r=>[r.site,r.id,r.pass]),order)),'Changed schedule')
  return order.map(([site,id,pass],i)=>{
    const all=attempts.map(a=>a.rows[i])
    const errors=[...new Set(all.flatMap(r=>r.objections??[]))]
    const statuses=all.map(r=>r.status)
    const output={site,id,pass,statuses}
    const control=statuses.includes('control')
    if(control&&statuses.some(s=>usable.has(s)&&s!=='control'))errors.push('Different builds between attempts')
    for(const r of all)if(!usable.has(r.status)||r.blocks.length!==4||r.blocks.some(b=>!b.eligible||!b.costs))
      errors.push(r.status==='review'?'Scenery or camera requires review':'Invalid recording')
    if(errors.length)return {...output,status:'withheld',errors:[...new Set(errors)]}
    const raw=stats(all.flatMap(r=>r.blocks),control)
    const subset=attempts.filter(a=>a.state==='matched')
    const matched=stats(subset.flatMap(a=>a.rows[i].blocks),control)
    const repeated=subset.length>=rounds
    const status=control?'control':!repeated?'insufficient matched blocks':
      raw.status!==matched.status?'sensitive to load':raw.status==='inconclusive'&&
      raw.worstGap<=.05&&!raw.tailRegression&&rounds>=2?'within 5% in every pair':raw.status
    return {...output,status,raw,matched,repeated}
  })
}

function checkAttempts(setup,attempts){
  const {config,builds,scorerId}=setup
  const seen=new Set(),ref=new Map(),rows=[]
  let end=-Infinity,profile
  for(const {score,load,path} of attempts){
    const errors=[]
    const manifest=read(join(path,'manifest.json'))
    const order=manifest.arms.join('')
    const expected=rows.length%2?[...config.arms].map(x=>x==='A'?'B':'A').join(''):config.arms.join('')
    if(!load.current||setup.analysisId!==load.analysisId||scorerId!==score.scorerId||seen.has(score.runId)||
      !equal(manifest.opts,JSON.parse(JSON.stringify(config.opts)))||!equal(builds,score.builds)||
      manifest.rounds!==1||order!==expected)errors.push('Changed build, plan, order or scorer')
    seen.add(score.runId)
    for(const l of score.launches){
      profile??=l.identity
      if(l.errors.length||!equal(l.identity,profile)||!(l.started>=end)||!(l.end>l.started))
        errors.push('Incomplete, concurrent or different host recordings')
      if(Number.isFinite(l.end))end=l.end
    }
    const cells=score.rows.map(r=>{
      const objections=[...errors]
      try{
        const key=r.id+'-'+r.pass
        const cell=read(join(path,score.launches[0].key,key+'.json'))
        if(!ref.has(key))ref.set(key,cell)
        const issue=matchCell(ref.get(key),cell)
        if(issue)objections.push(issue)
      }catch{objections.push('Missing comparison frames')}
      return {...r,objections}
    })
    const screen=errors.length?{state:'incomplete',reasons:[...new Set(errors)]}:exposure(load.cells)
    rows.push({...screen,order,runId:score.runId,rows:cells})
  }
  return {rows,profile}
}
export function summary(result){
  const {history,cells,profile:d,rounds,extra}=result
  const lines=['# Balanced flight replay','',
    d?d[3]+' · '+d[4]+' logical CPUs · '+fmt(d[5]/2**30)+' GiB · Chrome '+d[6]+' · '+d[10]:'Missing hardware identity','',
    'The CPU check accepted '+result.matched+' of '+history.length+' four-launch blocks. The plan requested '+rounds+
    ' with up to '+extra+' extra. Only measured load can request a repeat. Errors or unfinished scenery withhold the affected comparison across all attempts.','',
    'All FPS values count submissions on the same camera path. The index is the geometric mean of trial frame time divided by adjacent reference time, multiplied by 100. Lower is faster. Load checks never supply a positive result on their own. A narrow range describes only these recordings.','',
    '| Case | All FPS | All index | Matched FPS | Matched index | Result |',
    '|---|---:|---:|---:|---:|---|']
  const rate=s=>s?fmt(s.reference.fps)+' → '+fmt(s.trial.fps):'—'
  for(const c of cells)lines.push('| '+[c.id+' / '+(c.pass+1),rate(c.raw),fmt(c.raw?.index),rate(c.matched),fmt(c.matched?.index),
    c.status+(c.errors?' · '+c.errors.join(', '):'')].join(' | ')+' |')
  lines.push('','[Open all raw attempts](index.html)','')
  for(const [i,h] of history.entries()){
    const folder=name(i)
    lines.push('- '+h.order+' · '+h.state+(h.reasons.length?' ('+h.reasons.join(', ')+')':'')+
      ' · [CPU and all pairs]('+folder+'/load.md) · [Frame times and startup]('+folder+'/score.md)')
  }
  return lines.join('\n')+'\n'
}
export function review(setup,attempts){
  const {rows,profile}=checkAttempts(setup,attempts)
  const {rounds}=setup.config
  const history=rows.map(({rows,...h})=>h)
  const matched=rows.filter(r=>r.state==='matched').length
  return {history,profile,rounds,extra:setup.extra,matched,cells:aggregate(rows,rounds)}
}
export async function run({config,extra}){
  const {out,rounds}=config
  const setup={config,extra,builds:{A:buildIdentity(config.build),B:buildIdentity(config.trial)},
    scorerId:scorerIdentity(),analysisId,version:'pressure-2'}
  mkdirSync(out)
  save(join(out,'strategy.json'),setup)
  const attempts=[]
  let result={history:[]}
  while(nextAttempt(rounds,extra,result.history)){
    const i=attempts.length,path=join(out,name(i))
    const arms=i%2?config.arms.map(x=>x==='A'?'B':'A'):config.arms
    await record({...config,out:path,rounds:1,arms})
    const score=suiteReport(path),load=workload(path)
    save(join(path,'score.json'),score)
    writeFileSync(join(path,'score.md'),markdown(score))
    save(join(path,'load.json'),load)
    writeFileSync(join(path,'load.md'),report(load))
    attempts.push({score,load,path})
    result=review(setup,attempts)
    save(join(out,'repeat.json'),result)
    writeFileSync(join(out,'repeat.md'),summary(result))
    writeFileSync(join(out,'index.html'),boardHTML(attempts.map(a=>a.score)))
    console.log('Block',i+1,JSON.stringify(result.history.at(-1)))
  }
  return result
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const r=await run(strategy(process.argv.slice(2)))
  if(r.history.some(h=>h.state==='incomplete')||r.matched<r.rounds||r.cells.some(c=>c.status==='withheld'))process.exitCode=1
}
