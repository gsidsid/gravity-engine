import type { Yard } from '../../urban/admiralty/works'
import { X, Y, Z } from '../../vessel/geometry'
import { interval } from './plan'
import { coat, pier, seat, web } from '../summits/section'
import { hood } from '../summits/duct'
import { warning } from '../summits/copperCast'
import { lift, upper } from './derrickLift'
import { armour, blue, brass, carbon, machined, oxide, soot, steps, studs, wear, wheel } from './derrickStock'

const x=-1073,z=-49,t=-1272
export const jibBoxes=[
  interval(-1108,-997,-107,-18,upper+320,upper+401),
  interval(-1338,-1044,-64,-34,upper+355,upper+398),
  interval(t-17,t+17,z-14,z+14,upper+345,upper+371),
  interval(t-8,t+8,z-3,z+3,206,upper+358),
  interval(t-12,t+13,z-8,z+8,176,218),
]

// A much smaller service jib picks motors off the trolley without
// disturbing the main lift. This one can slew on a steel ring bearing.
function pedestal(d:Yard) {
  const n=d.fine?32:d.mid?24:16
  seat(d,carbon,[x-31.71,x+25.16,321.77,331.71,-106.41,-22.71],5.12)
  seat(d,blue,[x-22.16,x+22.16,330.68,337.11,z-23.16,z+23.16],5.42)
  d.t.turn(wear,[x,0,z],[[336.76,20.51],[340.19,20.51],[341.64,19.06],[341.64,0]],n,[Y,Z,X])
  d.t.pipe(soot,[x,341.28,z],[x,343.74,z],17.37,n)
  seat(d,oxide,[x-14.19,x+14.19,343.45,366.34,z-14.58,z+14.58],3.63)
  pier(d,armour,[-1104.81,-1075.29,343.71,361.71,-45.61,-21.1],3.45,.82,{
    front:[[348,357.11,'view',2.13]],west:[[347.74,356.91,'view',2.33]],
  })
  hood(d,-1090.29,359.12,-21.1,15.13)
  // Counterweight slabs are locked through the rear cheek.
  seat(d,blue,[-1047.61,-1001.41,356.58,363.89,z-14.12,z+14.12],3.27)
  for(let i=0;i<4;i++){
    const y=363.55+i*6.71
    seat(d,i===3?carbon:armour,[-1045.66,-1003.46,y,y+6.71,z-14.41,z+14.41],2.86)
  }
  for(const u of [-1037.72,-1011.74]){
    seat(d,carbon,[u-1.93,u+1.93,359.23,390.91,z-15.77,z+15.77],.65)
    seat(d,machined,[u-2.33,u+2.33,389.92,391.67,z-16.73,z+16.73],1.13)
  }
  warning(d,-1011.74,z,391.28,8.91,1.08)
  if(!d.mid)return
  for(let i=0;i<12;i++){
    const h=i*Math.PI/6,u=x+18.34*Math.cos(h),v=z+18.34*Math.sin(h)
    d.t.pipe(machined,[u,341.29,v],[u,342.54,v],.68,12)
  }
}

function arm(d:Yard) {
  const x0=-1331
  for(const s of [-1,1]){
    const u=z+s*8.72
    coat(d,blue,[x0-4,-1040,358.81,364.42,u-3.86,u+3.86],1.89)
    coat(d,oxide,[x0-2,-1040.23,380.24,385.74,u-3.57,u+3.57],2.36)
    for(let i=0;i<13;i++){
      const a=x0+i*21.5+2.78,b=a+15.94
      const v=i%2?380.3:364.36,h=i%2?364.36:380.3
      const path:[number,number][]=[[a-1.93,v],[a+1.93,v],[b+1.93,h],[b-1.93,h]]
      web(d,wear,i%2?path.reverse():path,u-2.4,u+2.4)
      if(!d.mid)continue
      const y=i%2?382.86:361.61
      coat(d,carbon,[a-5.74,a+.31,y-3.34,y+3.34,u+3.19,u+4.21],1.21)
      if(s>0&&d.fine)studs(d,a-2.61,y,u+4.21,3.18,4.71)
    }
  }
  for(const u of [-1328.34,-1119.61,-1054.42]){
    seat(d,carbon,[u-4.24,u+4.24,363.31,381.33,z-10.48,z+10.48],1.64)
  }
  warning(d,-1328.34,z+8.72,385.54,7.63,.93)
}

function tackle(d:Yard,top:Yard) {
  seat(top,wear,[t-15.82,t+15.82,354.73,362.84,z-12.36,z+12.36],2.63)
  coat(top,oxide,[t-12.64,t+12.64,346.51,356.84,z-7.74,z+7.74],2.13)
  hood(top,t,352.63,z+7.74,13.64)
  wheel(d,t,209.13,z,5.38,false,carbon)
  for(const s of [-1,1]){
    const u=t+s*5.34,a=z+s*4.71
    d.t.pipe(soot,[u,208.62,z],[u,upper+349.78,z],.46,12)
    coat(d,brass,[t-8.22,t+8.22,201.23,216.31,a-1.13,a+1.13],2.63)
    if(d.mid)d.t.pipe(machined,[t,209.13,a],[t,209.13,a+s*2.1],3.42,steps(d))
  }
  seat(d,wear,[t-6.17,t+6.17,198.19,204.44,z-6.73,z+6.73],1.08)
  // Three overlapping forgings form an open jaw. No hidden sheet
  // across the throat. A separate dark contact pad seats the sling.
  coat(d,carbon,[t-6.18,t+.88,182.37,199.62,z-3.54,z+3.54],2.15)
  coat(d,wear,[t-4.04,t+9.42,177.36,185.11,z-3.64,z+3.64],2.74)
  coat(d,carbon,[t+5.42,t+11.17,182.63,189.46,z-2.66,z+2.66],1.61)
  seat(d,soot,[t-.24,t+6.61,184.83,185.88,z-2.84,z+2.84],.73)
}

export function jib(d:Yard) {
  const top=lift(d,upper)
  pedestal(top)
  arm(top)
  tackle(d,top)
}
