import type { Yard } from '../../urban/admiralty/works'
import { interval, type Volume } from './plan'
import { coat, seat, pier } from '../summits/section'
import { hood } from '../summits/duct'
import { casting, warning } from '../summits/copperCast'
import { way } from './derrickBridge'
import { lift, lower, upper } from './derrickLift'
import { amber, armour, blue, brass, carbon, enamel, hoist as x, machined, oxide,
  side, soot, steps, studs, walk, wear, webSteel, wheel, z0 as z } from './derrickStock'

const sheaves=[x-55,x+55],falls=[z-18.8,z+18.8]
export function loadBoxes() {
  const out:Volume[]=[
    interval(x-106,x+106,z-32,z+32,58,84),
    interval(x-78,x+78,z-74,z+74,upper+324,upper+364),
    interval(x+22,x+72,z+66,z+84,lower+244,upper+348),
    interval(x+17,x+75,z+55,z+101,lower+214,lower+252),
  ]
  for(const u of sheaves)for(const v of falls){
    // Include the two short ferrules just above each lower block.
    out.push(interval(u-10,u+10,v-7,v+7,81,100.66))
    // Two separate falls. Collision never closes the space between
    // widely spaced blocks, including at the corners of the plate.
    for(const s of [-1,1]){
      const a=u+s*5.46
      out.push(interval(a-.72,a+.72,v-.72,v+.72,88,upper+346))
    }
  }
  return out
}

function blocks(d:Yard,top:Yard,u:number,v:number) {
  wheel(d,u,88.82,v,5.48,false,wear)
  wheel(top,u,344.72,v,5.48,false,machined)
  for(const t of [-1,1]){
    const a=u+t*5.46,b=v+t*4.42
    // Bundled rope is kept at its drawn diameter at every range.
    d.t.pipe(soot,[a,88.27,v],[a,upper+345.28,v],.687,12)
    coat(d,oxide,[u-8.3,u+8.3,78.77,94.63,b-.76,b+.76],3.51)
    coat(top,webSteel,[u-8.47,u+8.47,335.61,351.44,b-.79,b+.79],3.8)
    if(!d.mid)continue
    for(const y of [88.82,upper+344.72])
      d.t.pipe(armour,[u,y,b+t*.61],[u,y,b+t*1.67],3.39,steps(d))
    if(d.fine)for(const y of [99.4,upper+333.7])
      d.t.pipe(machined,[a,y-1.22,v],[a,y+1.22,v],.911,12)
  }
}

// Vacuum plates remain inside the independent outer locking jaws.
// The deep crossheads and the two long beams are visible from below.
function spreader(d:Yard) {
  for(const s of [-1,1]){
    const a=z+s*18.8
    coat(d,blue,[x-104.77,x+104.77,69.73,80.86,a-5.23,a+5.23],4.17)
    coat(d,wear,[x-102,x+102,69.26,71.04,a-6.36,a+6.36],.73)
    for(const u of sheaves)
      seat(d,carbon,[u-12.86,u+12.86,79.16,82.16,a-6.61,a+6.61],2.49)
    for(const t of [-1,1]){
      const u=x+t*97.63
      seat(d,oxide,[u-5.86,u+5.86,62.84,82.52,a-6.32,a+6.32],2.56)
      seat(d,soot,[u-4.21,u+4.21,58.46,64.13,a-4.21,a+4.21],1.33)
      seat(d,wear,[u-6.12,u+6.12,58.12,59.47,a-5.49,a+5.49],.91)
      const v=a+s*6.56
      coat(d,amber,[u-3.07,u+3.07,76.13,77.41,v-.43,v+.43])
    }
  }
  for(const u of [x-83.71,x-34.62,x+34.62,x+83.71]){
    seat(d,carbon,[u-7.44,u+7.44,66.37,74.66,z-30.61,z+30.61],3.08)
    for(const s of [-1,1]){
      const v=z+s*12.6
      seat(d,machined,[u-5.14,u+5.14,63.42,67.21,v-6.72,v+6.72],1.94)
      seat(d,webSteel,[u-15.29,u+15.29,60.24,63.87,v-8.28,v+8.28],2.19)
      seat(d,soot,[u-14.21,u+14.21,58.26,60.43,v-7.61,v+7.61],1.83)
      if(!d.mid)continue
      for(const q of [-1,1]){
        const a=u+q*9.3
        seat(d,brass,[a-2.12,a+2.12,63.69,65.54,v-4.52,v+4.52],.63)
      }
    }
  }
  seat(d,oxide,[x-23,x+23,70.26,82.41,z-15.41,z+15.41],4.62)
  hood(d,x,76.2,z+24.03,31.66)
  for(const s of [-1,1]){
    const v=z+s*11.23
    seat(d,wear,[x-87,x+87,72.61,76.32,v-1.96,v+1.96],1.19)
    if(d.mid)for(const u of [x-66,x-43,x+43,x+66]){
      seat(d,webSteel,[u-2.67,u+2.67,75.42,78.34,v-2.8,v+2.8],.88)
    }
  }
}

function trolley(d:Yard) {
  for(const s of [-1,1]){
    const v=way(s)
    for(const t of [-1,1]){
      const a=x+t*56
      for(const i of [-1,1])wheel(d,a+i*6.36,330.45,v,4.88,false,carbon)
      for(const j of [-1,1]){
        const b=v+j*4.24
        coat(d,webSteel,[a-12.5,a+12.5,327.4,337.93,b-.85,b+.85],2.18)
      }
    }
    seat(d,blue,[x-72.48,x+72.48,336.39,346.83,v-12.46,v+12.46],3.18)
    seat(d,wear,[x-69.38,x+69.38,346.11,348.71,v-13.14,v+13.14],2.61)
    const u=x+s*66.9
    seat(d,carbon,[u-6.32,u+6.32,334.22,341.14,z-55.8,z+55.8],2.6)
    const b=x+s*44.23
    seat(d,armour,[b-6.86,b+6.86,334.57,341.49,z-49.66,z+49.66],1.66)
    walk(d,x-63.34,x+63.34,348.96,v+s*14.41,s)
    for(const a of [-1,1]){
      const p=x+a*55
      const t=z+s*28.91
      seat(d,oxide,[p-10.31,p+10.31,337.31,349.17,t-5.86,t+5.86],2.43)
      d.t.pipe(wear,[p,344.72,t-6.24],[p,344.72,t+6.24],3.72,steps(d))
    }
    // Reduction gear and a long independently flanged winding barrel.
    const p=z+s*16.13
    d.t.pipe(soot,[x-42.12,344.65,p],[x+42.12,344.65,p],7.84,steps(d))
    for(const t of [-1,1]){
      const j=x+t*32.41
      d.t.pipe(wear,[j-1.16,344.65,p],[j+1.16,344.65,p],9.68,steps(d))
      if(d.mid)for(let i=0;i<5;i++){
        const a=x+t*(5.17+i*5.66)
        d.t.pipe(carbon,[a-.54,344.65,p],[a+.54,344.65,p],8.15,steps(d))
      }
    }
  }
  casting(d,armour,x,347.96,357.64,76.54,z+37.14,z+56.1,3.1,.92)
  hood(d,x,354.31,z+56.1,38.71)
  warning(d,x-26.66,z+46.38,357.31,5.73,1.09)
}

// The control cabin hangs on the near face. Its window returns run
// around the end of the cabin, with a continuous footway beneath them.
function cab(deck:Yard,d:Yard,top:Yard) {
  const t=x+46.86
  for(const s of [-1,1]){
    const u=t+s*14.27
    seat(deck,carbon,[u-3.14,u+3.14,lower+242.21,upper+346.16,z+69.54,z+77.31],1.31)
    seat(top,oxide,[u-3.69,u+3.69,338.29,346.1,z+56.16,z+72.37],1.52)
    const points:[number,number][]=[[z+69.7,315.67],[z+76.64,322.61],
      [z+76.64,342.38],[z+69.7,342.38]]
    side(top,blue,u,7.34,points)
    if(d.mid){
      coat(deck,wear,[u-1.87,u+1.87,lower+257.71,upper+309.82,z+77.19,z+78.36],1.43)
      studs(deck,u,lower+315.14,z+78.36,2.7,102.69)
    }
  }
  pier(d,armour,[t-21.72,t+21.72,216.86,246.93,z+58.71,z+95.82],4.2,1.26,{
    front:[[223.77,238.93,'view',2.31]],west:[[225.41,237.52,'view',2.44]],
    east:[[225.41,237.52,'view',2.44]],
  })
  seat(d,blue,[t-24.34,t+24.34,214.44,218.31,z+56.33,z+99.61],3.53)
  walk(d,t-19.86,t+19.86,218.61,z+98.22,1)
  hood(d,t,242.19,z+95.82,25.66,false)
  coat(d,enamel,[t-6.72,t+6.72,220.26,221.72,z+95.63,z+96.11])
}

export function load(d:Yard) {
  const top=lift(d,upper)
  spreader(d)
  trolley(top)
  cab(d,lift(d,lower),top)
  for(const u of sheaves)for(const v of falls)blocks(d,top,u,v)
}
