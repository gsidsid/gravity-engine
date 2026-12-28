// node scripts/flight-study/path-grid.mjs BUILD city OUTPUT --lowStreet --grids 3,4 --channel chrome
// Use --timed for a separate run without readbacks, --timed --gpu to add
// stage clocks. Do not treat a faster lighting chain as a frame-rate result.
import {pathToFileURL} from 'node:url'
import {runOptics} from './optics-study.mjs'
import {pathGridSource} from './path-grid-source.mjs'
import {installPathGrid} from './path-grid-page.mjs'

export function pathPlan(width,v={}){
  const grids=(v.grids??'3,4').split(',').map(Number)
  if(!Number.isInteger(width)||width%32||width<320||width>2048||v.sizes||v.gpu&&!v.timed||
    grids.some(n=>n!==3&&n!==4)||new Set(grids).size!==grids.length)
    throw Error('Expected a 16:9 output, --grids 3,4 or either one. --gpu requires --timed')
  const inner=[width,width*9/16]
  const arm=(grid,label)=>({grid,label,inner,paths:inner.map(n=>Math.ceil(n/grid))})
  if(v.reverse)grids.reverse()
  return [arm(2,'base'),...grids.map(g=>arm(g,'grid'+g)),arm(2,'repeat')]
}

export function evidence(log,arm,stats,timers){
  const names=['trace','gather','smooth','shade']
  if(stats?.sequence!==log.sequence||stats.grid!==arm.grid||stats.allocations!==1||
      names.some(n=>!(stats.linked[n]>0)||!stats.verified.includes(n)))throw Error('Unverified transport targets')
  const expected={trace:1,gather:1,smooth:4,shade:1,resolve:1,shrink:6,grow:5,meter:1,film:1}
  for(const r of log.frames)if(r.transport?.grid!==arm.grid||r.transport.sequence!==log.sequence||
    Object.keys(expected).some(k=>r.transport[k]!==expected[k]))throw Error('Incomplete lighting at '+r.index)
  const result={allocations:stats.allocations,verified:stats.verified,
    transportPixels:arm.paths[0]*arm.paths[1],timers}
  if(!timers){
    if(stats.gpu.length)throw Error('Unexpected profiling')
    return result
  }
  const passes=['paths','shade','resolve','finish']
  if(stats.gpu.length!==4*log.steps||stats.gpu.some(([i,k,ms],j)=>
      i!==1+Math.floor(j/4)||k!==passes[j%4]||!Number.isFinite(ms)||!(ms>0)))
    throw Error('Missing or invalid lighting timings')
  result.gpuMs={}
  for(const k of passes){
    const times=stats.gpu.filter(t=>t[1]===k).map(t=>t[2]).sort((a,b)=>a-b)
    result.gpuMs[k]={mean:times.reduce((a,b)=>a+b,0)/times.length,
      p50:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1]}
  }
  return result
}

export const gridStudy={
  args:{grids:{type:'string'},gpu:{type:'boolean'}},
  plan:pathPlan,
  script(options,v){
    return '('+installPathGrid+')('+JSON.stringify(options.arms)+','+!!v.gpu+','+pathGridSource+')'
  },
  async collect(page,log,arm,options,v){
    if(!log.done||log.errors.length)return
    try{
      const stats=log.transport=await page.evaluate(()=>window.__pathGridDrain())
      return evidence(log,arm,stats,!!v.gpu)
    }catch(e){log.errors.push(String(e))}
  },
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await runOptics(gridStudy)
