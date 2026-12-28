// node scripts/flight-study/reflection-compare.mjs STOCK_DIR SPLIT_DIR [FREEZE_DIR]
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compareRoutes,matchRoutes,routeSummary} from './route.mjs'

const read=(dir,key)=>JSON.parse(readFileSync(join(dir,key+'.json'),'utf8'))
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(condition,why){if(!condition)throw Error(why)}
function stats(values){
  if(!values.length)return null
  check(values.every(Number.isFinite),'Missing samples')
  const ordered=values.slice().sort((a,b)=>a-b)
  const at=p=>ordered[Math.ceil(p*ordered.length)-1]
  return {n:ordered.length,mean:ordered.reduce((a,b)=>a+b,0)/ordered.length,
    median:at(.5),p95:at(.95),max:ordered.at(-1)}
}

// Check actual publication identity and face coverage, not the six
// callbacks Babylon makes on every render-to-texture invocation.
export function audit(route,rows,treatment){
  const zoom=route.mode.startsWith('zoom')
  check(rows.length===route.frames.length,'Missing reflection frames')
  const result={faces:0,full:[],pairs:0,frozen:0,published:[],split:[],completed:[],interrupted:[],crossings:[]}
  let pending
  for(const [i,row] of rows.entries()){
    const verify=(condition,why)=>check(condition,[treatment,route.mode,i,why].join(' '))
    const c=row.capture,r=route.frames[i],prior=rows[i-1]
    verify(row.index===i&&row.mode===route.mode&&row.front!=null&&row.after!=null,'missing front or mismatched frame')
    verify(!prior||prior.after===row.front,'lost front')
    verify(row.targets===Number(row.active)&&(!c||row.active),'wrong target count')
    if(pending&&(!row.active||c?.mask===63)){
      if(pending.split)result.interrupted.push(pending.start)
      pending=undefined
    }
    if(treatment==='freeze'&&i){
      verify(row.after===rows[0].after&&(!c||c.frozen),'freeze changed front or drew')
    }
    if(!c||c.frozen){
      verify(!pending&&row.front===row.after,'missing continuation or unexpected publication')
      if(c?.frozen){
        verify(treatment==='freeze'&&i>0&&!c.mask,'unexpected freeze')
        result.frozen++
      }
      continue
    }
    verify(c.target!==row.front&&[3,48,12,63].includes(c.mask),'invalid target or mask')
    verify(c.meshes.length===6&&c.meshes.every((n,j)=>c.mask&(1<<j)?n>0:n===0),'unexpected face lists')
    verify(c.anchor?.length===3&&c.anchor.every(Number.isFinite)&&c.submitMs>=0,'unobserved capture')
    if(c.crossing){
      const p=route.frames[i-1]
      verify(zoom&&p&&p.t===r.t&&c.instant,'non-zoom crossing')
      const threshold=c.crossing==='resume'?p.range>=600&&r.range<600:
        c.crossing==='out'?Math.hypot(...p.eye)<=94&&Math.hypot(...r.eye)>94:
        c.crossing==='in'&&Math.hypot(...p.eye)>94&&Math.hypot(...r.eye)<=94
      verify(threshold,'wrong crossing')
      result.crossings.push([i,c.crossing])
    }
    if(c.split){
      verify(treatment==='split'&&c.crossing&&c.mask===3&&!pending,'wrong split')
      result.split.push(i)
    }
    if(c.mask===63){
      result.full.push(i)
      result.faces+=6
    }else{
      result.pairs++
      result.faces+=2
      if(c.mask===3){
        verify(!pending,'restart without a reset')
        pending={target:c.target,start:i,anchor:c.anchor,split:c.split}
      }
      verify(pending&&c.mask===[3,48,12][i-pending.start]&&pending.target===c.target,'broken pair sequence')
      // The timed course translates terrain beneath the anchored eye.
      if(zoom)verify(c.anchor.every((x,k)=>Math.abs(x-pending.anchor[k])<.05),'anchor drift')
      if(c.mask===12){
        if(pending.split)result.completed.push(pending.start)
        pending=undefined
      }
    }
    verify(c.pending===!!pending&&row.after===(pending?row.front:c.target),'partial or missing publication')
    if(!pending)result.published.push(i)
  }
  if(pending?.split)result.interrupted.push(pending.start)
  if(treatment==='freeze')check(result.frozen>0,'Freeze did not intercept a capture')
  else check(result.published.length>0,'No completed update')
  if(zoom&&treatment==='split')check(result.completed.length>0,'No threshold split completed')
  return result
}

function load(dir,treatment){
  const host=read(dir,'host'),record=read(dir,'reflection')
  check(!read(dir,'failures').length&&!record.errors.length,'Browser failure in '+dir)
  check(treatment===record.treatment,'Wrong treatment in '+dir)
  const modes=(host.values.modes||'timed,zoom').split(',')
  const runs=modes.map(mode=>{
    const route=read(dir,mode),rows=record.frames.filter(r=>r.mode===mode)
    check(route.mode===mode&&route.site===host.site,'Missing route in '+dir)
    routeSummary(route)
    check(!route.errors.length,'Invalid route in '+dir+' '+route.errors.join(', '))
    const counts=audit(route,rows,treatment)
    return {route,rows,counts}
  })
  check(record.frames.length===runs.reduce((n,r)=>n+r.rows.length,0),'Unmatched diagnostic records')
  const {reflection,...options}=host.values
  return {dir,treatment,runs,host:{...host,values:options}}
}

function summarize({route,rows,counts},crossings){
  const out={issues:route.issues,...counts}
  if(!route.timed)return out
  // This GPU work may stall a later frame. Include whole-route timing
  // and the following two turns, not just the callback at the threshold.
  const f=route.frames
  const windows=crossings.filter(i=>i+2<f.length)
  const total=(i,key)=>f[i][key]+f[i+1][key]+f[i+2][key]
  return {...out,timing:route.timing,submitMs:stats(rows.slice(1).flatMap(r=>
    r.capture&&!r.capture.frozen?[r.capture.submitMs]:[])),
    crossingMs:stats(crossings.map(i=>f[i].dt)),threeFrameMs:stats(windows.map(i=>total(i,'dt'))),
    threeFrameCalls:stats(windows.map(i=>total(i,'totalCalls'))),
    crossingSamples:crossings.map(i=>({i,dt:f[i].dt,cpu:f[i].cpu,calls:f[i].totalCalls,
      masks:rows.slice(i,i+3).map(r=>r.capture?.mask??0)}))}
}

export async function compare(dirs){
  check(dirs.length===2||dirs.length===3,'Expected STOCK_DIR SPLIT_DIR [FREEZE_DIR]')
  const runs=dirs.map((dir,i)=>load(dir,['stock','split','freeze'][i]))
  const [stock]=runs
  const output={host:stock.host,modes:{},limits:'Instrumented callback intervals, not GPU execution or displayed FPS. Freeze is a deliberately stale cost bound. Submit time includes driver stalls. No automatic visual approval.'}
  for(const trial of runs.slice(1))check(same(stock.host,trial.host),'Mismatched host, build or options')
  for(const [j,ref] of stock.runs.entries()){
    const group=output.modes[ref.route.mode]={},crossings=ref.counts.crossings.map(([i])=>i)
    for(const run of runs){
      const candidate=run.runs[j],a=ref.route,b=candidate.route
      const errors=matchRoutes(a,b)
      check(!errors.length&&a.gpu===b.gpu,run.treatment+' unmatched GPU or motion '+errors.join(', '))
      check(a.frames.every((f,i)=>same(f.render,b.frames[i].render)),'Unmatched render resolution')
      const result=group[run.treatment]=summarize(candidate,crossings)
      if(!a.timed&&run!==stock){
        check(a.syncPhase&&b.syncPhase&&a.every===1&&b.every===1,'Use --syncPhase --every 1 for picture comparisons')
        const pictures=await compareRoutes(a,b,{readShot:(shot,log)=>join(log===a?stock.dir:run.dir,shot.file)})
        check(!pictures.errors.length,'Invalid pictures '+pictures.errors.join(', '))
        result.pictures=pictures
      }
    }
  }
  return output
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await compare(process.argv.slice(2)),null,2))
