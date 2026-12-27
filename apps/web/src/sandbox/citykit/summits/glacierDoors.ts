import type { Yard } from '../../urban/admiralty/works'
import { type Lane, slab } from './glacierPlan'
import { hood, runner, screen, throat } from './duct'
import { basalt, chalk, coat, cold, marine, nickel, pier, rescue, seal, seat, sodium, trench, web } from './section'

// The white stave count is visible from both sides of an open portal.
// The light is a hooded downlight with a solid back, set above enamel.
export function staves(d:Yard,x:number,y:number,z:number,id:number,scale=1) {
  const a=(id*4.6+3)*scale
  coat(d,trench,[x-a,x+a,y-17*scale,y+17*scale,z-.33,z+.88],2.43*scale)
  for(let i=0;i<id;i++){
    const u=x+(i-(id-1)*.5)*8.46*scale
    coat(d,chalk,[u-2.31*scale,u+2.31*scale,y-13.2*scale,y+11*scale,z+.71,z+1.12],.41*scale)
    coat(d,cold,[u-2.18*scale,u+2.18*scale,y+11.66*scale,y+12.8*scale,z+.52,z+1.24])
  }
  hood(d,x,y+14.8*scale,z+.88,a*1.53,false)
}

function airlock(d:Yard,x:number,z:number,w:number,side:number) {
  const y=slab+26.5
  const v=throat(d,x,y,w,28.6,z-.28,z+5.3,4.75,1.88,d.hull,seal)
  const n=w/2-4
  for(const s of [-1,1]){
    const a=x+s*n*.5
    coat(d,marine,[a-n*.49,a+n*.49,y-10.41,y+10.4,v-.2,z+2.6],1.04)
    coat(d,d.lip,[a-n*.41,a+n*.41,y+2.67,y+8.82,z+2.43,z+2.97],.75)
    if(!d.mid)continue
    const t=x+s*(n-.7)
    coat(d,trench,[t-.66,t+.66,y-8,y+8,z+2.48,z+3.2])
    coat(d,cold,[t-.43,t+.43,y+3.3,y+6.6,z+2.96,z+3.28])
  }
  // A two-stage loading lift returns each raised sill to apron grade.
  const p=w/2+4.86
  seat(d,basalt,[x-p,x+p,slab,slab+6.32,z-1.41,z+38.57],3.17)
  seat(d,d.service,[x-p+.83,x+p-.83,slab+5.95,slab+12.63,z-1.24,z+33.64],2.12)
  coat(d,d.lip,[x-p+3,x+p-3,slab+9,slab+12.46,z+33.52,z+34.38])
  hood(d,x,y+13.2,z+5.3,w*.58)
  if(d.fine){
    const t=x+side*(w/2+2.72)
    coat(d,trench,[t-1.3,t+1.3,y-14.2,y-8.7,z-.2,z+.58],.44)
    coat(d,sodium,[t-.73,t+.73,y-10.8,y-9.8,z+.51,z+.62])
  }
}

// Full-height inner pressure leaves. The carrier receives lateral dog
// bars, the heavy lift has a rack drive, the service dock two transfer
// doors and a deep ventilated upper air return.
function leaf(d:Yard,l:Lane,s:number,back:number,b:number,h:number) {
  const {id,x,u}=l,z=back+6.81
  const a=u-13.8,corner=18.4
  const path:[number,number][]=[[.73,b],[a-corner,b],[a,b+corner],[a,h-corner],[a-corner,h],[.73,h]]
  const p=path.map(([t,y]):[number,number]=>[x+s*t,y])
  web(d,id===2?marine:d.service,s===1?p:p.reverse(),back-.18,z)
  const c=x+s*.52*a,v=x+s*(a-13),rack=x+s*6
  runner(d,rack,b+7,h-7,z,z+4.61,7.07,id===2?d.hull:nickel)
  runner(d,v,b+27,h-27,z,z+6.31,9.31,id===1?rescue:d.lip)
  const top=h-15
  if(id===3){
    screen(d,c,h-36,a*.57,38,z-.59,z+7,basalt)
    coat(d,d.spine,[c-a*.31,c+a*.31,b+53,h-61,z-.26,z+2.74],4.37)
    hood(d,c,b+50,z,a*.56)
  }else if(id===2){
    const q=c+s*27.74
    coat(d,trench,[q-13,q+13,b+35,h-15,z-.31,z+3.17],4.83)
    coat(d,d.lip,[q-7.16,q+7.16,b+42,h-21,z+2.83,z+5.46],3.28)
    runner(d,c-s*22.61,b+45,h-24,z,z+3.66,11.53,basalt)
    for(let i=0;i<4;i++){
      const y=b+57+i*(h-b-94)/3
      coat(d,marine,[q-11.23,q+11.23,y-6.08,y+6.08,z+3.04,z+6.64],2.36)
      coat(d,i===0?rescue:d.spine,[q-7.3,q+7.3,y-2.14,y+2.14,z+6.36,z+7.29])
    }
  }else{
    for(let i=0;i<3;i++){
      const y=b+54+(top-b-59)*i/2
      coat(d,trench,[c-a*.394,c+a*.394,y-8.52,y+8.52,z-.52,z+2.99],3.8)
      coat(d,i===0?marine:d.spine,[c-a*.384,c+a*.384,y-5.95,y+5.95,z+2.73,z+5.68],1.82)
      if(!d.mid)continue
      for(const sign of [-1,1]){
        const q=c+a*.295*sign
        coat(d,basalt,[q-6,q+6,y-6.42,y+6.42,z+5.36,z+6.64],1.83)
        coat(d,nickel,[q-3,q+3,y-1.1,y+1.1,z+6.42,z+6.81])
      }
    }
  }
  airlock(d,c,z,id===3?68:39,s)
  if(!d.mid)return
  // Hard enamel running marks applied to the seam beside each runner.
  const m=x+s*13.7
  for(const h0 of [b+37,top-29]){
    for(let i=0;i<3;i++){
      const y=h0+8.2*i
      web(d,i===0?d.hull:rescue,[[m-2,y],[m+2,y+4],[m+2,y+7],[m-2,y+3]],z-.06,z+.18)
    }
  }
}

export function rearWorks(d:Yard,l:Lane) {
  const {id,x,u,left,right,rear,roof,head,stop}=l
  const z=stop-51
  coat(d,basalt,[left-1.87,right+1.87,slab,roof+1.12,rear-3,z])
  const top=head-18,base=slab+.76
  const back=throat(d,x,(base+top)/2,2*(u-2),top-base,z-.47,stop-22,22.4,8.6,
    id===2?d.hull:d.lip,seal)
  for(const s of [-1,1]){
    leaf(d,l,s,back,base+9.86,top-10.31)
    const a=x+s*(u+20)
    coat(d,trench,[a-18,a+18,slab+1,head+6,z-.81,stop-9],5.6)
    coat(d,d.spine,[a-12,a+12,slab+4,head+3,stop-10,stop-5.2],4.3)
    const q=a+s*7.83
    coat(d,id===3?cold:sodium,[q-1.06,q+1.06,slab+21,head-14,stop-5.46,stop-5])
    const t=x+s*u*.56
    hood(d,t,top-4.1,stop-22,36.21)
  }
  // Control gallery recessed beyond the stop line. Its floor is tied
  // into the door lintel and its casing goes back through the headwall.
  pier(d,d.spine,[x-u-19,x+u+19,head+4,roof+1.27,z-1.7,stop-8.2],10,2.6,{
    front:[[head+12,head+22,'view',14],[head+66,head+84,'return',23]],
  })
  staves(d,x,head+44,stop-8.2,id,1.07)
  for(const s of [-1,1]){
    const t=x+s*u*.57
    coat(d,marine,[t-31,t+31,head+29,head+57,stop-8.57,stop-5.36],6)
    hood(d,t,head+53,stop-5.36,38.72,false)
    if(d.mid)screen(d,t,head+39,49.02,15.2,stop-5.73,stop-2.24,d.lip)
  }
}
