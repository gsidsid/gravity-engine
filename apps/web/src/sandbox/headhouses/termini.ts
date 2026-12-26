// The trunk can be the legacy generated centreline or the worker's
// physically graded road. Do not modify either graph or reschedule its
// vehicles. Annotate only the copy packed for terrain paint.
import type {LandData} from '../land/field'
import {aprons} from '../berths/reserve.ts'
import {entrances} from '../districts/entrances.ts'
import {receiving} from '../districts/courtyard.ts'
import {stops as kinds,terminal} from '../districts/guides.ts'

const {pickup,transfer,gate}=kinds
type Point=readonly [number,number]
const key=(p:Point)=>Math.round(p[0]*100)+'/'+Math.round(p[1]*100)

// Starts and finishes are independent, because a transfer stand can back
// directly onto a hub.
export function destinations<T extends {a:Point;b:Point}>(data:LandData,sections:readonly T[]){
 const stops = new Map<string,number>()
 for(const lot of data.districts??[]){
   if(lot.openGround&&!lot.outpost)stops.set(key(receiving(lot)),pickup)
 }
 for(const {x,z} of aprons(data.theme,data.districts))stops.set(key([x,z]),transfer)
 for(const [x,z] of entrances(data.theme))stops.set(key([x,z]),gate)
 // A duplicate coordinate in the middle of a through street is a
 // junction. Never paint a parking court across an active through route.
 const degree=new Map<string,number>()
 for(const {a,b} of sections)for(const p of [a,b]){
   const k=key(p)
   if(stops.has(k))degree.set(k,1+(degree.get(k)??0))
 }
 const read=(p:Point)=>degree.get(key(p))===1?stops.get(key(p))??0:0
 return sections.map(line=>{
   const service=terminal(read(line.a),read(line.b))
   return service ? {...line,service}:line
 })
}
