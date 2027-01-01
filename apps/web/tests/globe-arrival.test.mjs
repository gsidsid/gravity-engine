import test from 'node:test'
import assert from 'node:assert/strict'
import {directionOn,offsetOn,reseat,shipLocation} from '../src/sandbox/simulation/stations.ts'
import {goTo,globe} from '../src/sandbox/simulation/body.ts'
import {worldFor,siteFor,portSeen} from '../src/sandbox/simulation/worlds.ts'
import {ports} from '../src/sandbox/simulation/home.ts'
import {preset} from '../src/sandbox/simulation/schema.ts'
import {roadSite} from '../src/sandbox/simulation/roadPlan.ts'
import {scale} from '../src/sandbox/simulation/frames.ts'
import {selectedStand} from '../src/sandbox/berths/operations.ts'
import {restartSetup} from '../src/sandbox/simulation/launch.ts'

const incoming=preset('entry')
goTo(incoming)
const state=(place,east=0,south=0,height=4000)=>({
 position_m:scale(directionOn(place,east,south),globe.radius_m+height),
 time_s:0,velocity_m_s:[0,0,0],fuel_kg:1000,
})
for(const city of ['spaceport','snowport','dustport']){
 const port=siteFor(city)
 const expected=worldFor(preset(city))
 test(city+' is solid for approaches from space and from every other origin',()=>{
   const inbound=state(port.place,-32000)
   assert.deepEqual(shipLocation(state(port.place)),port.place)
   for(const start of ['entry','station','forest','marsh','badlands','snowport','spaceport','dustport']){
     const s=preset(start)
     const next=reseat(s,inbound,4000)
     assert.deepEqual(worldFor(next),expected,start)
     assert.deepEqual(roadSite(worldFor(next)),expected)
     assert(Math.abs(offsetOn(next.place,inbound)[0]+32000)<1e-6)
     assert(selectedStand({...next,stand:'P1'}))
     assert.equal(reseat(next,inbound,4000),next)
   }
 })
 test(city+' admits the arriving ship once and keeps the chart across small reversals',()=>{
   let s=incoming
   assert.equal(reseat(s,state(port.place),180000),s)
   s=reseat(s,state(port.place,132000),30000)
   assert(!worldFor(s).port&&worldFor(s).town)
   assert.deepEqual(portSeen(worldFor(s)),expected)
   for(const [distance,own] of [[118000,false],[116000,true],[118000,true],[121000,true],[125500,true],[127000,false],[120000,false],[116000,true]]){
     s=reseat(s,state(port.place,distance),30000)
     assert.equal(worldFor(s).port,own,String(distance))
   }
   const far=reseat(s,state(port.place,196000),4000)
   assert(!worldFor(far).town&&!worldFor(far).port)
 })
 test(city+' releases a visiting assignment on departure and preserves a home assignment',()=>{
   const start=state(port.place,2000),end=state(port.place,127000)
   for(const mission of ['meadow','entry','dustport','spaceport','snowport']){
     const assigned={...reseat(preset(mission),start,4000),stand:'P1'}
     assert(selectedStand(assigned))
     const away=reseat(assigned,end,4000)
     assert.equal(away.stand,mission===city?'P1':undefined)
     assert.equal(reseat(away,start,4000).stand,away.stand)
     assert.deepEqual(restartSetup(away),mission===city?assigned:away)
     assert.equal(assigned.stand,'P1')
   }
 })
 test(city+' acquires solid outer wards on a low approach without changing support at the first edge',()=>{
   const origin=shipLocation(state(port.place,117100))
   const town={...preset('meadow'),place:origin}
   assert(worldFor(town).town)
   assert.equal(reseat(town,state(port.place,116000),500,4),town)
   const solid=reseat(town,state(port.place,113900),500,4)
   assert.deepEqual(worldFor(solid),expected)
   assert.equal(reseat(solid,state(port.place,116000),500,4),solid)
 })
}
test('coordinate lookup is independent of the flight name and does not create more planets',()=>{
 for(const city of ports){
   const [a,b]=city.place
   const p=[a+100000,b+50000]
   const look=worldFor({...incoming,place:p})
   assert(!look.port&&look.town)
   for(const tag of ['dune','snowport','forest','badlands','ice','spaceport','marsh'])assert.deepEqual(worldFor({...preset(tag),place:p}),look)
 }
 const afterQuarter=shipLocation({...state([0,0]),time_s:Math.PI/2/globe.spin_rad_s})
 assert.deepEqual(afterQuarter,[0,-90e6])
})
