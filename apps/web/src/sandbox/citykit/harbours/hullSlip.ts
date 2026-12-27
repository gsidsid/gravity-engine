import type { Yard } from '../../urban/admiralty/works'
import { seat, coat, web } from '../summits/section'
import { walk } from './derrickStock'
import { axis as a, flank, bone, patch, ash, pump, raw, lining, forged, stain, ochre, lamp, yardLight } from './hullStock'

export const shoes=[-345,-239,-115,35,133,221]

// Two hydraulic stands for each load station. The alignment rails and
// thrust keys descend right to the slab, through the painted lane marks.
function saddle(d:Yard,z:number) {
  const engine=z>100
  coat(d,stain,[a-120,a+120,-335,-320,z-9,z+9],4.3)
  coat(d,raw,[a-116,a+116,-320.3,-316.7,z-10.4,z+10.4],1.22)
  if(!engine){
    seat(d,ash,[a-49,a+49,-317.1,-307.7,z-7.62,z+7.62],3.6)
    coat(d,patch,[a-32,a+32,-312.2,-306.1,z-8.5,z+8.5],1.74)
  }
  for(const s of flank){
    const p=a+s*85
    seat(d,raw,[p-24,p+24,-342,-333.8,z-17,z+17],5.2)
    const x=a+s*(engine?70:95)
    const cap=engine?-280:z<-170?-273:-278
    seat(d,ash,[x-21.6,x+21.6,-317.35,-309.7,z-12.2,z+12.2],4.7)
    seat(d,stain,[x-14.9,x+14.9,-310.2,cap-11,z-10.4,z+10.4],4.2)
    seat(d,forged,[x-10.21,x+10.21,cap-12,cap-4.82,z-7.62,z+7.62],2.6)
    seat(d,lining,[x-17.06,x+17.06,cap-6.1,cap,z-9.73,z+9.73],3.1)
    const b=a+s*118
    coat(d,ash,[b-9.6,b+9.6,-331.8,-309.5,z-7.3,z+7.3],3.22)
    coat(d,ochre,[b-7.1,b+7.1,-314.73,-307.22,z-7.99,z+7.99],1.58)
    coat(d,yardLight,[b-5.4,b+5.4,-312.36,-310.31,z+7.74,z+8.53],.62)
    if(!d.mid)continue
    for(const k of flank){
      const q=p+k*17
      seat(d,patch,[q-3.54,q+3.54,-334.14,-332.4,z+10.5,z+14.24],1.7)
      if(d.fine)d.t.pipe(forged,[q,-332.76,z+12.3],[q,-331.4,z+12.3],1.46,8)
    }
    const r=a+s*43
    coat(d,lining,[r-25,r+25,-331.7,-323.9,z+8.6,z+9.7],2.8)
    for(const k of flank){
      const u=r+k*16
      coat(d,patch,[u-4.28,u+4.28,-330.62,-324.87,z+9.46,z+10.3],1.31)
    }
  }
}

function platform(d:Yard,l:number,r:number,y:number,z:number) {
  seat(d,patch,[l,r,y-3,y,z-10,z+10],2.17)
  const a=l+3.41,b=r-3.41
  walk(d,a,b,y+.31,z+9.24,1)
  seat(d,ash,[l+.66,r-.66,y-2.74,y-.23,z+9.64,z+10.41])
  seat(d,lamp,[l+4.73,r-4.73,y-2.25,y-1.16,z+10.27,z+10.94])
  if(d.mid)for(const x of [l+5.8,r-5.8])
    seat(d,stain,[x-1.38,x+1.38,y-.18,y+1.77,z+7.7,z+10.16],.46)
}

// Welding carriage on the unfinished side. A restrained maintenance
// hoist carries the next diagonal casing between two adjacent frames.
function scaffold(d:Yard) {
  const x=a-158
  for(const z of [-336,-204]){
    seat(d,raw,[x-25,x+25,-342,-334.7,z-18,z+18],5.3)
    for(const s of flank){
      const u=x+s*14
      seat(d,ash,[u-7.8,u+7.8,-335.23,-303,z-10.81,z+10.81],3.58)
      seat(d,stain,[u-5,u+5,-304.84,-134,z-6,z+6],1.85)
      seat(d,patch,[u-6.4,u+6.4,-154,-139,z-6.8,z+6.8],2.48)
    }
    for(const y of [-282,-220,-158])platform(d,x-24,x+38,y,z)
    for(let j=0;j<4;j++){
      const p=x+(j%2?14:-14),q=x-(j%2?14:-14),b=-299+39*j
      d.t.beam(raw,[p,b,z],[q,b+28,z],4,5,.91)
    }
    if(d.mid){
      seat(d,lining,[x-6.72,x+6.72,-335.2,-291,z-7.61,z+7.61],2.06)
      seat(d,ochre,[x-4.63,x+4.63,-322,-294.22,z+7.27,z+8.74],.41)
    }
  }
  for(const s of flank){
    const u=x+s*14
    seat(d,raw,[u-6,u+6,-137.62,-128.34,-350,-190],3.87)
    seat(d,forged,[u-1.6,u+1.6,-128.68,-125.72,-349.23,-190.77],.62)
    seat(d,ash,[u-4.21,u+4.21,-126.03,-117.86,-283,-249],2.1)
    for(const y of [-280,-218,-156]){
      seat(d,pump,[u-2.18,u+2.18,y-4.61,y-1.6,-331,-209])
      if(d.mid)seat(d,raw,[u-2.92,u+2.92,y-1.86,y-.69,-330.41,-209.59])
    }
  }
  const z=-265
  coat(d,stain,[x-24,a-30,-121.7,-113.6,z-9,z+9],3.4)
  coat(d,patch,[a-82,a-38,-126,-118.13,z-11,z+11],2.21)
  coat(d,lining,[a-68,a-50,-132.7,-125.55,z-6.4,z+6.4],2.61)
  coat(d,yardLight,[a-64,a-54,-130.4,-128.7,z+6.24,z+7.12],.51)
  for(const s of flank){
    const u=a-59+s*5.6
    d.t.pipe(forged,[u,-132,z],[u,-149,z],.85,8)
  }
  coat(d,stain,[a-72,a-46,-153,-148.73,z-3.1,z+3.1],1.7)
  seat(d,patch,[a-83,a-35,-156.81,-152.47,z-16,z+16],7.8)
  seat(d,bone,[a-80.1,a-37.9,-158.64,-156.48,z-13.1,z+13.1],6.1)
  if(d.mid)for(const s of flank){
    const p=x+s*4.23
    coat(d,ash,[p-2.1,p+2.1,-122.13,-116.8,z+8.7,z+10.3],.85)
    coat(d,lamp,[p-1.68,p+1.68,-119.84,-118.4,z+10.1,z+10.82],.49)
  }
}

// A mobile arm straddles the uncowled drive. Its cut side plates seat
// directly over the kingpin. The welding head stops short of the pipes.
function positioner(d:Yard) {
  const x=a-158,z=235
  seat(d,ash,[x-24,x+24,-342,-334.2,z-21,z+21],6.82)
  seat(d,stain,[x-19,x+19,-334.72,-317.6,z-16,z+16],6.1)
  seat(d,raw,[x-12.7,x+12.7,-318,-188,z-12,z+12],3.7)
  seat(d,pump,[x-15.2,x+15.2,-210.3,-173.9,z-14.3,z+14.3],4.62)
  platform(d,x-22,x+24,-209,z)
  for(const s of flank){
    const p=z+s*8
    web(d,stain,[[x-9,-184],[x+7,-184],[x+43,-148],[x+43,-137],
      [x+32,-137],[x-9,-178]],p-2.81,p+2.81,ochre)
    d.t.pipe(patch,[x,-178,p-3.93],[x,-178,p+3.93],4.73,12)
  }
  const u=x+37
  d.t.pipe(forged,[u,-143,z-12.1],[u,-143,z+12.1],6.82,d.fine?20:12)
  coat(d,raw,[u-6,a-71,-149.23,-137.36,z-5.88,z+5.88],3.7)
  coat(d,ash,[a-82,a-66,-161.23,-138.64,z-7,z+7],4.9)
  coat(d,ochre,[a-78,a-70,-167.14,-160.84,z-4,z+4],2.1)
  seat(d,lamp,[a-77,a-71,-168,-167,z-3,z+3],1.82)
  if(d.mid){
    for(let j=0;j<5;j++){
      const y=-307+18*j
      seat(d,patch,[x-13.86,x+13.86,y,y+3.74,z-12.62,z+12.62],4.36)
    }
    seat(d,lining,[x-6,x+6,-304.3,-216.7,z+11.7,z+13.37])
    for(const i of flank){
      const p=x+i*3.62
      d.t.pipe(forged,[p,-300,z+13.1],[p,-219.9,z+13.1],1.46,10)
    }
  }
}

export function slip(d:Yard) {
  coat(d,raw,[a-41,a+41,-311.5,-291.4,-414,112.2],7.71)
  for(const s of flank){
    const x=a+s*31
    coat(d,patch,[x-6.6,x+6.6,-313.2,-304.72,-411.8,111],2.46)
  }
  for(const z of shoes)saddle(d,z)
  scaffold(d)
  positioner(d)
}
