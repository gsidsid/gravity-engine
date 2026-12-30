import type { Capital } from '../../berths/operations'
import type { Yard } from '../../urban/admiralty/works'
import { seat, coat, pier } from '../summits/section'
import { hood, screen, throat } from '../summits/duct'
import { casting } from '../summits/copperCast'
import { metal } from '../../port/metalwork'
import { walk } from './derrickStock'

const iron=metal.carbon(0x303739)
const oil=metal.elastic(0x191d1e)
const zinc=metal.turned(0x8d9291)
const scorched=metal.grit(0x714537)
const jacket=metal.enamel(0x435c61)
const mica=metal.ceramic(0xadaba1)

// The hoist transmission is at the corner of the bearing block. Each
// gallery is seated into the next course of the tower at its true sill.
export function shoulder(d:Yard,c:Capital,s:number) {
  const u=c.wing-93,x=u*s,y=c.roof
  const h=y-93,z=d.ice?240:251
  seat(d,d.hull,[x-69,x+69,14.21,h,59.37,z],21.37)
  seat(d,d.service,[x-59,x+59,h-2.81,y-68,64.13,z-23.71],14.1)
  seat(d,d.lip,[x-53,x+53,y-69.7,y-64.37,68.82,z-22.11],11.44)
  screen(d,x,h-39.11,83,50.73,z-.81,z+12.43,d.spine)
  const l=d.ice?63.43:39.17
  casting(d,iron,x,27,27+l,90,z-1.1,z+13.38,11.1,2.89)
  for(const j of [-1,1]){
    const p=x+j*17.2
    coat(d,d.service,[p-12.31,p+12.31,32.14,21+l,z+12.72,z+15.63],4.47)
    coat(d,d.light,[p-7.31,p+7.31,11+l,14+l,z+15.3,z+16.17],1.28)
    const q=x+49*j
    seat(d,d.lip,[q-6.1,q+6.1,18.02,h-10.21,201,z+4.37],3.19)
    if(d.ice){
      coat(d,jacket,[q-4.61,q+4.61,37.31,h-23.66,z+4.03,z+5.87],1.37)
      coat(d,mica,[q-2.21,q+2.21,46,h-37.2,z+5.44,z+6.72],1.2)
    }
  }
  // Return the ribs down the city-facing flank. The spacer is cast
  // directly through the flat, before the 45 degree nose.
  for(const v of [117,178]){
    const a=x+s*70
    seat(d,iron,[a-4.77,a+4.77,23,h-11.4,v-16.77,v+16.77],2.44)
    const p=x+s*75
    seat(d,d.alum,[p-1.81,p+1.81,35,h-26,v-9,v+9],1.22)
  }
  hood(d,x,h-7.8,z,46,d.ice)
}

function ram(d:Yard,x:number,b:number,t:number,wide:boolean) {
  const r=wide?15.73:12.81
  d.t.pipe(d.dry?scorched:jacket,[x,b,230],[x,b+(t-b)*.47,230],r,16)
  d.t.pipe(zinc,[x,b+(t-b)*.456,230],[x,t,230],r*.68,16)
  for(const [i,y] of [b+4,b+(t-b)*.43,t-4].entries()){
    const e=i===2?r*.83:r*1.07
    d.t.pipe(iron,[x,y-3.15,230],[x,y+3.15,230],e,16)
    coat(d,d.lip,[x-e-2,x+e+2,y-1.61,y+1.61,187.62,223.67],1.42)
    d.t.pipe(d.alum,[x,y+1.4,230],[x,y+2.37,230],e+.37,16)
  }
}

export function circuit(d:Yard,c:Capital,x:number,s:number) {
  const u=.47*c.wing-189,y=c.roof,z=192.41
  seat(d,d.spine,[x-u,x+u,14.16,y-64.26,117,z],14)
  seat(d,d.service,[x-u+8,x+u-8,y-67.51,y-39.64,122,187.61],12.63)
  const top=y-75.76
  const back=throat(d,x,(top+34.67)*.5,u*2-19,top-34.67,z-.76,203.17,16.9,7.22,d.lip,oil)
  if(s===1){
    // The mineral elevator has four pairs of hydraulic compensators.
    // Thermal sleeves in the frozen yard are isolated in separate bays.
    const n=d.ice?5:4
    for(let i=0;i<n;i++){
      const p=x+(i-(n-1)*.5)*(2*u-38)/n
      if(d.ice){
        const a=p+11.54
        ram(d,a,51.31,top-13,true)
        const b=p-16.6
        casting(d,jacket,b,45,top-11,17.42,back-.72,244.3,4.41,1.73)
        coat(d,d.light,[b-3.76,b+3.76,58,top-34,243.8,245.1],1.21)
      }else for(const k of [-1,1])ram(d,p+k*19.31,47.11,top-13,i===1)
    }
    for(const b of [34.1,top-11.54]){
      casting(d,d.hull,x,b,b+18.44,u*2-16,191.64,244.72,6.87,1.63)
      coat(d,d.service,[x-u+16,x+u-16,b+6.33,b+10.67,244.38,245.92],1.11)
    }
  }else{
    // Inlet galleries have either interleaved refractory fingers or
    // defrost slots behind a stack of insulated vertical blade shutters.
    const n=d.ice?4:3,w=(2*u-48)/n
    for(let i=0;i<n;i++){
      const p=x+(i-(n-1)*.5)*w
      if(d.ice){
        casting(d,jacket,p,43.82,top-12.41,w-6,back-.41,217.62,8.34,1.76)
        for(let j=-2;j<=2;j++){
          const q=p+j*(w-21)/5
          coat(d,j===0?d.alum:d.hull,[q-4.6,q+4.6,54,top-22,217.27,240.1],3.41)
          coat(d,d.lip,[q-3,q+3,67,top-34,239.63,241.33],1.4)
        }
        hood(d,p,top-17,217.62,w*.52)
      }else{
        screen(d,p,top-35,w-7.67,48.36,back-.31,220.34,d.lip)
        casting(d,iron,p,44.73,top-64,w-7,back-.37,218.7,6.71,1.31)
        for(const j of [-1,0,1]){
          const q=p+j*w*.268
          coat(d,j===1?scorched:d.hull,[q-9.8,q+9.8,47.31,top-67.17,218.42,240.16],4)
          coat(d,d.dim,[q-4.11,q+4.11,52,57,239.74,240.8],1.3)
        }
      }
    }
  }
  // A short crown plenum carries a single hood and the outgoing header.
  const l=x-u+8,r=x+u-8
  seat(d,iron,[l,r,y-72.41,y-64.93,181.3,229],5.11)
  for(const k of [-1,1]){
    const p=x+k*u*.47
    coat(d,d.light,[p-25,p+25,y-69.53,y-67.68,228.49,229.83],.65)
  }
  walk(d,l+9,r-9,y-64.63,227.63,1)
}

// The inspection hall is set well outside the retracting track. Raised
// service trunks stop at z=72, clear of the z=56 projector seats.
export function clampHouse(d:Yard,c:Capital,s:number){
  const y=c.roof,t=c.wing*.43,x=s*t,u=t-58
  pier(d,d.dry?iron:jacket,[x-u,x+u,y-42.12,y+4.1,128,195.41],10.11,1.93,{
    front:[[y-32.74,y-16.44,'view',9]],
  })
  seat(d,d.alum,[x-u-3.46,x+u+3.46,y+3.3,y+8.12,123.77,199.63],9.2)
  for(const k of [-1,1]){
    const q=x+k*u*.46
    castHeader(d,q,y,u)
    const p=q+k*u*.21
    coat(d,d.hull,[p-12,p+12,y-42.41,y+5.1,188.41,199.81],4.87)
    coat(d,d.lip,[p-6.67,p+6.67,y-34.1,y+.61,199.42,201.63],2.13)
  }
  const p=x+s*(u-12.2)
  coat(d,d.service,[p-9.65,p+9.65,y-53.71,y+7.91,173.4,202.41],4.77)
  hood(d,p,y-8.24,202.41,11.71,d.dry)
}

function castHeader(d:Yard,x:number,y:number,u:number) {
  seat(d,d.service,[x-u*.414,x+u*.414,y+14.42,y+16.23,72,128.44],6.23)
  for(const k of [-1,1]){
    const p=x+k*u*.177
    seat(d,d.lip,[p-u*.126,p+u*.126,y+15.87,y+16.71,77.4,121.37],4.72)
  }
}
