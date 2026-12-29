// Hosted only. Compare the finite highway register to traffic actually
// emitted by the chart at several times, sampling each lane once per duty.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {coachSlot,chassis,coachworks}=await library('mobility/workshop/identity.ts')
const {roadDye,pigments}=await library('mobility/workshop/dyes.ts')
const {streetPlan}=await library('projectors/plan.ts')
const {route,departures}=await library('../urban/motorways/timetable.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]]

const ids=Object.keys(pigments).map(Number)
const stats=Object.fromEntries(ids.map(id=>[id,{
 id,name:coachworks[id-6],eligible:[0,0,0,0,0],road:[0,0,0,0,0],single:[],
 instances:0
}]))
for(const id of ids)for(let k=1;k<=230;k++){
 const base=chassis(id)
 if(coachSlot(base,k,true)!==id)continue
 const d=roadDye(id,k)
 assert.equal(roadDye(id,k,true),0)
 assert(Number.isInteger(d)&&d>=0&&d<5)
 assert.equal(roadDye(id,k),d)
 stats[id].eligible[d]++
 stats[id].single.push([k,d])
}
for(const road of city.motorways??[]){
 const chart=route(city,road)
 const observer={visible:()=>true}
 const rides=departures([chart],observer,()=>{})
 const steps=Math.ceil(chart.length/1750)
 for(const t of [0,95,172,468.5]){
  const seen=new Set()
  for(let k=0;k<steps;k++){
   const s=((k+.5)/steps-.5)*chart.length
   const eye={x:chart.x+s*chart.c,z:chart.z-chart.s*s,y:chart.y}
   for(const {number,id,p} of rides(t,eye)){
    const slot=coachSlot(id,number,true),q=stats[slot]
    if(!q)continue
    const key=[t,p.x,p.z,number].join('/')
    if(seen.has(key))continue
    seen.add(key)
    assert(number>=1&&number<=230)
    const dye=roadDye(slot,number)
    assert(pigments[slot][dye]>0)
    q.road[dye]++
    q.instances++
   }
  }
 }
}
for(const id of ids){
 const {name,eligible,instances,road,single}=stats[id]
 const total=eligible.reduce((a,b)=>a+b)
 const launch=eligible[0],stock=eligible.slice(1)
 assert.equal(launch,Math.ceil(total/3))
 assert(Math.min(...stock)>0&&Math.max(...stock)-Math.min(...stock)<=1)
 const fraction=instances?Math.max(...road)/instances:0
 console.log(theme,id,name,eligible.join(','),road.join(','),instances,instances?Math.round(100*fraction)+'%':'local route')
 if(instances>60)assert(fraction<.49,name+' dominant swatch')
 const p=pigments[id]
 assert.equal(p.length,5);assert.equal(new Set(p).size,5)
 for(let n=1;n<=769;n++){
  const slot=roadDye(id,n)
  assert(p[slot]>=0 && p[slot]<=0xffffff)
  assert.equal(roadDye(id,n,true),0)
 }
 if(id===17)console.log(name+' slots',single.map(p=>p.join(':')).join(' '))
}
writeFileSync('paint-register.json',JSON.stringify(stats))
