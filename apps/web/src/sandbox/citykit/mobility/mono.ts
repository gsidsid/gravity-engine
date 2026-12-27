import { chassis } from './chassis.ts'
import { asset } from '../asset.ts'
import { yard } from './coachwork.ts'

export const mono = asset('micro-transit','micro-transit-outrigger-monowheel',[.764,.99,1.158],{
  use:'Park with both outriggers down and the steering yoke facing the lane. Leave either side open to mount.',
  clearance:[.72,.33,1.27,1.08],
  sockets:[
    {name:'contact',at:[0,0,-.048],normal:[0,-1,0]},
    {name:'rear-lamp',at:[0,.63,-.377],normal:[0,0,-1]},
  ],
},(w,theme,fine)=>{
  const a=yard(w,theme,fine)
  chassis(a,[0,.361,-.048],.361,a.ice?.091:a.dust?.124:.073)
})
