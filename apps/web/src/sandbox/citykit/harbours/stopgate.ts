import type { Yard } from '../../urban/admiralty/works'
import { pad } from '../fabric/armour'
import { seat, coat, pier } from '../summits/section'
import { hood, throat, screen } from '../summits/duct'
import { casting } from '../summits/copperCast'
import { walk } from './derrickStock'
import { centre as c, silt, oxide, iron, haematite, blue, zinc, rod, oil, safety,
  sodium, day, lock, jamb, knee } from './stopgateIron'

// End of the slip, viewed from the open approach. A solid transverse
// sill bears directly on the floor slab. The working faces are more
// than 40 m forward of the deep central weather seal.
export function caisson(d:Yard) {
  pad(d,c,-552,566,130,-342,-316,13,silt,2.44)
  seat(d,iron,[c-280,c+280,-319.71,33.14,-616.81,-571.3],12.75)
  seat(d,silt,[c-282,c+282,15.64,37.73,-617.71,-502.65],13.15)
  coat(d,oil,[c-18.6,c+18.6,-320.93,19.34,-572.62,-549],5.7)
  for(const s of [-1,1]){
    const t=c+s*5.4
    coat(d,iron,[t-2.2,t+2.2,-319.3,17.4,-549.34,-540.24],1.71)
    leaf(d,s)
    jamb(d,s)
    for(const [i,y] of [-265,-176,-87].entries())lock(d,s,y,i===1)
  }
  // Guide beam, bridge over the seals and wheelhouse sill.
  coat(d,blue,[c-266.6,c+266.6,9.46,30.6,-516.56,-496.5],7.53)
  coat(d,iron,[c-250,c+250,13.74,24.71,-496.97,-493.71],3.77)
  for(const s of [-1,1]){
    const x=c+s*135
    coat(d,zinc,[x-95,x+95,17.73,20.91,-494.1,-492.2],.91)
    if(d.mid)for(let i=0;i<5;i++){
      const p=x-80+i*40
      coat(d,oxide,[p-2.73,p+2.73,15.6,23.11,-493.93,-491.7],1.63)
    }
  }
  casting(d,iron,c,-12.93,31.52,53.44,-525.72,-490.16,11.71,3.56)
  screen(d,c,11,32,19,-490.5,-485.6,blue)
  crossing(d)
  control(d)
}

function leaf(d:Yard,s:number) {
  const x=c+s*128
  casting(d,haematite,x,-324.54,20.8,237,-573,-518.62,22.8,4.83)
  // The centre stems flank a ten-metre reveal. Their long exposed
  // stainless strips carry witness marks at each clamping level.
  const p=c+s*23
  coat(d,iron,[p-14.83,p+14.83,-318.4,18.1,-523.7,-511.97],6.41)
  coat(d,rod,[p-5.3,p+5.3,-313,-2,-512.31,-509.44],2.23)
  const t=c+s*209
  coat(d,blue,[t-9,t+9,-318.25,16.41,-522,-505.1],6.7)
  const decks=[[-308,-284],[-245,-195],[-156,-106],[-67,8]]
  for(const [i,[lo,hi]] of decks.entries()){
    const u=c+s*120
    casting(d,i%2?oxide:haematite,u,lo,hi,164.74,-519.24,-513.94,Math.min(13,.27*(hi-lo)),1.69)
    if(i===0)continue
    if(i===3){
      if(s===1)hatch(d,u)
      else{
        screen(d,u,-32,119,34,-514.31,-503.1,blue)
        hood(d,u,-9.8,-513.94,64)
      }
      continue
    }
    const q=c+s*114
    coat(d,iron,[q-42.23,q+42.23,lo+6,hi-6,-514.53,-511.1],6.4)
    coat(d,s<0?oxide:blue,[q-38,q+38,lo+10,hi-10,-511.47,-510.1],4.32)
    knee(d,c+s*42,lo+1.8,s)
    knee(d,c+s*196,lo+1.8,-s)
    if(!d.mid)continue
    for(const k of [-1,1]){
      const b=(lo+hi)/2+k*8
      coat(d,zinc,[q-32.6,q+32.6,b-.84,b+.84,-510.31,-509.67],.63)
    }
    if(d.fine)for(let j=-2;j<=2;j++){
      const a=q+j*12.6
      coat(d,iron,[a-2.33,a+2.33,lo+20,hi-20,-510.37,-509.13],1.71)
    }
  }
  // Opposed draw bars seat on the pressure plate behind each cylinder.
  for(const y of [-265,-176,-87]){
    const a=c+s*132
    coat(d,silt,[a-104,a+104,y-15,y+15,-522.74,-512.22],5.84)
    if(d.mid)for(const k of [-1,1]){
      const b=y+k*14.7
      coat(d,k>0?oxide:zinc,[p-8.48,p+8.48,b-1.33,b+1.33,-512.03,-506.5],.63)
    }
  }
}


// This is a smaller gasketed freight lock in one pressure door. Open
// trackage on the gallery gives clear access to both removable leaves.
function hatch(d:Yard,x:number) {
  const z=throat(d,x,-25.4,118.12,48.86,-514.3,-493.66,10.34,5.04,blue,oil)
  for(const s of [-1,1]){
    const p=x+s*24.47
    casting(d,s<0?iron:blue,p,-44.32,-8.7,46.65,z-.26,-506.12,4.71,1.72)
    for(let j=0;j<5;j++){
      const y=-39.33+j*5.96
      coat(d,j===3?zinc:iron,[p-17.89,p+17.89,y-1.94,y+1.94,-506.35,-504.98],.82)
    }
    coat(d,day,[p-15,p+15,-8.04,-6.51,z-.19,-499.27],.54)
    const q=x+s*55.4
    coat(d,iron,[q-2.84,q+2.84,-37.44,-14.16,-494.1,-491.43],.84)
    coat(d,sodium,[q-.83,q+.83,-34.42,-18.23,-491.71,-490.28],.61)
  }
  seat(d,iron,[x-63,x+63,-49.53,-43.64,-507.51,-482.28],4.61)
  seat(d,zinc,[x-59,x+59,-43.96,-43.09,-505.37,-482.74],2.11)
  walk(d,x-54.61,x+54.61,-42.89,-481.76,1)
  stairs(d)
  if(!d.mid)return
  for(const s of [-1,1]){
    const a=x+s*38
    coat(d,oxide,[a-5.81,a+5.81,-54.67,-47.59,-514.97,-484.93],2.3)
    coat(d,day,[a-3.62,a+3.62,-53.43,-51.42,-485.26,-484.23],.83)
  }
}

// Three steel flights between the freight landing and lower seal walk.
// Each stringer bears on a shared turn landing. Tread pitch is 217 mm.
function stairs(d:Yard) {
  const a=c+192,h=18.27/3,p=h/28
  seat(d,zinc,[a-6,a+.2,-44.37,-43.08,-500.89,-497.82],.46)
  for(let i=0;i<3;i++){
    const x=a+(i===1?h:0),s=i===1?-1:1,y=-43.08-i*h,z=-499.4+i*3.28
    if(i<2){
      const u=x+s*(h+1.23)
      seat(d,blue,[u-1.49,u+1.49,y-h-.83,y-h,z-1.54,z+4.82],.47)
    }
    d.t.beam(iron,[x-s*.13,y-.33,z],[x+s*(h+.13),y-h-.59,z],.43,2.62)
    if(d.mid)for(let j=0;j<28;j++){
      const u=x+s*(j+.5)*p,b=y-j*p
      seat(d,j%7?zinc:safety,[u-.103,u+.103,b-.34,b-.072,z-1.14,z+1.14])
    }
    for(const k of [-1,1]){
      const v=z+k*1.19
      for(let j=0;j<=3;j++){
        const q=(.04+j*.305)*h,u=x+s*q,b=y-q
        seat(d,rod,[u-.084,u+.084,b-.42,b+1.27,v-.071,v+.071])
      }
      d.t.beam(safety,[x,y+1.24,v],[x+s*h,y-h+1.24,v],.148,.146)
    }
  }
}

function crossing(d:Yard) {
  const y=-61.35
  seat(d,blue,[c-241,c+241,y-3,y,-520.21,-489.8],6.21)
  walk(d,c-236,c+236,y+.24,-489.22,1)
  for(let i=-4;i<=4;i++){
    const x=c+i*53
    coat(d,iron,[x-11,x+11,y-6.35,y-2.2,-519.32,-491.41],1.51)
    coat(d,i%3===1?sodium:day,[x-7.41,x+7.41,y-5.24,y-3.74,-491.72,-490.52],.44)
  }
}

function control(d:Yard) {
  // Cut-back tower and an uninterrupted band of recessed operational
  // glazing. Roof skid and two intake trunks remain under the old crown.
  const x=c-1
  pad(d,x,-564,464,101,36.17,45.12,13.44,iron,1.74)
  pier(d,blue,[x-145,x+145,44.36,69.21,-610.83,-520.12],14,2.31,{
    front:[[49,61,'view',5]],rear:[[48.8,57,'shutter',8]],
    west:[[49,58,'view',6]],east:[[49,58,'view',6]],
  })
  seat(d,zinc,[x-152,x+152,67.31,72.82,-611.67,-514.48],13.11)
  for(const s of [-1,1]){
    const q=x+s*185
    casting(d,silt,q,43,64,67,-600.71,-524.1,6,2.3)
    hood(d,q,55,-524.1,32.4)
    const a=x+s*96
    seat(d,iron,[a-27,a+27,72.24,80.41,-594.33,-543.36],6.78)
    for(const k of [-1,1]){
      const b=a+k*11
      seat(d,blue,[b-8.67,b+8.67,79.79,82.71,-589.41,-547.99],3.63)
    }
    coat(d,iron,[q-16.47,q+16.47,43.77,50.21,-524.37,-516.23],2.36)
    coat(d,safety,[q-10,q+10,45.34,46.81,-516.41,-515.6],.69)
    if(!d.mid)continue
    for(let i=0;i<5;i++){
      const z=-590.35+i*13.5
      seat(d,iron,[q-26,q+26,63.47,65.67,z-2.21,z+2.21],1.61)
    }
  }
  seat(d,iron,[x-53,x+53,72.24,75.4,-583,-544],5)
  seat(d,oxide,[x-24,x+24,74.91,79.44,-580,-550],3.64)
}
