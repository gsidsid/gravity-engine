import type { Yard } from '../../urban/admiralty/works'
import { interval, type Volume } from './plan'
import { metal } from '../../port/metalwork'
import { festoonBoxes, festoon, inspection, plate } from './derrickPower'
import { lift, lower, upper, pitch } from './derrickLift'
import { coat, seat, web, pier } from '../summits/section'
import { hood, screen } from '../summits/duct'
import { casting, warning } from '../summits/copperCast'
import { armour, blue, brass, carbon, machined, oxide, run, studs, walk, wear, webSteel, z0 } from './derrickStock'

export const way=(s:number)=>z0+s*49
const l=-1894,r=-995

const redLead=metal.enamel(0xae4f2d)
const iron=metal.grit(0x282f32)
const bottom=lower+262.17,top=upper+302.67
const setback=(pitch-(top-bottom))/2
const node=(i:number)=>run[0]+i*pitch

export function bridgeBoxes() {
  const out:Volume[]=[]
  for(const s of [-1,1]){
    const z=way(s),p=s<0?-1852:-1036
    out.push(interval(l,r,z-19,z+19,lower+242,lower+272))
    out.push(interval(l,r,z-19,z+19,upper+288,upper+328))
    out.push(interval(p-37,p+37,z0-68,z0+69,lower+245,upper+362))
    for(let i=0;i<=6;i+=2){
      const x=node(i)
      out.push(interval(x-7,x+7,z-11,z+11,lower+271,upper+289))
    }
    // Four cuts per inclined web. Keep the open triangles clear and
    // reserve the straight service posts independently of the lattice.
    for(let i=0;i<6;i++)for(let j=0;j<4;j++){
      const size=(top-bottom)/4,a=node(i)+setback+j*size
      const y=bottom+(i%2?3-j:j)*size
      out.push(interval(a-11,a+size+11,z-11,z+11,y,y+size))
    }
  }
  return [...out,...festoonBoxes]
}

// A plate girder on each edge of the rail bed. The ends of each
// diagonal die inside a transverse node, leaving room for flange welds.
function diagonal(d:Yard,z:number,i:number) {
  const rising=i%2===0,k=rising?1:-1
  const a=node(i)+setback,b=node(i+1)-setback
  const u=rising?bottom:top,v=rising?top:bottom
  const bar=(p:number,w:number,from:number,to:number,m:typeof blue)=>{
    const e=w>4?0:w>1.5?.19:.11
    const path:[number,number][]=[[a+e+p-w,u+k*e],[a+e+p+w,u+k*e],
      [b-e+p+w,v-k*e],[b-e+p-w,v-k*e]]
    web(d,m,rising?path:path.reverse(),from,to,iron)
  }
  bar(0,9.31,z-9.17,z+9.17,iron)
  for(const q of [-1,1]){
    bar(q*9.14,1.19,z-10.34,z+10.34,webSteel)
    if(d.fine){
      const v=z+q*9.41
      bar(0,1.82,v-.47,v+.47,carbon)
    }
  }
}

function gusset(d:Yard,x:number,z:number,s:number,i:number) {
  const heel=i%2===0
  const b=heel?244.54:290.82,h=heel?268.76:321.04
  const v=z+s*12.56
  const y=heel?252.06:289.24
  coat(d,iron,[x-23.32,x+23.32,y,y+19.24,z-12.41,z+12.41],5.31)
  casting(d,i===0||i===6?oxide:webSteel,x,b,h,42.32,v-s*.53,v+s*2.16,6.32,1.13)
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

function span(d:Yard,low:Yard,high:Yard,s:number) {
  const z=way(s)
  coat(low,webSteel,[l,r,242.63,257.15,z-13.12,z+13.12],5.24)
  coat(low,carbon,[l+1.67,r-1.67,243.76,250.03,z-13.51,z+13.51],2.41)
  // Continuous, closed torque box. A broad oxide side plate crests
  // above the black tension members on both approaches to the dock.
  coat(high,redLead,[l+1.81,r-1.81,298.43,323.53,z-14.05,z+14.05],6.18)
  coat(high,iron,[l+4.41,r-4.41,296.04,301.18,z-14.38,z+14.38],2.37)
  seat(high,wear,[l+8,r-8,322.91,324.58,z-6.72,z+6.72],2.61)
  seat(high,machined,[l+9,r-9,324.42,325.61,z-2.17,z+2.17],1.33)
  walk(high,l+26,r-26,323.77,z+s*15.29,s)
  for(let i=0;i<=6;i++){
    const x=node(i)
    gusset(i%2?high:low,x,z,s,i)
    if(i<6)diagonal(d,z,i)
    if(i===0||i===6){
      seat(d,webSteel,[x-6.16,x+6.16,lower+256.27,upper+308.41,z-10.77,z+10.77],2.26)
      continue
    }
    if(i%2!==0)continue
    // Verticals take the services down to the lower maintenance line.
    seat(d,carbon,[x-3.72,x+3.72,lower+256.74,upper+304.89,z-6.73,z+6.73],1.16)
    if(!d.mid)continue
    const v=z+s*7.02
    coat(d,wear,[x-1.12,x+1.12,lower+257.02,upper+302.37,v-.52,v+.52])
    for(const y of [lower+283.71,upper+278.49]){
      coat(d,armour,[x-2.92,x+2.92,y-1.74,y+1.74,v-.81,v+.81],.61)
    }
  }
  for(const p of [l+18,r-18]){
    seat(high,oxide,[p-5.46,p+5.46,323.21,327.48,z-6.73,z+6.73],1.36)
  }
  // Signal fittings are below the joists, clear of the rail sweep.
  for(const x of [-1744,-1445,-1150]){
    const v=z+s*13.12
    coat(low,carbon,[x-13.7,x+13.7,250.7,256.48,v-.74,v+.74],1.23)
    if(s>0)hood(low,x,253.28,v+.74,18.46)
  }
}

function endHouse(base:Yard,d:Yard,x:number,east:boolean) {
  const z=z0
  pier(base,east?carbon:oxide,[x-31.47,x+31.47,lower+250.28,upper+312.78,z-59.4,z+59.4],7.16,2.27,{
    [east?'east':'west']:[[lower+265.7,lower+277.6,'office',10],[upper+281.1,upper+298.34,'return',8]],
    rear:[[lower+301.37,lower+309.24,'view',6],[upper+266.71,upper+280.42,'return',5]],
    front:[[lower+309.52,lower+319.76,'view',6]],
  })
  // A maintenance gallery over the cooling slots gives access to the
  // rail-end brake, raised clear of the forward inspection platform.
  const y=lower+305.63
  seat(base,iron,[x-25.46,x+25.46,y-2.23,y-.32,z+58.09,z+64.91],1.17)
  walk(base,x-25.32,x+25.32,y,z+64.26,1)
  for(const s of [-1,1]){
    const a=x+s*18.42
    coat(base,oxide,[a-2.31,a+2.31,y-6.41,y-1.62,z+58.72,z+62.14],1.02)
  }
  hood(base,x,lower+322.18,z+59.4,28.92)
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
  screen(base,x,lower+281.5,43.12,31.77,z+59.04,z+66.27,blue)
}

export function bridge(d:Yard) {
  const low=lift(d,lower),high=lift(d,upper)
  span(d,low,high,-1);span(d,low,high,1)
  endHouse(d,high,-1852,false)
  endHouse(d,high,-1036,true)
  inspection(low)
  festoon(low)
  plate(high)
}
