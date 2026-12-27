import type { Yard } from '../../urban/admiralty/works'
import { type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { seat } from '../summits/section'
import { paint } from './sill'
import { interval, type Volume } from './plan'

export const tread=12.084
export const track=metal.grit(0x534d47)
export const flat=metal.grit(0x62584f)
export const dark=metal.carbon(0x2b3130)
export const wear=metal.satin(0x69675d)
export const shaft=metal.turned(0x868884)
export const ore=metal.enamel(0x794733)
export const nickel=metal.grit(0x938d7c)
export const navy=metal.enamel(0x30484b)
export const chalk=metal.ceramic(0xb9b4a1)
export const rubber=metal.elastic(0x191c1d)
export const brass=metal.amber(0xa77138)
export const amber=metal.optic(0xf3aa67)
export const cold=metal.optic(0xc1d3cb)
export const white=metal.stripe(0xb8ac93)
export const yellow=metal.stripe(0xaf7745)
export const joint=metal.grate(0x242527)
const limits=(s:number,k:number)=>s===1&&k===1?[[-557,-109],[51,358]]:[[-557,358]]

// The moving bogie is 33.2 m wide. Preserve the entire ±25 m sweep
// of its uprights, even where the equipment only just clears the deck.
export function shoulderBoxes(x:number,s:number) {
  const solid:Volume[]=[]
  for(const k of [-1,1]){
    const u=x+k*19.8
    solid.push(interval(u-10.8,u+10.8,-557,358,12,12.2))
    for(const [a,b] of limits(s,k)){
      const p=x+k*55,q=x+k*80
      solid.push(interval(p-22.4,p+22.4,a,b,12,12.2))
      solid.push(interval(q-1.65,q+1.65,a,b,12,14.8))
    }
  }
  return solid
}

function parapet(d:Yard,x:number,a:number,b:number,inside:boolean) {
  seat(d,dark,[x-.68,x+.68,12,12.45,a+1.6,b-1.6],.31)
  seat(d,wear,[x-.28,x+.28,13.41,13.7,a+1.79,b-1.79])
  if(d.mid)seat(d,wear,[x-.19,x+.19,12.95,13.1,a+2,b-2])
  const n=Math.ceil((b-a-5)/(d.fine?5.2:d.mid?9:15))
  for(let j=0;j<=n;j++){
    const z=a+2.5+j*(b-a-5)/n
    seat(d,wear,[x-.21,x+.21,12.34,13.53,z-.24,z+.24])
  }
  const lights=Math.max(2,Math.round((b-a)/111))
  for(let i=0;i<=lights;i++){
    const z=a+4.1+i*(b-a-8.2)/lights
    seat(d,inside?ore:navy,[x-1.16,x+1.16,12.23,14.16,z-1.78,z+1.78],.54)
    seat(d,inside?amber:cold,[x-.97,x+.97,14.07,14.54,z-1.49,z+1.49],.43)
    seat(d,dark,[x-.61,x+.61,14.51,14.73,z-1.11,z+1.11],.29)
  }
}

function apron(d:Yard,x:number,a:number,b:number,k:number,outer:boolean) {
  seat(d,outer?flat:track,[x-22.4,x+22.4,12,tread,a,b],3.21)
  const n=Math.round((b-a)/37)
  const stripe=(m:Coating,u:number,z:number,w:number,v:number,h:number)=>{
    paint(d,m,x+k*u,tread+h,z,w,v)
  }
  for(let i=1;i<n;i++){
    const z=a+i*(b-a)/n
    stripe(joint,0,z,44,.46,.018)
    if(d.mid)stripe(wear,0,z+.48,43.61,.23,.029)
  }
  stripe(joint,16.6,(a+b)/2,3.12,b-a-6,.037)
  stripe(dark,-18.16,(a+b)/2,.64,b-a-6,.046)
  stripe(white,-20.4,(a+b)/2,.42,b-a-8,.057)
  for(let j=0;j<n;j++){
    const z=a+(j+.5)*(b-a)/n
    stripe(wear,16.6,z,2.87,2.64,.052)
    if(!d.mid)continue
    for(const q of [-1,1])
      stripe(dark,16.6,z+q*1.74,2.32,.44,.064)
    if(j%5===1)stripe(yellow,-18.15,z,1.23,11,.061)
  }
}

export function shoulders(d:Yard,x:number,s:number) {
  for(const k of [-1,1]){
    const u=x+k*19.8
    // The dark oversail lane stays clear through both end stops.
    seat(d,track,[u-10.8,u+10.8,12,12.053,-557,358],1.61)
    paint(d,joint,u,12.071,-72,1.28,800)
    paint(d,white,u+k*8.62,12.093,-72,.86,800)
    paint(d,yellow,u-k*7.2,12.088,-72,.74,800)
    for(let i=0;i<20;i++){
      const z=-452+i*40
      paint(d,i%5===0?white:yellow,u,12.114,z,1.1,i%5===0?18.7:9.1)
      if(d.mid)paint(d,joint,u,12.081,z+18.4,20.71,.34)
    }
    for(const z of [-483,339]){
      for(let i=-1;i<=1;i++)paint(d,i?yellow:white,u,12.115,z+i*4.8,16.47,1.83)
    }
    for(const [a,b] of limits(s,k)){
      apron(d,x+k*55,a,b,k,k===s)
      parapet(d,x+k*80,a,b,k!==s)
    }
  }
}
