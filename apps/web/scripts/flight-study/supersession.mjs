// node scripts/flight-study/supersession.mjs forest.json NEW_FILE
// Uses recorded standing trees and worker costs, no GPU or game loop.
import {readFileSync,writeFileSync} from 'node:fs'
import {route,simulate,median} from '../equivalence/flyby.mjs'
import assert from 'node:assert/strict'

const [input,out]=process.argv.slice(2)
const data=JSON.parse(readFileSync(input,'utf8'))
const cases=[]
const policies=['cancel','complete','defer','replace']
const service=Object.fromEntries(['fine','coarse'].map(name=>[name,{
  ms:median(data.samples.map(v=>v[name].ms)),bytes:median(data.samples.map(v=>v[name].bytes))}]))
for(const hz of [15,30,60])for(const speed of [25,90,180])for(const motion of ['forward','side','turn','zoom','brake']){
  const frames=route(data,speed,motion,hz)
  for(const scale of [1,.25,.0625]){
    const results=Object.fromEntries(policies.map(policy=>[policy,simulate(data,frames,hz,policy,scale)]))
    for(const r of Object.values(results)){
      assert.equal(r.visible,results.cancel.visible)
      assert.equal(r.outcomes.seenNear,results.cancel.outcomes.seenNear)
    }
    cases.push({hz,speed,motion,scale,results})
  }
}
const totals=[]
for(const scale of [1,.25,.0625])for(const key of policies){
  const group=cases.filter(c=>c.scale===scale)
  const rows=group.map(c=>c.results[key])
  const sum=f=>rows.reduce((s,r)=>s+f(r),0)
  const worse=f=>group.filter(c=>f(c.results[key])<f(c.results.cancel)-1e-6).length
  const stop=rows.filter(r=>r.stopAllMs!==null)
  const rounded=n=>Math.round(n*1e4)/1e4
  const t={scale,key,n:rows.length,promotions:sum(r=>r.outcomes.replaced),released:sum(r=>r.outcomes.ready),
    worker:rounded(sum(r=>r.outcomes.workerMs)),stale:rounded(sum(r=>r.staleMs)),
    completed:sum(r=>r.completed),bytes:sum(r=>r.outcomes.workerBytes),
    fine:rounded(sum(r=>r.weightedFull)/sum(r=>r.weighted)),
    near:rounded(sum(r=>r.outcomes.weightHighOrMedium)/sum(r=>r.outcomes.weightNear)),
    worseNear:worse(r=>r.outcomes.weightHighOrMedium),worseFine:worse(r=>r.weightedFull),
    brakeFull:stop.length,medianMs:stop.length?rounded(median(stop.map(r=>r.stopAllMs))):null}
  totals.push(t)
  console.log([scale,key,t.promotions,t.released,t.completed,Math.round(t.worker),t.fine,t.near,t.worseFine,t.worseNear,t.brakeFull,t.medianMs].join(' '))
}
writeFileSync(out,JSON.stringify({approved:false,service,totals,cases,scope:
  'Simulated single-worker timeline with two posted tasks, 60 ms presentation timer and registered camera paths. Includes cold slots and a three-second stop. Median pack times sampled from real trees, plus 4x and 16x faster sensitivity cases. No GPU times, other vegetation or prediction of player FPS. Coverage is weighted visibility, not image quality.'},null,2),{flag:'wx'})
