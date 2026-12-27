import type { Yard } from '../../urban/admiralty/works'
import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { coat, seat, pier } from '../summits/section'
import { hood, throat } from '../summits/duct'
import { beacon, intake, legend } from '../fabric/armour'
import { side } from './derrickStock'
import { fireCabinet, freight } from './slipwayFleet'
import { interval } from './plan'
import { wear, dark, shaft, ore, navy, nickel, chalk, brass, rubber, amber, cold } from './railheadDeck'

export function drumBoxes(x:number) {
  const p=x-55,u=x+55
  return [
    interval(p-21,p+21,160,280,12,15),
    ...[181,259].map(z=>interval(p-20.83,p+20.83,z-18,z+18,13,50)),
    interval(p-8,p+8,181,259,13,30),
    interval(p-19,p+19,-289,-210,12,37),
    interval(u-20,u+20,-413,-312,12,48),
    interval(u-10,u+10,167,213,12,28),
    interval(u-9,u+9,225,243,12,22),
  ]
}

// The payout stand and receiving stand have the same steel flanges,
// but a very different amount of cable remaining on the barrel.
function drum(d:Yard,x:number,z:number,full:boolean) {
  const y=32,n=d.fine?36:d.mid?28:20,r=full?12.6:7.41
  const turn=(m:Coating,p:[number,number][])=>d.t.turn(m,[x,y,z],p,n,[X,Y,Z])
  turn(dark,[[-13.6,0],[-13.6,4.94],[-11.92,6.62],[11.92,6.62],[13.6,4.94],[13.6,0]])
  turn(shaft,[[-20.2,0],[-20.2,3.51],[20.2,3.51],[20.2,0]])
  const profile:[number,number][]=[[-8.44,6.17],[-8.44,r-.33]]
  const pitch=16.88/14
  for(let i=0;i<14;i++){
    const a=-8.44+i*pitch
    profile.push([a+.24,r],[a+pitch-.24,r],[a+pitch,r-.33])
  }
  profile.push([8.44,6.17])
  turn(rubber,profile)
  for(const s of [-1,1]){
    const plate:[number,number][]=[[8.22,6.27],[8.22,16.18],[9.16,17.12],[10.8,17.12],
      [11.63,16.29],[11.63,13.43],[10.97,12.77],[10.97,8.23],[12.41,6.79],[12.41,5.7]]
    if(s<0)for(const p of plate.reverse())p[0]=-p[0]
    turn(full?ore:navy,plate)
    const a=x+s*15.04
    side(d,wear,a,4.42,[[z-13.19,13.91],[z+13.19,13.91],[z+13.19,26.54],
      [z+4.33,35.4],[z-4.33,35.4],[z-13.19,26.54]])
    seat(d,navy,[a-3.33,a+3.33,13.6,16.92,z-14.63,z+14.63],1.41)
    seat(d,dark,[a-3.67,a+3.67,28.72,36.43,z-5.42,z+5.42],1.82)
    const b=x+s*18.5
    d.t.pipe(shaft,[b-.97,y,z],[b+.97,y,z],4.63,d.mid?18:12)
    d.t.pipe(ore,[x+s*19.2,y,z],[x+s*20.67,y,z],2.9,d.mid?14:10)
    if(!d.mid)continue
    // The bolt circle follows the inset flat ring and stays clear of
    // the bearing head. One brass clamp identifies the starting eye.
    for(let i=0;i<10;i++){
      const t=i*Math.PI/5,h=y+10.47*Math.cos(t),u=z+10.47*Math.sin(t)
      d.t.pipe(i===1?brass:shaft,[x+s*10.71,h,u],[x+s*11.78,h,u],1.06,8)
    }
  }
}

function bank(d:Yard,x:number) {
  seat(d,wear,[x-20.36,x+20.36,12.036,14.21,160.9,279.31],3.74)
  seat(d,dark,[x-6.7,x+6.7,13.79,14.86,197,243],2.33)
  drum(d,x,181,true)
  drum(d,x,259,false)
  for(const s of [-1,1]){
    const u=x+2.12*s
    d.t.pipe(rubber,[u,19.82,181],[u,19.82,213],.94,d.mid?12:8)
    d.t.pipe(rubber,[u,19.82,213],[u,24.98,218.16],.94,d.mid?12:8)
    d.t.pipe(rubber,[u,24.98,218.16],[u,24.98,259],.94,d.mid?12:8)
  }
  for(const z of [209.76,224.4]){
    const y=z<215?19.82:24.98
    for(const s of [-1,1]){
      const p=x+s*5.56
      seat(d,ore,[p-1.16,p+1.16,14.59,y+3.94,z-2.21,z+2.21],.79)
      seat(d,brass,[p-1.33,p+1.33,y+3.11,y+4.47,z-2.4,z+2.4],.84)
    }
    for(const k of [-1,1])
      d.t.pipe(shaft,[x-7.21,y+k*2.37,z],[x+7.21,y+k*2.37,z],1.47,d.mid?16:10)
  }
}

// A separate isolator and knife-switch rack gives the high-voltage
// run a physical termination outside the blast cabin.
function isolators(d:Yard,x:number) {
  seat(d,wear,[x-17.66,x+17.66,12.026,14.73,-288.34,-211.7],3.1)
  for(const z of [-273,-249,-225]){
    seat(d,navy,[x-15,x+15,14.41,18.87,z-7.41,z+7.41],1.88)
    seat(d,dark,[x-13.76,x+13.76,18.61,19.42,z-6.81,z+6.81],1.34)
    for(const s of [-1,1]){
      const p=x+9.4*s
      d.t.pipe(nickel,[p,19.17,z],[p,30.12,z],2.81,12)
      const n=d.mid?6:3
      for(let j=0;j<n;j++){
        const h=20.21+j*8.52/n
        d.t.pipe(chalk,[p,h,z],[p,h+.74,z],4.42,12,3.26)
      }
      d.t.pipe(dark,[p,28.98,z],[p,32.48,z],3.1,12)
    }
    coat(d,ore,[x-10.9,x+10.9,31.78,34.11,z-2.16,z+2.16],.93)
    coat(d,brass,[x-3.46,x+3.46,31.47,34.57,z-2.51,z+2.51],1.31)
    coat(d,cold,[x-6.1,x+6.1,16.12,16.87,z+7.26,z+7.84],.32)
  }
  for(const s of [-1,1]){
    const p=x+s*15.41
    seat(d,ore,[p-1.46,p+1.46,14.58,23.4,-284.47,-215.13],1)
    seat(d,shaft,[p-1.71,p+1.71,22.96,23.82,-283.57,-216.03],.76)
  }
}

function cabin(d:Yard,x:number) {
  seat(d,dark,[x-19,x+19,12.038,16.92,-410,-316],4.33)
  pier(d,navy,[x-16.6,x+16.6,16.49,32.73,-406.7,-322.41],5.86,1.22,{
    front:[[21.4,27.7,'office',2]],west:[[21.1,26.3,'view',4.8]],east:[[21.3,27.2,'shutter',5.1]],
  })
  seat(d,nickel,[x-18.83,x+18.83,32.13,34.31,-409.1,-318.61],5.96)
  seat(d,dark,[x-14.26,x+14.26,34.13,35.71,-401.63,-338.21],4.51)
  for(const s of [-1,1]){
    const p=x+s*7.2
    seat(d,wear,[p-5.31,p+5.31,35.36,39.41,-394.71,-359.88],2.33)
    intake(d,p,37.26,-359.88,8.31,3.16,4)
    const q=x+s*17.38
    for(const z of [-397,-363,-330]){
      seat(d,ore,[q-1.54,q+1.54,16.61,31.76,z-2.1,z+2.1],.63)
    }
  }
  const back=throat(d,x,18.52,17.4,5.3,-322.54,-317.73,1.16,.81,ore,rubber)
  coat(d,amber,[x-6.12,x+6.12,17.8,19.26,back-.16,back+.61],.66)
  coat(d,dark,[x-11,x+11,27.82,32.1,-322.61,-321.49],.87)
  legend(d,'RELAY',x,29.95,-321.46,13.91,2.8,chalk)
  hood(d,x,33.21,-318.61,17.31)
  seat(d,ore,[x-8,x+8,35.53,39.01,-354.22,-342.61],2.1)
  beacon(d,x,38.78,-348,1.51)
}

export function drums(d:Yard,x:number) {
  bank(d,x-55)
  isolators(d,x-55)
  cabin(d,x+55)
  freight(d,x+55,12.04,190)
  fireCabinet(d,x+55,12.049,234,-1)
}
