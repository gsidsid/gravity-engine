import { type Yard, sides } from '../../urban/admiralty/works'
import { Z } from '../../vessel/geometry'
import { pad, slab, intake, legend, beacon, jamb } from '../fabric/armour'
import { walk } from './derrickStock'
import { ash, copper, forged, lamp, lining, ochre, patch, pump, raw, shell, stain, yardLight } from './hullStock'
import { pipeway } from './scrubberLines'

// The thrust locks are tested in pairs. Each unit shares a pressurised
// header and returns through an isolated control pack facing the haul road.
export function testCell(d:Yard,x:number,y:number,z:number) {
  const {t,box,mid,fine}=d
  const n=fine?24:mid?16:10,a=x-8.65
  pad(d,x,z,63.18,108.49,y,y+2.21,5.13,raw,.47)
  pad(d,a,z,41.66,101.83,y+1.74,y+5.68,5.12,ash,.89)
  const q=y+45.5
  // Different indexing depths expose one extended piston and one closed
  // in its shoe. A full-height tie and return attach both to the bedplate.
  for(const s of sides) {
    const v=z+s*21.45,h=s>0?20.61:29.57
    const base=y+5.24
    pad(d,a,v,29.38,29.29,base,y+9.12,5.16,pump,.47)
    t.pipe(stain,[a,y+8.85,v],[a,y+h,v],10.72,n)
    t.pipe(forged,[a,y+h-.71,v],[a,q,v],7.61,n)
    for(const j of [11.64,h-1.87]){
      t.pipe(ash,[a,y+j-1.47,v],[a,y+j+1.49,v],11.94,n)
      if(mid)t.pipe(copper,[a,y+j-.51,v],[a,y+j+.49,v],12.22,n)
    }
    t.pipe(ochre,[a,q-5.13,v],[a,q-1.42,v],9.21,n)
    for(const k of sides){
      const p=a+k*14.64
      t.pipe(raw,[p,y+4.81,v],[p,q+2.19,v],2.81,n)
      box(patch,p,y+8.99,v,7.41,7.37,9.44,.82)
      if(mid){
        box(pump,p,q-6.29,v,7.02,9.72,9.36,.86)
        t.pipe(forged,[p,q+2.01,v],[p,q+6.69,v],3.26,8)
      }
    }
    pad(d,a,v,39.36,21.16,q-2.02,q+4.84,3.41,shell,1.1)
    box(ash,a,q+1.47,v+10.62,25.84,3.28,.83)
    box(s===1?yardLight:lamp,a,q+1.58,v+11.03,19.2,.91,.62)
  }
  // The back plate receives the full vertical stroke. Two internal race
  // rails bridge the pair, with the hydraulic umbilicals on the east side.
  for(const s of sides){
    const p=a+s*8.93
    pad(d,p,z,6.93,83.62,q+3.84,q+7.66,1.64,pump,.55)
    if(mid)pad(d,p,z,3.16,80.74,q+7.34,q+8.51,.71,forged,.14)
  }
  pad(d,a,z,31.81,11.86,q+6.89,q+9.82,2.49,stain,.48)
  const u=x+19.22,v=z-21.35
  const face=v+16.56
  slab(d,[u,y+16.83,20.57,29.92,[1.9,1.9,5.16,5.16]],v-20.31,face,pump,1.26,patch)
  intake(d,u,y+12.63,face,16.91,12.75,8)
  slab(d,[u,y+23,17.53,5.92,1.44],face-.31,face+.83,ash,.38)
  legend(d,'TEST',u,y+23.1,face+.85,11.59,2.91,shell)
  box(lamp,u,y+26.51,face+.19,11.06,.83,1.31)
  beacon(d,u+3.37,y+31.65,v-6.21,.76)
  for(const s of sides) {
    const h=s>0?y+29.12:y+24.32
    const b=v+6.54*s
    pipeway(d,s===1?stain:lining,[[u,h,b],[u-7.46,h,b],[u-14.96,h+7.5,b],[u-14.96,q-.23,b]],1.57,Z)
    const p=u+s*7.99
    box(raw,p,y+6.72,v-18.42,6.34,10.18,7.03,.92)
    if(mid)box(ochre,p,y+4.72,v-15.07,2.21,1.13,1.07)
  }
  const foot=z+43.29
  pad(d,a,foot,38.28,11.63,y+4.71,y+10.28,2.17,raw,.74)
  walk(d,a-18.16,a+18.16,y+10.65,foot+4.32,1)
  if(mid) {
    for(const s of sides)box(yardLight,a+s*11.4,y+8.13,foot+5.86,8.32,.74,.57)
    for(let j=0;j<4;j++){
      const p=x+18.55
      box(j===3?ochre:ash,p,y+3.19+j*1.7,z+36.6,17.38-j*3.77,2.51,14.47-.21*j)
    }
    box(raw,x+10.44,y+7.72,z+36.6,4.97,6.51,13.6)
  }
}

// Replacement shield cartridges stand in comb-shaped slots so the upper
// crane can take one at a time. Their lower sockets take the lifting forks.
export function cartridgeBank(d:Yard,x:number,y:number,z:number){
  const {mid,fine,box}=d
  pad(d,x,z,36.69,64.21,y,y+2.96,4.93,raw,.46)
  for(const s of sides){
    const p=x+s*14.47
    pad(d,p,z,5.19,58.32,y+2.61,y+5.32,1.35,ash,.3)
    for(const k of [-1,0,1]){
      const q=z+k*24.9
      pad(d,p,q,6.67,6.28,y+4.84,y+26.22,1.17,stain,.39)
      box(patch,p,y+10.14,q,7.14,8.16,7.67,.56)
      if(mid)box(k===1?lamp:ochre,p,y+12.62,q+3.85,4.53,.87,1.01)
    }
    box(ochre,p,y+25.19,z,5.34,5.44,56.77,.8)
    if(mid)pad(d,p,z,2.46,54.32,y+27.57,y+28.12,.74,forged)
  }
  for(let i=0;i<5;i++){
    const q=z-20.3+i*10.25
    pad(d,x,q,28.34,7.48,y+2.5,y+6.51,1.92,lining)
    if(i===2)continue
    const h=i===3?24.56:29.2
    const w=21.74
    slab(d,[x,y+(h+6.1)*.5,w,h-6.1,[2.45,2.45,5.04,5.04]],q-2.99,q+2.99,
      i===4?shell:i===1?stain:pump,.71,patch)
    const u=y+(h+5.2)*.5
    if(mid||i===4) {
      slab(d,[x,u,17.92,h-10,3.37],q+2.62,q+3.47,ash,.26)
      jamb(d,[x,u,17.38,h-10.43,3.28],q+3.36,.69,1.26,forged)
      for(const k of sides)box(patch,x+k*3.07,u+.05,q+3.64,3.92,h-16.88,1.09)
    }
    if(fine)for(const k of sides){
      const p=x+4.07*k
      box(ash,p,y+h-.19,q,4.03,1.37,3.27,.34)
      box(ochre,p,y+h+.49,q,2.84,.91,1.64,.23)
    }
  }
  slab(d,[x,y+4.66,24.44,4.77,1.23],z+25.43,z+30.8,pump,.66)
  for(const k of sides)box(ash,x+5.54*k,y+4.66,z+30.83,6.61,2.53,.69)
}
