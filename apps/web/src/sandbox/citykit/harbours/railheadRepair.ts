import type { Yard } from '../../urban/admiralty/works'
import { coat, seat } from '../summits/section'
import { casting } from '../summits/copperCast'
import { beacon, intake, legend } from '../fabric/armour'
import { side } from './derrickStock'
import { fireCabinet, tug } from './slipwayFleet'
import { interval } from './plan'
import { tread, wear, dark, shaft, ore, navy, nickel, chalk, brass, rubber, amber, cold } from './railheadDeck'

export function repairBoxes(x:number) {
  const u=x+55,v=x-55
  return [
    interval(u-18,u+18,161,277,12,17),
    interval(u-20,u+20,167,249,29.1,38.9),
    interval(u-19,u+19,165,181,12,34),
    ...[-1,1].map(s=>interval(u+s*16-3,u+s*16+3,174,243,12,33)),
    interval(u-8,u+8,192,234,15,24),
    interval(u-9,u+9,301,342,12,23),
    interval(u+3,u+20,114,132,12,22),
    interval(v-19,v+19,-388,-317,12,27),
    interval(v-10,v+10,-305,-264,12,23),
  ]
}

// The uncut wall is the bottom of the service pit. The inspection
// recess is real space under the tractor between two raised rails.
function pit(d:Yard,x:number) {
  seat(d,rubber,[x-4.3,x+4.3,12.05,12.33,176,251],1.7)
  for(const s of [-1,1]){
    const p=x+s*6.56
    seat(d,wear,[p-3.21,p+3.21,12.036,14.93,171,252],1.87)
    seat(d,shaft,[p-2.52,p+2.52,14.67,15.45,174,251.72],.78)
    const a=x+s*3.43
    seat(d,dark,[a-.54,a+.54,12.34,14.68,180,247],.37)
    for(let j=0;j<5;j++){
      const z=187+13.1*j
      seat(d,cold,[a-.36,a+.36,14.58,14.92,z-3.94,z+3.94],.26)
    }
    // Bevelled transition from truck tread to the higher tyre stop.
    side(d,nickel,p,5.1,[[251.44,12.061],[275.6,12.061],[275.6,12.16],
      [253.1,15.44],[251.44,15.44]])
    coat(d,brass,[p-2.24,p+2.24,15.28,16.64,183,185],.44)
    if(!d.mid)continue
    for(const k of [-1,1]){
      const z=188+k*3.47
      seat(d,shaft,[p-2.3,p+2.3,15.34,15.56,z-.25,z+.25],.21)
    }
  }
  // The tyre datum in tug is 19 mm above its service origin.
  tug(d,x,15.43,212,false)
}

// A light jib under the covered bay runs along the two top rails. One
// roof panel is out, exposing the crosshead in the inspection slot.
function roof(d:Yard,x:number) {
  for(const s of [-1,1]){
    const a=x+s*16
    for(const z of [177,207,239]){
      seat(d,navy,[a-2.78,a+2.78,12.041,16.22,z-2.87,z+2.87],.96)
      seat(d,ore,[a-1.51,a+1.51,15.92,31.73,z-1.87,z+1.87],.63)
      seat(d,wear,[a-2.16,a+2.16,28.32,30.61,z-2.48,z+2.48],.84)
      const u=a-s*1.9
      seat(d,brass,[u-.71,u+.71,16.03,17.12,z-1.47,z+1.47],.31)
    }
    seat(d,dark,[a-2.12,a+2.12,30.62,33.43,169.62,245.91],1.18)
    seat(d,shaft,[a-1.72,a+1.72,33.02,33.82,172.6,244],.71)
  }
  for(const z of [178,207,239]){
    coat(d,navy,[x-18.3,x+18.3,30.14,32.8,z-1.34,z+1.34],1)
    coat(d,cold,[x-11.1,x+11.1,29.74,30.36,z-.68,z+.68],.19)
  }
  for(const [a,b] of [[168,193],[194,211],[229,247.72]]){
    seat(d,ore,[x-19.73,x+19.73,33.74,35.41,a,b],2.67)
    seat(d,nickel,[x-17.24,x+17.24,35.16,35.81,a+1.44,b-1.44],1.94)
    if(d.mid)for(const j of [-1,0,1]){
      const p=x+j*9.1
      seat(d,wear,[p-.42,p+.42,35.64,36.33,a+2,b-2],.27)
    }
  }
  const z=219
  seat(d,brass,[x-17.81,x+17.81,33.49,35.73,z-3.71,z+3.71],1.32)
  seat(d,navy,[x+1.72,x+10.91,35.32,37.59,z-3.21,z+3.21],1.16)
  seat(d,dark,[x+3.22,x+9.51,30.09,33.82,z-2.36,z+2.36],.83)
  coat(d,amber,[x+4.42,x+8.18,30.54,31.51,z+2.22,z+2.73],.38)
  if(d.mid){
    coat(d,dark,[x-12,x+12,31.44,35.16,246.3,248.31],1.3)
    legend(d,'LIFT',x,33.32,248.34,13.4,2.72,chalk)
  }
}

function workshop(d:Yard,x:number) {
  seat(d,navy,[x-17.32,x+17.32,12.04,28.77,165.43,174.82],1.72)
  intake(d,x,23.62,174.82,24.76,5.92,5)
  for(const s of [-1,1]){
    const a=x+s*10.86
    coat(d,dark,[a-5.1,a+5.1,14.63,20.16,174.56,175.94],1.2)
    coat(d,amber,[a-3.72,a+3.72,19.15,19.78,175.81,176.32],.24)
  }
  seat(d,wear,[x-17.81,x+17.81,28.51,29.38,165.12,177.16],1.31)
}

// Spare bogie equaliser in a separate repressing jig on the city side.
function testStand(d:Yard,x:number) {
  seat(d,wear,[x-17.63,x+17.63,12.041,13.76,-386,-319],2.98)
  seat(d,rubber,[x-10.44,x+10.44,13.46,14.09,-381,-325],2.34)
  for(const s of [-1,1]){
    const p=x+s*12.8
    seat(d,ore,[p-2.14,p+2.14,13.58,19.11,-380,-324],1.41)
    seat(d,shaft,[p-1.62,p+1.62,18.83,19.62,-378,-326],.73)
  }
  for(const z of [-371,-353,-335]){
    d.t.pipe(shaft,[x-13.8,19.64,z],[x+13.8,19.64,z],2.31,d.mid?14:10)
    for(const s of [-1,1]){
      const p=x+s*7.4
      d.t.pipe(dark,[p-2,19.64,z],[p+2,19.64,z],5.63,d.fine?20:d.mid?16:12)
      d.t.pipe(nickel,[p-2.51,19.64,z],[p+2.51,19.64,z],4.37,d.fine?20:d.mid?16:12)
      if(d.mid){
        d.t.pipe(ore,[p-2.86,19.64,z],[p+2.86,19.64,z],3.41,12)
        casting(d,dark,p,14.9,23.51,10.1,z+3.3,z+6.5,1.67,.63)
      }
    }
  }
  for(const p of [x-14.32,x+14.32])beacon(d,p,13.68,-322.41,.45)
}

export function repair(d:Yard,x:number) {
  const bay=x+55
  pit(d,bay)
  roof(d,bay)
  workshop(d,bay)
  fireCabinet(d,bay+11.8,tread-.019,123,1)
  tug(d,bay,tread-.02,321,true)
  testStand(d,x-55)
  tug(d,x-55,tread-.02,-285,true)
}
