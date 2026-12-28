import { metal } from '../../port/metalwork'
import type { V } from '../../vessel/geometry'
import { both, iron, nickel } from './stock.ts'
import type { Seat } from './outworksSeat.ts'

const zinc=metal.turned(0x90958b), bronze=metal.satin(0x947e58)

// A shallow open collector discharges into an exposed pair of leaders.
// The header webs are on the 5 m square service grid, never in a room.
export function rain(q:Seat):V {
  const {h,end,wall,lip,rib,pad,block,pier,stay,tube,blade,lock,mid,fine}=q
  const r=h.roof,y=h.floor,k=h.soffit
  for(const offset of [2,7]){
    block(rib,47.91,k+offset,53.42,42.57,1.01,1.82,.091)
    block(lip,47.94,k+offset+.078,54.38,42.18,.22,.42,.047)
  }
  for(let i=0;i<8;i++){
    const a=27.96+5*i
    stay(wall,[a+.426,k+(i%2?6.574:2.426),53.74],[a+4.574,k+(i%2?2.426:6.574),53.74],.815,1.28,.063)
    if(mid&&!(i%2))block(iron,a,k+2.06,54.43,1.85,1.28,.74,.11)
    if(fine&&!(i%2))for(const b of both)lock(a+.5*b,k+2.08,54.79,.139)
  }
  // The head turns the air path out of the upper plenum, clear of the
  // underside of the collector. The hinge boxes carry two lifting eyes.
  block(wall,84.86,k+4.7,54.18,33.82,8.73,3.58,.23)
  block(pad,82.11,k+4.24,55.94,24.74,5.49,.63,.11)
  for(const b of both) {
    const x=82.11+b*6.11
    block(lip,x,k+5.46,56.56,11.81,2.29,1.46,.13)
    block(rib,x,k+3.37,56.32,11.69,.72,.61)
    if(mid) {
      for(const a of both)block(bronze,x+4.69*a,k+4.44,57.32,.86,2.81,.313,.072)
      if(fine)for(const a of both)lock(x+4.69*a,k+5.24,57.47)
    }
  }

  // Two distinct leaf banks. Each head lip bends down 45 degrees to
  // keep driving rain off the dark mesh in the back of the duct.
  if(end<0){
    for(const b of both){
      const x=82.07+b*5.64
      for(let i=0;i<8;i++) {
        const a=y+5.42+i*4.06
        blade(i===0||i===7?lip:wall,x,a,53.51,11.17,3.23,.664,.971)
        if(mid)block(i===7?bronze:zinc,x,a-.975,56.77,10.66,.181,.191)
      }
      pier(lip,82.07+b*10.67,56.29,y+2.07,k+.75,.91,1.71,.105)
    }
    pier(rib,82.07,55.11,y+2.14,k+.68,.96,3.27,.06)
    if(mid){
      for(const a of [y+4,y+18.82,k-4]){
        block(rib,82.07,a,56.83,1.49,1.45,.77,.083)
        lock(82.07,a,57.21,.221)
      }
    }
  }

  // Overflow on the outside, smaller supply riser on the inside.
  // Ferrules bear on the masonry post through dedicated stand-offs.
  for(const b of both) {
    const x=100.11+b*1.56,rad=b>0?1.22:.82
    tube(b>0?wall:zinc,[x,y+1.32,56.65],[x,r+1.91,56.65],rad)
    for(const a of [y+3.71,y+18.57,k-4.03,k+6.31]){
      block(rib,x,a,55.39,2.31,1.05,3.37,.187)
      tube(bronze,[x,a-.572,56.65],[x,a+.531,56.65],rad+.215)
      if(mid)block(iron,x+.29,a+.012,56.71+rad,.75,1.34,.6,.078)
      if(fine)lock(x+.29,a+.03,57+rad,.166)
    }
  }
  // Walkable bypass, flanged open trough and square rain hopper.
  block(wall,85.47,r+1.19,52.39,37.34,2.83,11.19,.23)
  block(iron,85.01,r+2.58,52.48,35.29,.675,9.34,.094)
  for(const b of both)block(lip,85.19,r+3.06,52.4+4.64*b,37.19,1.13,1.34,.087)
  for(const b of both)block(wall,85.21+b*18.04,r+3.24,52.39,1.36,1.88,10.11,.19)
  for(const a of [71.32,85.07,98.28]) {
    block(rib,a,r+4.28,52.49,2.4,3.46,8.64,.124)
    block(lip,a,r+6.16,52.28,2.77,.82,10.25,.121)
  }
  block(wall,85.09,r+6.73,51.37,30.69,1.41,3.62,.226)
  if(mid){
    for(let j=0;j<6;j++) {
      const x=72.96+j*4.74
      block(iron,x,r+6.68,53.17,4.27,.97,.72,.091)
      if(fine)block(nickel,x,r+6.58,53.57,3.87,.17,.172)
    }
    for(const x of [76.34,91.42])tube(zinc,[x,r+2.58,53.22],[x,r+6.43,53.22],.34)
  }
  return [98.1,r+7.435,51.36]
}
