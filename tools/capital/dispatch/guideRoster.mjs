// Optional independent attribution on the real #341 ice plan.
// node tools/capital/dispatch/guideRoster.mjs seatplan/live.json
// A shared approach pair has gauge 0/4. No candidate is reported as a
// positive identification unless both directions match sub-centimetre.
import {readFileSync,writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {route,departures}=await library('../urban/motorways/timetable.ts')
const {coachSlot}=await library('mobility/workshop/identity.ts')
const {lamps}=await library('../urban/fleet/schedule.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=streetPlan(source.capital??source)
if(city.gate[6]!==2){console.log('Only Frost #341 uses these registrations');process.exit(0)}
const camera={x:-10469.60644531246,y:829.48,z:-1379.6270751956063}
const xShift=-7669.6064453125-camera.x,zShift=1370.373046875-camera.z
const fixtures=[
 [[-7664.59347665,1326.19318617],[-7665.16393777,1331.22092663]],
 [[-7676.24122335,1352.56807274],[-7675.67076223,1347.54033228]],
]
const paths=city.motorways.filter(a=>a[0][3]===4318&&Math.abs(a[0][1]-828)<.12).map(a=>route(city,a))
if(!paths.length)throw Error('Frost #341 road not present')
const active=departures(paths,{visible:()=>true},()=>{})
const guide=new Float64Array(6)
function fit(time) {
  const sample=active(time,camera)
  const cars=[]
  for(const pair of fixtures) {
    let best=Infinity,vehicle
    for(const {p,id,number} of sample){
      if(Math.abs(p.x-camera.x)>20||Math.abs(p.z-camera.z)>86||Math.abs(p.y-camera.y)>4)continue
      const slot=coachSlot(id,number,true)
      const [gap,height,front,rear]=slot===17?coupeLamps:lamps[id]
      let error=0
      for(let k=0;k<2;k++){
        lampPair(guide,p,gap,height,k?rear-.085:front+.085,1/Math.hypot(1,p.grade))
        error+=Math.hypot(pair[k][0]-guide[0]-xShift,pair[k][1]-guide[2]-zShift)**2
      }
      if(error<best){
        best=error
        vehicle={slot,id,number,axis:[p.dx,p.dz],x:p.x,y:p.y,z:p.z,brake:p.brake,residual:Math.sqrt(error*.5)}
      }
    }
    if(!vehicle)return {time,error:Infinity}
    cars.push(vehicle)
  }
  return {time,error:Math.max(...cars.map(q=>q.residual)),cars}
}
const start=+(process.env.BEGIN||-2),end=+(process.env.END||360)
let best=fit(0)
if(best.error>.001){
  for(let i=start;i<=end;i+=.125){
    const point=fit(i)
    if(point.error<best.error)best=point
  }
  for(let step=.0625;step>1e-7;step/=2){
    for(const point of [fit(best.time-step),fit(best.time+step)])if(point.error<best.error)best=point
  }
}
const match=best.error<.01
console.log({match,best:JSON.stringify(best)})
writeFileSync('guideRoster.json',JSON.stringify({match,best},null,2))
if(!match)console.log('No positive registration in this clock interval. Do not assign a plate from appearance.')
