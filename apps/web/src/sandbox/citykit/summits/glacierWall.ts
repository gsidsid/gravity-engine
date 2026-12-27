import type { Yard } from '../../urban/admiralty/works'
import type { Coating, V } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import type { Lane } from './glacierPlan'
import { basalt, chalk, cold, marine, nickel, rescue, seal, sodium, trench } from './section'

// Section offsets increase into the sidewall. Even the tips of the
// travelling racks stay behind the toe of the runway light channel.
type Cut = (m:Coating, near:number, far:number, lo:number, hi:number, back:number, front:number, cut?:number)=>void

function freight(d:Yard,block:Cut,z:number,v:number,odd:boolean) {
  const deck=odd?-48.17:-71.73
  // A roller shutter behind the cantilever. One side has empty brake
  // rails and a closed shutter, the reciprocal bay carries a mixed load.
  block(odd?marine:basalt,18.72,23.62,-83.77,14.26,z-v,z+v,4.83)
  block(seal,18.13,19.16,-78.62,10.11,z-v+3,z+v-3,3.27)
  block(d.lip,17.41,18.56,-75.11,7.84,z-v+5,z+v-5,1.83)
  block(trench,8.96,20,deck-5.13,deck,z-v-1.21,z+v+1.21,.88)
  block(odd?nickel:rescue,8.38,9.4,deck-3.65,deck-.72,z-v,z+v)
  for(const s of [-1,1]){
    const a=z+s*(v-2.74)
    block(d.service,10.18,20.44,-86.11,12.49,a-2.33,a+2.33,1.43)
    block(d.hull,9.62,10.42,-82.56,9.87,a-1.41,a+1.41)
    block(trench,7.69,11.83,deck-7.12,deck+5.15,a-3.8,a+3.8,1.64)
    block(sodium,7.57,8.24,deck+.32,deck+2.31,a-2.22,a+2.22)
  }
  if(!d.mid)return
  for(let j=0;j<6;j++){
    const y=2.7-j*10.17
    block(basalt,16.46,17.73,y-1.38,y+.88,z-v+6,z+v-6)
  }
  const num=odd?1:3
  for(let j=0;j<num;j++){
    const a=z+(j-(num-1)*.5)*9.21
    const h=deck+(j===2?4.92:7.21)
    block(j===1?marine:j===2?nickel:d.service,9.41,15.66,deck-.14,h,a-4.42,a+4.42,.83)
    if(!d.fine)continue
    for(const s of [-1,1]){
      const b=a+s*3.45
      block(nickel,9.26,9.66,deck+.37,h-.31,b-.23,b+.23)
    }
    block(chalk,9.23,9.55,h-2.47,h-.95,a-2.27,a-.14)
  }
}

// Daylight observation pockets sit on the protected side of the
// vertical launch guides. Each has a real deck, ceiling and two reveals.
function flight(d:Yard,l:Lane,s:number,block:Cut,z:number,v:number,odd:boolean) {
  const y=odd?-38.9:26.21
  for(const k of [-1,1]){
    const q=z+k*(v-2.2)
    block(odd?marine:d.lip,13.16,23.57,-87.62,101.43,q-3.04,q+3.04,2.36)
    block(chalk,12.45,13.66,-84.13,98.16,q-1.24,q+1.24)
    if(d.mid)for(const c of [-61.03,19.24,83.19]){
      block(trench,11.53,14.21,c-2.14,c+2.14,q-3.94,q+3.94,.59)
      block(s===k?cold:sodium,11.1,12.06,c-.68,c+.68,q-1.97,q+1.97)
    }
  }
  block(basalt,21.31,23.43,-80.16,94.61,z-v+3,z+v-3,5.2)
  // Glazing at a fixed position for all three travel distances.
  const a=l.x+s*(l.u+16.09), w=v-2.39
  const p=(h:number,b:number):V=>[a,y+h,z+b*s]
  d.g.sheet(tile.glazing,0x77828b,[p(8.12,-w),p(8.12,w),p(1.84,w),p(1.84,-w)],[-s,0,0])
  block(marine,8.34,22.73,y-3.57,y+2.16,z-v-.47,z+v+.47,1.11)
  block(d.hull,8.67,22.09,y+7.95,y+11.33,z-v-.13,z+v+.13,.89)
  block(cold,8.43,9.76,y+8.83,y+9.66,z-v+3.26,z+v-3.26)
  if(!d.mid)return
  block(trench,7.64,8.72,y-1.43,y+.41,z-v+.27,z+v-.27)
  for(let i=-1;i<=1;i++){
    const q=z+i*w*.5
    block(nickel,15.46,16.92,y+1.78,y+8.31,q-.341,q+.341)
  }
  if(!d.fine)return
  block(nickel,9.72,10.17,y+3.26,y+3.54,z-v+1.28,z+v-1.28)
  for(let i=-4;i<=4;i++){
    const q=z+i*(v-1.76)/4
    block(d.lip,9.63,10.28,y+2,y+3.65,q-.17,q+.17)
  }
}

function coldPlant(d:Yard,l:Lane,s:number,block:Cut,z:number,v:number,odd:boolean) {
  const a=l.x+s*(l.u+15.67)
  const n=d.fine?20:12
  block(marine,19.51,23.74,-88.29,-16.53,z-v,z+v,6.78)
  if(odd){
    block(seal,16.42,20.66,-84.31,-20.13,z-v+3.26,z+v-3.26,3.64)
    const count=d.mid?9:4
    for(let j=0;j<count;j++){
      const y=-78.21+54.17*j/(count-1)
      block(j===0?nickel:d.spine,10.3,17.43,y-2.67,y+1.04,z-v+5.77,z+v-5.77,.58)
    }
    block(d.service,9.51,11.77,-81.88,-22.81,z-1.83,z+1.83,1.19)
    return
  }
  for(const k of [-1,1]){
    const r=z+k*7.79
    d.t.pipe(k===s?nickel:d.service,[a,-86.13,r],[a,-17.21,r],4.55,n)
    if(d.mid)for(const y of [-67.91,-35.64])
      d.t.pipe(k===s?marine:chalk,[a,y-2.17,r],[a,y+2.17,r],5.51,n)
  }
  for(const y of [-82.51,-21.76]){
    block(basalt,9.18,21.26,y-5.22,y+5.22,z-v+.81,z+v-.81,2.54)
    block(cold,8.73,9.66,y-1.01,y+.78,z-v+6,z+v-6)
  }
}

export function sidePlant(d:Yard,l:Lane,s:number,b:number,f:number,index:number,block:Cut) {
  const odd=(index+(s<0?1:0))%2===1
  const z=(b+f)/2,v=(f-b)/2-15.9
  if(l.id===1)freight(d,block,z,v,odd)
  else if(l.id===2)flight(d,l,s,block,z,v,odd)
  else coldPlant(d,l,s,block,z,v,odd)
}
