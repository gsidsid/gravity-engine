import type {Yard,Pose} from '../port/fabrication'
import type {PortTheme} from '../berths/reserve'
import {technician} from '../port/crew'
import {skid} from '../servicing/skid'
import {can,pallet} from '../servicing/freight'
import {livery} from '../servicing/shop'
import {deck,serial,serialOffset} from './urban/deck'
import {buildings,rack} from './urban/passenger'
import {chart,skyportBounds} from './urban/survey'

export {skybridge} from './urban/crossing'
export {skybridgeBounds,skyportBounds,chart,type Point,type Box} from './urban/survey'

// Near and approach sectors own separate roots. Every drawing except
// the number plate is shared by all stands of that terminal family.
export function skyport(yard:Yard,x:number,y:number,z:number,turn:number,theme:PortTheme,close:boolean,id:number){
 if(!Number.isSafeInteger(id)||id<0)throw RangeError('Invalid passenger stand number')
 const info=skyportBounds(x,y,z,turn,theme)
 const place=(u=0,v=0,a=0):Pose=>[...info.point(u,0,v),turn+a]
 const key='Landing • '+theme+(close?' • terrace ':' • outline ')
 yard.order(key+'deck',g=>deck(g,theme,close),place())
 yard.order(key+'gallery',g=>buildings(g,theme,close),place())
 yard.order('Landing • number '+id,g=>serial(g,id),place(0,serialOffset,2))
 const [u,v]=chart[theme].service
 const s=u<0?1:-1
 const service=(east:number,south:number)=>place(u+south*s,v-east*s,s)
 yard.order(key+'shelter',g=>rack(g,theme,close),service(0,0))
 if(close){
   const paint=livery(theme)
   const site=theme==='alpine'?'range':theme==='ice'?'frost':'copper'
   const [a]=chart[theme].crew
   yard.order(key+'dispatch',g=>technician(g,site,0,true),place(a,39.172,1.893))
   yard.order(key+'attendant',g=>technician(g,site,1,true),place(a+1.963,39.816,2.53))
   yard.order(key+'baggage',g=>can(g,paint,true),service(-4.666,.847))
   yard.order(key+'feed',g=>skid(g,paint,true),service(.312,.614))
   yard.order(key+'spares',g=>pallet(g,paint,true),service(4.271,1.297))
 }
 return info
}
