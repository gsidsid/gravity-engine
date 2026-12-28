import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { library,Works } from '../terrace/load.mjs'
const {guideBoards}=await library('mobility/guideBoards.ts')
const {orbits}=await library('orbits/survey.ts')
const {route}=await library('../urban/motorways/timetable.ts')
const {gantry}=await library('../urban/motorways/gates.ts')
for(const file of process.argv.slice(2)){
 const city=JSON.parse(readFileSync(file)).capital
 const theme=['alpine','badlands','ice'][city.gate[6]],ways=city.motorways.map(r=>route(city,r))
 const state=orbits(city),index=guideBoards(ways,state),counts={},combos=new Map()
 for(const {road,intervals,lifts}of ways){
  const rows=index.get(road)
  for(const [i,p]of road.entries()){
   if(p[4]!==1){assert.ok(!rows.get(i));continue}
   const plate=rows.get(i)
   assert.equal(plate.length,2)
   for(const [k,id]of plate.entries()){
    counts[id]=(counts[id]??0)+1
    const hand=k?-1:1
    const next=state.loops.flatMap((r,id)=>r.joints.flatMap(q=>{
      if(q.hand!==hand||city.motorways[q.road]!==road)return []
      const d=hand*((intervals[q.station]+intervals[q.station-1])/2-intervals[i])
      return d<110||d>1550?[]:[{id,d}]
    })).sort((a,b)=>a.d-b.d)
    assert.equal(id,next.length?'R'+(next[0].id+1):lifts?'LIFT':'EXIT')
   }
   combos.set(plate.join(),plate)
  }
 }
 for(const pair of combos.values())for(let level=0;level<3;level++){
  const w=new Works()
  gantry(w,theme,level,pair)
  const {pos,norm,idx,finish}=w.g
  const read=[0,0]
  for(let j=0;j<pos.length;j+=3){
   if(pos[j+1]<6.648||pos[j+1]>7.87||Math.abs(pos[j])<.78)continue
   const side=Math.sign(pos[j])
   if(side*norm[j]>.9&&side*pos[j+2]<0)read[side>0?1:0]++
  }
  assert.ok(read.every(n=>n>40),JSON.stringify([theme,pair,level,read]))
  assert.ok(finish.every(Number.isFinite)&&idx.length>0)
 }
 console.log(file,theme,counts,combos.size,'two-sided programmes')
}
