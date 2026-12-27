import { fleet } from './fleet.ts'
import { linkHeight } from './connector.ts'
import { spine } from './tug-body.ts'
import { tracks, tyres } from './bogie.ts'
import { tugCanal } from './tug-canal.ts'
import { tugIce } from './tug-ice.ts'
import { tugDust } from './tug-dust.ts'

export const tug=fleet('platform-tug',[1.76,2.94,1.978],{
  use:'Transfer rolls, refrigerated deliveries or reclaimed brine. Back the DC service socket onto the shore pedestal. Clear the draw pin and flanks before towing.',
  clearance:[.712,.773,1.936,.816],
  sockets:[
    {name:'power',at:[0,linkHeight,-1.47],normal:[0,0,-1]},
    {name:'draw-pin',at:[0,.496,1.337],normal:[0,1,0]},
  ],
},a=>{
  if(a.ice)tracks(a)
  else tyres(a)
  spine(a)
  if(a.ice)tugIce(a)
  else if(a.dust)tugDust(a)
  else tugCanal(a)
})
