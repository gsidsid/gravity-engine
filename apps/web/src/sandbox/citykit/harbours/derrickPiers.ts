import type { Yard } from '../../urban/admiralty/works'
import { seat, coat, pier } from '../summits/section'
import { hood } from '../summits/duct'
import { casting } from '../summits/copperCast'
import { interval, type Volume } from './plan'
import { lower, pitch } from './derrickLift'
import { armour, blue, brass, carbon, machined, oxide, run, side, soot, studs, walk, wear, webSteel, z0 } from './derrickStock'

const splice=198.86
const landing=splice+2*pitch
const sense=(i:number,fixed:boolean)=>(i%2===0)===fixed?1:-1

// The legs land on the original bogie centres. Match the 45 degree
// lattice to the interval survey, including the space under the ties.
export function trestleBoxes(x:number):Volume[] {
  const fixed=x===run[0],out:Volume[]=[]
  for(let i=0;i<=3;i++){
    const y=splice+pitch*i
    if(i)out.push(interval(x-18,x+18,z0-79,z0+79,y-5.43,y+6.09))
    if(i===3)break
    const step=pitch/4,s=sense(i,fixed)
    for(let j=0;j<4;j++){
      const v=z0+s*(pitch/2-step*(j+.5))
      out.push(interval(x-15,x+15,v-step/2-11,v+step/2+11,y+step*j,y+step*(j+1)))
    }
  }
  if(fixed)out.push(interval(x-19,x+19,z0+88,z0+111,landing-7,landing+18))
  return out
}

// Opposing webs transmit braking loads through the two sides of each
// tower. Flanges wrap around the plates and return into a level tie.
function webbing(d:Yard,x:number,y:number,s:number) {
  const section=(offset:number,r:number,t:number):[number,number][]=>{
    const a=z0+s*(pitch/2-t)+offset,b=z0-s*(pitch/2-t)+offset
    return [[a-r,y+t],[a+r,y+t],[b+r,y+pitch-t],[b-r,y+pitch-t]]
  }
  side(d,carbon,x,18.74,section(0,9.21,1.34))
  for(const q of [-1,1]){
    side(d,webSteel,x,28.16,section(q*9.05,1.49,1.56))
    if(d.mid)side(d,blue,x+q*9.64,1.33,section(0,1.79,2.03))
  }
}

// Each shipping splice carries an external soleplate and a pair of
// load keys. The large open shaft in the west leg is the line of the
// rack lift, with its carriage parked at the second maintenance deck.
function mast(d:Yard,x:number,s:number,fixed:boolean) {
  const z=z0+s*77,r=fixed?16.84:14.67
  const cap=lower+(fixed?218.74:205.38)
  seat(d,carbon,[x-r,x+r,195.27,cap,z-14.23,z+14.23],3.64)
  for(const q of [-1,1]){
    const t=x+q*r
    seat(d,fixed?blue:webSteel,[t-2.41,t+2.41,196.03,cap-1.46,z-13.48,z+13.48],1.29)
    const a=t+q*2.28
    seat(d,wear,[a-.74,a+.74,201.98,cap-6.32,z-6.91,z+6.91],.56)
  }
  for(let i=0;i<=3;i++){
    const y=splice+i*pitch
    seat(d,webSteel,[x-r-4.32,x+r+4.32,y-4.72,y+5.18,z-18.31,z+18.31],4.51)
    if(!d.mid)continue
    for(const q of [-1,1]){
      const a=x+q*(r+4.21)
      seat(d,i===2?oxide:carbon,[a-1.51,a+1.51,y-6.14,y+6.46,z-9.63,z+9.63],1.19)
    }
  }
  if(fixed&&s>0)return
  for(let i=0;i<3;i++){
    const h=splice+i*pitch
    casting(d,fixed?webSteel:oxide,x,h+7.13,h+pitch-6.17,22.33,z+s*13.86,z+s*17.03,5.37,1.43)
    const p=z+s*17.17
    coat(d,carbon,[x-4.72,x+4.72,h+14.21,h+pitch-13.08,p-.65,p+.65],3.17)
    if(!d.mid)continue
    for(const y of [h+19.88,h+pitch-18.17]){
      coat(d,wear,[x-5.25,x+5.25,y-2.19,y+2.19,p-.48,p+1.23],.82)
      if(s>0)studs(d,x,y,p+1.23,7.36,2.55)
    }
  }
}

function serviceLift(d:Yard,x:number) {
  const z=z0+77,y=landing
  for(const s of [-1,1]){
    const u=x+s*6.15
    seat(d,webSteel,[u-1.66,u+1.66,196.71,569.24,z+13.91,z+20.47],.72)
    seat(d,machined,[u-.93,u+.93,197.43,568.68,z+20.16,z+21.74],.36)
    if(d.mid)for(let i=0;i<3;i++){
      const h=splice+pitch*(i+.5)
      seat(d,wear,[u-2.74,u+2.74,h-2.32,h+2.32,z+13.19,z+19.81],1.22)
    }
  }
  seat(d,carbon,[x-17.07,x+17.07,y-2.31,y+.21,z+12.28,z+31.78],2.53)
  walk(d,x-16.28,x+16.28,y+.52,z+31.56,1)
  for(const q of [-1,1]){
    const a=x+q*12.73
    side(d,blue,a,2.41,[[z+13.62,y-6.78],[z+21.35,y-6.78],[z+26.18,y-1.95],[z+13.62,y-1.95]])
  }
  pier(d,armour,[x-9.76,x+9.76,y-.13,y+12.4,z+20.57,z+29.29],2.17,.78,{
    front:[[y+3.81,y+8.93,'view',2.16]],west:[[y+2.96,y+9.62,'shutter',.93]],
    east:[[y+2.96,y+9.62,'shutter',.93]],
  })
  seat(d,oxide,[x-8.38,x+8.38,y+12.12,y+16.11,z+19.41,z+27.73],2.1)
  hood(d,x,y+10.61,z+29.29,11.17)
  if(!d.mid)return
  coat(d,soot,[x-6.51,x+6.51,y+12.77,y+15.56,z+27.56,z+27.91],.64)
  for(const s of [-1,1]){
    const u=x+s*5.09
    coat(d,brass,[u-1.08,u+1.08,y+13.42,y+14.87,z+27.83,z+28.23],.42)
  }
}

export function trestle(d:Yard,x:number) {
  const fixed=x===run[0]
  for(const s of [-1,1])mast(d,x,s,fixed)
  for(let i=0;i<=3;i++){
    const y=splice+pitch*i
    seat(d,blue,[x-13.86,x+13.86,y-4.31,y+5.64,z0-77.96,z0+77.96],3.79)
    seat(d,carbon,[x-15.82,x+15.82,y-5.23,y-2.74,z0-65.68,z0+65.68],2.46)
    if(i<3)webbing(d,x,y,sense(i,fixed))
  }
  if(fixed)serviceLift(d,x)
}
