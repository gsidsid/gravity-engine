import { asset } from '../asset.ts'
import { yard } from './coachwork.ts'
import { ferryAlpine } from './ferry-alpine.ts'
import { ferryIce } from './ferry-ice.ts'
import { ferryDust } from './ferry-dust.ts'

// The tow line and landing height are shared across all surface conditions.
export const punt=asset('micro-transit','micro-transit-crosscut-ferry',[4.32,3.64,3.24],{
  use:'Align the cable with the X axis of a canal or ice track. Meet a +Z jetty at 0.563 m above the keel. Board at the gap between the rails.',
  clearance:[1.52,.42,2.21,.85],
  sockets:[
    {name:'haul-west',at:[-2.158,.317,0],normal:[-1,0,0]},
    {name:'haul-east',at:[2.158,.317,0],normal:[1,0,0]},
    {name:'boarding-lip',at:[0,.5625,1.8195],normal:[0,0,1]},
  ],
},(w,theme,fine)=>{
  const a=yard(w,theme,fine)
  if(a.ice)ferryIce(a)
  else if(a.dust)ferryDust(a)
  else ferryAlpine(a)
})
