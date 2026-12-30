import type { Yard } from '../../urban/admiralty/works'
import type { Tier } from '../fabric/mast'
import { basalt, coat, pier, seat, trench } from './section'
import { hood } from './duct'
import { alloy, bloom, casting, oil, slag, warm } from './copperCast'
import { furnace } from './copperFurnace'
import { launch } from './copperLaunch'
import { shuttle } from './copperHoist'

// Keep the surveyed bearings continuous through the working frontage.
// Only the rear wall and the outboard returns are exposed to the city.
function footing(d:Yard,x:number,tier:Tier,dock:boolean) {
  const [lo,hi,u,v]=tier
  const flank:[number,number,'return'|'office'|'view',number][]=dock?
    [[25,38,'view',9],[49,74,'return',21]]:
    [[18,31,'view',13],[45,67,'return',19],[86,99,'office',14]]
  pier(d,dock?slag:basalt,[x-u,x+u,lo,hi,-14-v,-14+v],11.38,2.03,{
    [dock?'west':'east']:flank,
    rear:dock?[[25,43,'return',17],[68,80,'office',15],[83,91,'view',18]]:
      [[32,46,'view',14],[53,68,'office',13],[103,128,'return',14],[159,171,'view',13]],
  })
}

// One enclosed staff gallery over a separate live lifting carriage.
// The wide strip of sky remains open above the lower crane runway.
function exchange(d:Yard) {
  const x=4.496
  pier(d,oil,[-54.73,66.83,391,417.09,-30.87,14.71],4.62,1.12,{
    front:[[399,412.71,'view',14.21]],rear:[[402.8,411.38,'office',14.44]],
  })
  seat(d,d.lip,[-45.41,57.67,416.82,417.86,-26.74,12.68],2.51)
  for(const s of [-1,1]){
    const z=24+s*13.48
    seat(d,oil,[-44.17,64.67,276.4,283.88,z-4.16,z+4.16],1.82)
    seat(d,bloom,[-42.63,63.56,273.51,276.64,z-2.23,z+2.23],1.06)
    seat(d,alloy,[-42.33,62.81,273.16,274.02,z-3.07,z+3.07],.67)
    seat(d,trench,[x-12.75,x+12.75,268.62,275.3,z-6.12,z+6.12],2.41)
  }
  seat(d,basalt,[x-11.73,x+11.73,265.33,272.01,5.63,42.34],2.86)
  seat(d,oil,[x-9.16,x+9.16,263.03,265.94,13.82,34.76],1.83)
  for(const s of [-1,1])for(const k of [-1,1]){
    const a=x+7.13*s,b=24+6.71*k
    d.t.pipe(trench,[a,220.38,b],[a,263.28,b],.74,d.fine?16:12)
    if(!d.mid)continue
    d.t.pipe(alloy,[a,257.27,b],[a,263.17,b],1.19,d.fine?16:12)
    d.t.pipe(bloom,[a,219.17,b],[a,224.87,b],1.44,d.fine?16:12)
  }
  casting(d,slag,x,209.28,221.11,23.68,13.56,34.42,3.66,.96)
  seat(d,oil,[x-13.06,x+13.06,205.69,209.61,11.71,36.31],2.38)
  seat(d,warm,[x-7.77,x+7.77,205.31,205.96,18.66,29.37],1.34)
  hood(d,x,217.22,34.42,16.31)
  if(!d.mid)return
  for(const s of [-1,1]){
    const b=x+33.73*s
    coat(d,trench,[b-5.11,b+5.11,393,397.84,14.44,16.84],1.31)
    hood(d,b,395.86,16.84,8.34)
    const j=x+8.12*s
    coat(d,d.spine,[j-1.56,j+1.56,210.63,215.65,34.08,35.94],.83)
  }
}

export function copper(d:Yard,east:Tier,west:Tier) {
  footing(d,143,east,false)
  footing(d,-134,west,true)
  launch(d,143)
  furnace(d,-134)
  shuttle(d)
  exchange(d)
}
