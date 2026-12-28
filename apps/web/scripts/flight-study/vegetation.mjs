// Node 24, apps/web. No game runtime. Supply one or several route or
// profile logs, e.g. vegetation.mjs before/timed.json after/timed.json
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { plantShape } from '../../src/sandbox/land/botany.ts'
import { floorShape } from '../../src/sandbox/land/bracken.ts'
import { usesPlantLayer } from '../../src/sandbox/land/standLayers.ts'
import { matchRoutes } from './route.mjs'

// One eligible survey with stock, floor and lawn. No instances were ever
// submitted from these layers. Their base meshes still took time to make.
export function fallbackCost(){
  const skipped=[]
  for(let layer=3;layer<=15;layer++){
    if(usesPlantLayer(layer,true,true))continue
    const shape=layer>=9?floorShape(layer):plantShape(layer)
    skipped.push({layer,vertices:shape.positions.length/3,triangles:shape.indices.length/3})
  }
  return {meshes:skipped.length,vertices:skipped.reduce((s,r)=>s+r.vertices,0),skipped}
}

export function cohort(log){
  if(log.errors?.length||!log.timed||!log.done||!log.timing||log.frames.length!==log.steps+1)
    throw Error('Need a complete, timed route without errors')
  const [first,...frames]=log.frames, last=frames.at(-1)
  const seconds=(last.ms-first.ms)/1000
  const sum=key=>frames.reduce((n,f)=>n+f.woods[key],0)
  const workers=key=>{
    const start=first[key],end=last[key]
    if(!Number.isFinite(start?.grown)||!Number.isFinite(end?.grown))return null
    // Worker stats are per resident survey. Never subtract across a
    // handoff, even if the new total already exceeds the previous one.
    if(frames.some((f,i)=>f.survey!==first.survey||f[key].grown<log.frames[i][key].grown))return null
    const completed=end.grown-start.grown
    return {completed,perSecond:completed/seconds,workerMs:end.ms-start.ms,
      cancelled:Number.isFinite(end.cancelled)?end.cancelled-start.cancelled:undefined}
  }
  const stats=frames.every(f=>Number.isFinite(f.woods?.triangles))
  const triangles=stats?sum('triangles'):null
  const counts=stats&&frames.every(f=>Number.isFinite(f.woods.branchDraws)&&f.woods.untrimmedTriangles>=f.woods.triangles)
  const original=counts?sum('untrimmedTriangles'):null
  return {site:log.site,mode:log.mode,intervals:frames.length,seconds,
    submissionsPerSecond:frames.length/seconds,p95Ms:log.timing.p95,issues:log.issues,
    cameraDrawsPerFrame:frames.reduce((s,f)=>s+f.calls,0)/frames.length,
    branchesPerFrame:stats?sum('branches')/frames.length:null,
    branchDrawsPerFrame:counts?sum('branchDraws')/frames.length:null,
    trianglesPerFrame:stats?triangles/frames.length:null,
    sameSlotsBeforePerFrame:counts?original/frames.length:null,
    branchReduction:original?1-triangles/original:null,
    growers:{branches:workers('woods'),near:workers('grove')}}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const runs=[],anchors=new Map()
  for(const file of process.argv.slice(2)){
    const log=JSON.parse(readFileSync(file,'utf8'))
    const key=log.site+'/'+log.mode
    if(!anchors.has(key))anchors.set(key,log)
    const errors=matchRoutes(anchors.get(key),log)
    if(errors.length)throw Error(file+' '+errors.join(', '))
    runs.push({file,...cohort(log)})
  }
  console.log(JSON.stringify({eligibleSurvey:fallbackCost(),runs,
    note:'Draws count camera commands. Branch counts are scheduled geometry. Compare savings on the same slots. Worker counters exclude launch and return null across handoffs. Elapsed time measures submissions.'},null,2))
}
