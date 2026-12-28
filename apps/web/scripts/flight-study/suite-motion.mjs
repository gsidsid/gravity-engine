// node scripts/flight-study/suite-motion.mjs TIMING_DIR [--out DIR]
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {suiteReport} from './suite-report.mjs'
import {scorerIdentity} from './suite-identity.mjs'

const rate=30,allowance=1000/rate
const span=values=>[Math.min(...values),Math.max(...values)]
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const read=(...path)=>JSON.parse(readFileSync(join(...path),'utf8'))

// At 30 Hz a quarter second spans 7½ intervals. Integrate at a uniform
// rate inside each interval. The maximum starts OR ends on a pose boundary,
// so both endpoint alignments matter, including the last arrival.
function slowest(dt){
  let worst
  for(let start=0;start+7.5<=dt.length;start+=.5){
    const end=start+7.5
    let elapsedMs=0,excessMs=0
    for(let i=Math.floor(start);i<end;i++){
      const weight=Math.min(end,i+1)-Math.max(i,start)
      elapsedMs+=dt[i]*weight
      excessMs+=Math.max(0,dt[i]-allowance)*weight
    }
    if(!worst||elapsedMs>worst.elapsedMs)worst={start,end,elapsedMs,excessMs}
  }
  return worst
}

export function lensMotion(frames){
  need(frames.length>=9,'At least eight intervals required')
  const scales=frames.map(f=>{
    const scale=f.output?.[1]*Math.abs(f.projection?.[5])/(2*f.range)
    need([scale,f.range].every(v=>Number.isFinite(v)&&v>0)&&Number.isFinite(f.level),'Invalid lens')
    return scale
  })
  const directions={in:[],out:[],hold:[]},dt=[],sequence=[]
  for(let i=1;i<frames.length;i++){
    const t=frames[i].dt
    need(Number.isFinite(t)&&t>0,'Invalid elapsed interval')
    const delta=Math.log2(scales[i]/scales[i-1])
    const direction=Math.abs(delta)<1e-6?'hold':delta>0?'in':'out'
    directions[direction].push(t)
    sequence.push(direction)
    dt.push(t)
  }
  function stats(values){
    if(!values.length)return null
    const excessMs=values.reduce((a,v)=>a+Math.max(0,v-allowance),0)
    return {intervals:values.length,scriptedSeconds:values.length/rate,
      excessMs,excessMsPerSecond:excessMs*rate/values.length}
  }
  const worst=slowest(dt),lo=Math.floor(worst.start),hi=Math.ceil(worst.end)
  const window=frames.slice(lo,hi+1)
  return {levels:span(frames.map(f=>f.level)),rangeM:span(frames.map(f=>f.range)),
    scale:span(scales),all:stats(dt),in:stats(directions.in),out:stats(directions.out),hold:stats(directions.hold),
    slowest250:{...worst,directions:[...new Set(sequence.slice(lo,hi))],
      boundingLevels:span(window.map(f=>f.level)),boundingRangeM:span(window.map(f=>f.range))},
    sequence}
}

const notes=[
  'All, In, Out and Hold show excess milliseconds per scripted second. For each column, sum the excess above 33⅓ ms and divide by the scripted duration of all intervals in that column. Fast frames do not repay stalls. A dash means no intervals.',
  'In and out refer to increasing and decreasing apparent scale in the focus plane, computed from output height × |projection[5]| ÷ (2 × lens range). Hold means scale changes by less than 0.000001 octaves. The camera or craft may still move.',
  'The slowest 250 ms shows elapsed submission time over 7½ scripted intervals. Fractional pose boundaries weight elapsed time proportionally. The JSON includes the lens range of all bounding poses. A and B can peak at different poses.',
  'These fixed-step replays include host and driver waits. They do not measure display or input latency. Compare only matching cases and step counts. Same-build controls measure noise.'
]

export function motionReport(root){
  // Re-score the actual artifacts. A stale score.json has no authority.
  const score=suiteReport(root),manifest=read(root,'manifest.json')
  const sites=[],withheld=[]
  for(const o of manifest.opts){
    const rows=[]
    sites.push({site:o.site,steps:o.steps,output:[o.width,o.height],rows})
    for(const r of score.rows.filter(v=>v.site===o.site)){
      const {site,id,pass,route,view,speed,status}=r
      try{
        need(score.schema===2,'Missing build identities')
        need(!r.errors.length&&r.comparison&&r.blocks.length===4*manifest.rounds&&
          r.blocks.every(b=>b.eligible&&b.costs),'Unmatched or ineligible timing')
        need(o.rate===rate&&!o.film&&!o.work&&!o.screen,'Expected an uninstrumented 30 Hz replay')
        need(Number.isSafeInteger(pass)&&pass>=0&&/^[a-z0-9-]+$/.test(site),'Invalid scenario')
        let pattern,native=true
        const pairs=[]
        for(let i=0;i<r.blocks.length;i+=2){
          const arms=r.blocks.slice(i,i+2).map(({key,arm,costs})=>{
            const {frames}=read(root,key,id+'-'+pass+'.json')
            if(frames.some(f=>f.render[0]!==f.output[0]||f.render[1]!==f.output[1]))native=false
            const {sequence,...motion}=lensMotion(frames)
            pattern??=sequence.join()
            need(pattern===sequence.join(),'Different lens direction at a matched pose')
            need(motion.all.intervals===o.steps&&Math.abs(motion.all.excessMs-costs.at30.excessMs)<.001,
              'Intervals differ from scorer')
            return {key,arm,...motion}
          })
          pairs.push({round:Math.floor(i/4),pair:i%4/2,arms})
        }
        rows.push({id,pass,route,view,speed,status,native,noisy:r.comparison.noisy,signal:r.comparison.signal,pairs})
      }catch(e){
        withheld.push({site,id,pass,status,reason:r.errors.length?'Invalid recording':e.code?'Unreadable cell':e.message})
      }
    }
  }
  return {schema:1,runId:score.runId,builds:score.builds,scorerId:score.scorerId,
    historical:score.scorerId!==scorerIdentity(),rate,notes,sites,withheld}
}

const fmt=x=>x==null?'—':String(+x.toFixed(1))
const range=(v,format=fmt)=>v[0]===v[1]?format(v[0]):v.map(format).join('–')
export function motionMarkdown(report){
  const lines=['# Lens motion and stalls','',...report.notes,'']
  if(report.historical)lines.push('Historical reanalysis. The captured scorer differs or lacks an identity.','')
  for(const {site,steps,output,rows} of report.sites){
    lines.push('## '+site+' · '+steps+' intervals · '+output.join('×'),'')
    if(!rows.length){lines.push('No eligible matched timing.','');continue}
    lines.push('| Route and view | m/s | Pass | Round.pair | Arm | Level | Range m | All | In | Out | Hold | Slowest 250 ms | Poses | Timing screen |',
      '|---|---:|---:|---|---|---|---|---:|---:|---:|---:|---:|---|---|')
    for(const r of rows)for(const p of r.pairs)for(const a of p.arms){
      const w=a.slowest250
      lines.push('| '+[r.route+' '+r.view,['launch','space'].includes(r.route)?'frozen':r.speed,r.pass,(p.round+1)+'.'+(p.pair+1),a.arm,
        range(a.levels,x=>String(+x.toFixed(3))),range(a.rangeM),
        ...['all','in','out','hold'].map(k=>fmt(a[k]?.excessMsPerSecond)),
        fmt(w.elapsedMs),w.start+'–'+w.end,r.status+(r.noisy?' · noisy':'')+(r.native?'':' · scaled')].join(' | ')+' |')
    }
    lines.push('')
  }
  if(report.withheld.length)lines.push('## Withheld','',...report.withheld.map(r=>
    '- '+r.site+' '+r.id+' pass '+r.pass+' · '+r.status+' · '+r.reason))
  return lines.join('\n')+'\n'
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{out:{type:'string'}}})
  need(positionals.length===1,'Expected TIMING_DIR [--out DIR]')
  const root=positionals[0],out=values.out??root,report=motionReport(root)
  mkdirSync(out,{recursive:true})
  writeFileSync(join(out,'motion.json'),JSON.stringify(report))
  writeFileSync(join(out,'motion.md'),motionMarkdown(report))
  const cases=report.sites.reduce((n,s)=>n+s.rows.length,0)
  console.log(JSON.stringify({cases,withheld:report.withheld.length,historical:report.historical}))
  if(!cases||report.withheld.some(r=>r.status==='invalid'))process.exitCode=1
}
