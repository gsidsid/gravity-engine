import type { Yard } from '../../urban/admiralty/works'
import { interval, type Volume } from './plan'
import { festoonBoxes, festoon, inspection } from './derrickPower'
import { coat, seat, web, pier } from '../summits/section'
import { hood, screen } from '../summits/duct'
import { casting, warning } from '../summits/copperCast'
import { armour, blue, brass, carbon, machined, oxide, run, studs, walk, wear, webSteel, z0 } from './derrickStock'

export const way=(s:number)=>z0+s*49
const l=-1894,r=-995

export function bridgeBoxes() {
  const out:Volume[]=[]
  for(const s of [-1,1]){
    const z=way(s)
    out.push(interval(l,r,z-19,z+19,242,328))
    const p=s<0?-1852:-1036
    out.push(interval(p-37,p+37,z0-68,z0+69,245,362))
  }
  return [...out,...festoonBoxes]
}

// Chord centres and loading points are on a 62.5 m square grid. Cut
// both ends of each diagonal at the seat, rather than intersecting two
// complete bars at each node. The flanges bear below a separate gusset.
function diagonal(d:Yard,z:number,i:number) {
  const rising=i%2===0,k=rising?1:-1
  const a=run[0]+i*62.5+5.75,b=a+51
  const u=rising?256.92:307.92,v=u+k*51
  const bar=(p:number,w:number,from:number,to:number,m:typeof blue)=>{
    const e=w>4?0:w>1?.19:.11
    const path:[number,number][]=[[a+e+p-w,u+k*e],[a+e+p+w,u+k*e],
      [b-e+p+w,v-k*e],[b-e+p-w,v-k*e]]
    web(d,m,rising?path:path.reverse(),from,to)
  }
  bar(0,4.87,z-8.17,z+8.17,blue)
  // Broad edge returns on both outside faces are visible against the
  // sky and also break the reflection on the underside of the bridge.
  for(const q of [-1,1]){
    bar(q*4.74,.68,z-9.23,z+9.23,wear)
    if(d.fine){
      const v=z+q*8.51
      bar(0,1.32,v-.48,v+.48,carbon)
    }
  }
}

function gusset(d:Yard,x:number,z:number,s:number,i:number) {
  const lower=i%2===0
  const b=lower?244.54:299.82,h=lower?265.76:321.04
  const v=z+s*12.56
  casting(d,i===0||i===12?oxide:webSteel,x,b,h,28.32,v-s*.53,v+s*2.16,4.32,1.13)
  const t=z+s*15.3
  coat(d,carbon,[x-6.67,x+6.67,b+4.41,h-4.41,t-.81,t+.81],1.94)
  if(!d.mid)return
  const a=z+s*16.1
  coat(d,wear,[x-4.22,x+4.22,b+6.04,h-6.04,a-.51,a+.51],1.46)
  if(s>0)studs(d,x,(b+h)/2,a+.51,5.48,5.53)
  if(i%2===1)return
  // A protected strip lamp in a cut-out of the bottom gusset.
  const c=z+s*14.63
  coat(d,brass,[x-8.12,x+8.12,b+2.14,b+3.64,c-.42,c+.42])
}

function span(d:Yard,s:number) {
  const z=way(s)
  coat(d,webSteel,[l,r,242.63,257.15,z-13.12,z+13.12],5.24)
  coat(d,carbon,[l+1.67,r-1.67,243.76,250.03,z-13.51,z+13.51],2.41)
  coat(d,blue,[l+1.81,r-1.81,307.23,323.53,z-14.05,z+14.05],5.28)
  seat(d,wear,[l+8,r-8,322.91,324.58,z-6.72,z+6.72],2.61)
  seat(d,machined,[l+9,r-9,324.42,325.61,z-2.17,z+2.17],1.33)
  walk(d,l+26,r-26,323.77,z+s*15.29,s)
  for(let i=0;i<=12;i++){
    const x=run[0]+i*62.5
    gusset(d,x,z,s,i)
    if(i<12)diagonal(d,z,i)
    if(i===0||i===12){
      seat(d,webSteel,[x-6.16,x+6.16,256.27,308.41,z-10.77,z+10.77],2.26)
      continue
    }
    if(i%2!==0)continue
    // Verticals take the services down to the lower maintenance line.
    seat(d,carbon,[x-2.08,x+2.08,256.74,308.89,z-5.79,z+5.79],1.16)
    if(!d.mid)continue
    const v=z+s*6.02
    coat(d,wear,[x-.81,x+.81,257.02,308.37,v-.52,v+.52])
    if(d.fine)for(const y of [268.71,297.49]){
      coat(d,armour,[x-1.72,x+1.72,y-.74,y+.74,v-.81,v+.81])
    }
  }
  for(const p of [l+18,r-18]){
    seat(d,oxide,[p-5.46,p+5.46,323.21,327.48,z-6.73,z+6.73],1.36)
  }
  // Signal fittings are below the joists, not hanging over the rails.
  for(const x of [-1744,-1445,-1150]){
    const v=z+s*13.12
    coat(d,carbon,[x-13.7,x+13.7,250.7,256.48,v-.74,v+.74],1.23)
    if(s>0)hood(d,x,253.28,v+.74,18.46)
  }
}

function endHouse(d:Yard,x:number,east:boolean) {
  const z=z0
  pier(d,east?carbon:oxide,[x-31.47,x+31.47,250.28,312.78,z-59.4,z+59.4],7.16,2.27,{
    [east?'east':'west']:[[265.7,277.6,'office',10],[281.1,298.34,'return',8]],
  })
  // The two winding houses brace the trusses against lateral sway.
  // The west end also carries the oil coolers and emergency power.
  seat(d,webSteel,[x-33.46,x+33.46,308.91,325.63,z-35.3,z+35.3],4.22)
  if(!east){
    pier(d,armour,[x-30.84,x+30.84,325.32,347.21,z-30.41,z+30.41],4.21,1.09,{
      west:[[330.43,340.84,'return',6]],rear:[[331.38,342.56,'view',6]],
    })
    for(const q of [-1,1]){
      const u=x+q*12.81
      seat(d,carbon,[u-9.19,u+9.19,346.92,349.44,z-21.76,z+21.76],2.16)
      for(let i=-3;i<=3;i++){
        const a=z+i*5.22
        seat(d,wear,[u-7.46,u+7.46,349.16,350.12,a-1.38,a+1.38],.63)
      }
    }
    warning(d,x,z,346.82,14.13,1.57)
  }
  screen(d,x,281.5,43.12,31.77,z+59.04,z+66.27,blue)
}

export function bridge(d:Yard) {
  span(d,-1);span(d,1)
  endHouse(d,-1852,false)
  endHouse(d,-1036,true)
  inspection(d)
  festoon(d)
}
