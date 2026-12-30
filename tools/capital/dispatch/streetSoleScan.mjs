// Hosted camera preflight, no client. Execute the same address picker and
// verify the four targets against the timetable and actual dispatch pair.
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import assert from 'node:assert/strict'
import {fleetSource,fleetViews} from './streetSoleLens.mjs'
import {root,library} from '../terrace/load.mjs'
const {streetPlan}=await library('projectors/plan.ts')
const {furnish,inventory}=await library('../urban/fittings.ts')
const {drive,timetable}=await library('../urban/carriageways/timetable.ts')
const {corridors,carriageway}=await library('../urban/carriageways/plan.ts')
const {chassis,coachSlot,coachworks}=await library('mobility/workshop/identity.ts')
const {sills}=await library('../urban/terraces.ts')
const {dispatch}=await library('../urban/carriageways/dispatch.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8'))
const city=streetPlan(raw.capital??raw),masks=sills(city),theme=['alpine','badlands','ice'][city.gate[6]]
const source=fleetSource(readFileSync(new URL('urban/carriageways.ts',root),'utf8'))
stripTypeScriptTypes(source)
const script=readFileSync(new URL('./streetSoleLens.mjs',import.meta.url),'utf8')
const deps={coachSlot,coachworks,photoInventory:inventory,photoFurnish:furnish,photoRoads:corridors,
  photoLanes:carriageway,photoSchedule:timetable,photoDrive:drive,photoSills:sills}
const body=script.slice(script.indexOf('function stands('),script.indexOf('// Compare the actual dynamic'))
const inspect=Function(...Object.keys(deps),body+';return stands')(...Object.values(deps))
const frames=fleetViews({r:city.motorways[0],gate:city.gate})
const go=f=>{while(true){const step=f.next();if(step.done)return step.value}}
const live=go(dispatch(city,theme,{visible:()=>true},masks))
const data=[]
for(const time of [0,27]){
 const candidates=inspect(city,theme,masks,time)
 for(const {fleet:{id,title}} of frames){
  const list=candidates[id]
  assert(list.length>0,title+' has no live candidate')
  let row
  for(const seed of list.slice(0,4)){
    const found=car=>car.id===chassis(id)&&car.number===seed.number&&coachSlot(car.id,car.number,false)===id&&
      Math.hypot(car.p.x-seed.p.x,car.p.y-seed.p.y,car.p.z-seed.p.z)<.0001
    for(let n=1;n<=40;n++){
      const current=live(time,seed.p).find(found)
      if(!current)continue
      const gap=current.p.y+current.deflection-city.wards[seed.ward][4]
      assert(gap>.0002&&gap<.0006,'street gap '+gap)
      row={time,title,slot:id,ward:seed.ward,ready:n,count:list.length,at:seed.at,gap}
      break
    }
    if(row)break
  }
  assert(row,title+' forecast not retained')
  console.log(JSON.stringify(row));data.push(row)
 }
}
writeFileSync('streetSoleScan.json',JSON.stringify(data,null,2))
