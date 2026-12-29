// Hosted, Node 24. Read real placements after plaza and garage leasing.
// node tools/capital/dispatch/courtLens.mjs seatplan/live.json
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {address,building}=await library('../urban/chart.ts')
const {garagePlot}=await library('garages/plan.ts')
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const raw=source.capital??source.site?.capital??source
const city=streetPlan(raw)
const town=city.gate[6],prefix=['range','copper','frost'][town]
const shots={
 92:[
   ['main',[1.21,1.661,-16.67],[-1.711,2.822,8.95],1.04],
   ['extract',[1.638,1.647,-3.933],[-4.012,3.363,1.371],.989],
   ['vault',[-.532,1.611,-1.755],[4.373,1.738,1.181],.974],
   ['counter',[.19,1.617,-1.946],[-4.41,1.576,.814],.899],
   ['carrier',[-1.907,1.646,6.798],[4.102,2.842,2.624],.887],
   ['paving',[-.86,1.614,-7.134],[.03,.028,-2.759],.902]
 ],
 99:[
   ['arches',[-1.71,1.661,11.67],[1.924,2.822,-7.16],1.04],
   ['hot',[.52,1.61,4.993],[-4.186,2.46,2.025],.992],
   ['cold',[-.521,1.61,4.993],[4.186,2.46,2.025],.992],
   ['wear',[-.62,1.61,7.893],[.053,.03,3.27],.961]
 ]
}
const reference=[
  [2693,[-2914.8545362,505.661,3180.0262104],[-2940.32303691,506.822,3184.05998779]],
  [15444,[7507.1206589,361.661,-4138.3591473],[7489.956833720001,362.822,-4129.804945039999]]
][town]
const pick=town===0?[92]:town===1?[99]:[92,99]
const set=[],all=[]
for(const f of pick){
  const selection=[]
  for(const [id,w] of city.wards.entries()){
    for(let i=w[8];i<w[8]+w[9];i++){
      const a=address(city,i)
      if(a[5]!==f||a[6]!==0||!a[4])continue
      const [x,z,,length,y,,c,s]=building(w,a)
      const place=([u,h,d])=>[x+c*u+s*d,y+h,z+c*d-s*u]
      const score=reference&&reference[0]===i?-1:Math.hypot(x-city.gate[0],z-city.gate[1])
      selection.push({score,w,i,id,place,length})
    }
  }
  selection.sort((a,b)=>a.score-b.score)
  const chosen=selection.find(q=>f!==99||garagePlot(raw,q.w)?.i!==q.i)
  if(!chosen){console.log(prefix,f,'no original court retained');continue}
  const {id,i,place,length}=chosen
  console.log(prefix,'ward',id,'address',i,'drawing',f,'occupied',selection.length)
  for(const [k,[name,eye,aim,fov]] of shots[f].entries()){
    assert(Math.abs(eye[0])<3.2&&eye[1]>1.58&&eye[1]<1.74&&Math.abs(eye[2])<length-2.9)
    let from=place(eye),at=place(aim)
    if(k===0&&reference&&reference[0]===i){
      const gap=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j]))
      const e=gap(from,reference[1]),d=gap(at,reference[2])
      console.log('survey error mm',1000*e,1000*d)
      assert(e<.0002&&d<.0002,'reference placement drift')
      // Submit the recorded anchor to full precision once surveyed.
      from=reference[1]
      at=reference[2]
    }
    const item={name:prefix+'-court-'+name,from,at,fov,metric:true,wait:166}
    all.push(item)
    const watch=town===2?f===92?[3,4]:[0,1]:[0,1,2]
    if(watch.includes(k))set.push(item)
  }
}
if(town!==2)assert(set.length===3,'source court unavailable')
console.log('default',set.map(x=>x.name),'full',all.length)
writeFileSync('court-'+prefix+'.json',JSON.stringify(set,null,2))
writeFileSync('court-'+prefix+'-all.json',JSON.stringify(all,null,2))
