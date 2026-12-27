import { type Yard, sides, ink, zinc, rib } from '../../urban/admiralty/works'
import { pad, slab, jamb, intake, beacon, legend, weld } from '../fabric/armour'
import { trench, nickel, cold, sodium, marine, chalk, rescue } from '../summits/section'
import { tug, freight, fireCabinet } from './slipwayFleet'

// Physical half-width, half-depth and crown above the slab. Bookings
// use the gear footprint and never a continuous invisible side wall.
export const clearance = {
  fire:[8.7,9.5,10.44], freight:[10.86,24.4,15.28],
  tug:[9.67,22.4,8.837], tender:[10.68,23.9,10.664],
  cooler:[10.94,19.2,13.267], press:[11.67,22.27,17.75], reel:[11.4,19.84,13.976]
} as const
export type Fitting = keyof typeof clearance

export function station(d:Yard,x:number,y:number,z:number,s:number,kind:Fitting) {
  const [w,v]=clearance[kind]
  pad(d,x,z,2*w-.17,2*v-.119,y,y+.538,2.611,trench,.126)
  const b=y+.432
  if(kind==='fire')fireCabinet(d,x,b,z,s)
  else if(kind==='freight')freight(d,x,b,z)
  else if(kind==='tug'||kind==='tender')tug(d,x,b,z,kind==='tender')
  else if(kind==='cooler')cooler(d,x,b,z,s)
  else if(kind==='reel')winch(d,x,b,z)
  else press(d,x,b,z,s)
}

// Paired cable drums under a grating. The three large longitudinal
// castings carry both bearing axles. The brake drum clears the deck.
function winch(d:Yard,x:number,y:number,z:number) {
  const {t,box,mid,fine}=d
  const n=fine?20:mid?14:10
  pad(d,x,z,19.825,32.615,y,y+1.937,3.469,marine,.373)
  const k=y+7.027
  for(const s of sides){
    const a=z+7.249*s
    const c=x+s*8.13
    t.pipe(weld,[x-9.613,k,a],[x+9.613,k,a],1.347,n)
    t.pipe(ink,[x-5.372,k,a],[x+5.371,k,a],3.786,n)
    slab(d,[c,k-.655,3.269,10.783,1.383],z-12.788,z+13.143,d.service,.371,nickel)
    for(const q of sides) {
      const u=x+q*5.73
      t.pipe(q===s?rescue:d.lip,[u-.672,k,a],[u+.683,k,a],4.788,n)
      const v=x+q*9.831
      t.pipe(zinc,[v-.673,k,a],[v+.678,k,a],1.908,n)
    }
    if(!mid)continue
    for(let i=0;i<(fine?10:5);i++){
      const u=x-4.394+i*8.832/(fine?9:4)
      t.pipe(i%3?d.lip:nickel,[u-.367,k,a],[u+.383,k,a],3.991,n)
    }
    box(cold,c,k-.428,z+13.227,1.389,3.613,.391)
  }
  const a=z+14.882
  box(rib,x,y+2.831,a,12.673,3.884,2.619,.427)
  box(d.feature,x,y+3.664,a+1.297,8.93,1.14,.442)
  if(mid)for(const s of sides)
    t.pipe(nickel,[x+3.824*s,y+4.589,a],[x+3.824*s,y+6.123,a],.634,8)
}

function cooler(d:Yard,x:number,y:number,z:number,s:number) {
  const {box,t,mid,fine}=d
  const a=x+3.997*s,q=x-5.742*s
  pad(d,x,z,19.728,35.317,y,y+1.842,2.444,rib,.35)
  slab(d,[a,y+6.812,11.033,11.687,[.812,.812,2.414,2.414]],
    z-15.367,z+14.831,d.hull,.627,d.lip)
  intake(d,a,y+6.84,z+14.811,8.163,7.257,6)
  for(let j=-1;j<=1;j++){
    const v=z+j*9.792
    t.pipe(j?marine:nickel,[q,y+1.417,v],[q,y+10.097,v],3.119,mid?12:8)
    t.pipe(weld,[q,y+9.566,v],[q,y+11.673,v],2.578,mid?12:8)
    t.pipe(d.lip,[q,y+10.684,v],[a,y+10.684,v],1.845,mid?12:8)
    if(!mid)continue
    t.pipe(ink,[q,y+6.321,v],[q,y+7.018,v],3.496,12)
    for(const k of fine?[3.484,5.284,8.862]:[3.484])
      t.pipe(k>4?nickel:rescue,[q,y+k-.21,v],[q,y+k+.26,v],3.339,12)
  }
  box(cold,a,y+11.471,z+14.838,5.072,.503,.361)
  if(mid)for(let i=0;i<6;i++)
    box(d.lip,a,y+12.659,z-11.634+i*4.627,7.816,.482,1.949,.133)
}

// A transfer bolster on two separate rams. The heel and tilt locks are
// outside both pistons; the central pocket remains visibly open.
function press(d:Yard,x:number,y:number,z:number,s:number) {
  const {box,t,mid,fine}=d
  const p=x+s*5.783
  pad(d,x,z,21.594,40.794,y,y+2.364,3.166,d.service,.544)
  for(const k of sides){
    const v=z+k*11.184
    const a=x-s*4.167
    slab(d,[p,y+8.539,7.267,15.216,2.119],v-5.424,v+5.394,marine,.751,nickel)
    t.pipe(d.lip,[a,y+1.614,v],[a,y+8.389,v],4.127,mid?14:8)
    t.pipe(zinc,[a,y+7.461,v],[a,y+14.486,v],2.34,mid?14:8)
    t.pipe(ink,[a,y+6.148,v],[a,y+7.264,v],4.666,mid?14:8)
    box(d.feature,p,y+11.978,v+5.441,3.869,1.719,.535)
    if(mid)for(const e of sides){
      const q=p+e*2.671
      box(rib,q,y+7.91,v+5.282,.781,9.283,.869)
      if(fine)box(cold,q,y+5.003,v+5.731,.321,1.975,.308)
    }
  }
  pad(d,x-1.97*s,z,14.734,36.615,y+13.343,y+15.213,3.541,rib,.541)
  for(const k of sides)
    box(k>0?rescue:nickel,x-1.881*s+k*5.318,y+15.547,z,2.354,1.253,30.127,.191)
}

// A low, segmented buffer at the end of the rail pair. Backstop edges
// stay well inside the narrower of the two rear pressure doors.
export function receiver(d:Yard,x:number,y:number,z:number,id:number) {
  const {box,t,mid,fine}=d
  const stock=id===1?marine:id===2?d.service:rescue
  pad(d,x,z,55.412,25.249,y,y+2.159,5.239,rib,.499)
  const q=z+7.273,h=y+11.421
  slab(d,[x,y+8.638,45.892,14.421,[2.467,2.467,4.829,4.829]],z-10.737,q,stock,1.031,d.lip)
  slab(d,[x,h,34.982,6.92,1.421],q-.172,q+.963,trench,.269,weld)
  legend(d,['CARRIER','HEAVY LIFT','SERVICE'][id-1],x,h,q+.986,31.647,4.769,cold)
  box(sodium,x,y+7.169,q+.037,31.172,.698,.518)
  const n=mid?12:8
  for(const s of sides){
    const a=x+18.768*s
    slab(d,[a,y+6.513,8.193,9.796,1.479],q-5.347,q+1.593,ink,.763,zinc)
    t.pipe(d.lip,[a,y+6.391,q+.941],[a,y+6.391,q+3.427],3.317,n)
    t.pipe(rib,[a,y+6.391,q+3.22],[a,y+6.391,q+5.691],2.598,n)
    box(d.hull,a,y+6.391,q+5.732,2.773,.688,.394)
    beacon(d,x+s*14.276,y+15.68,z-1.484,.528,s===1?1:1.334)
    if(!mid)continue
    for(const u of sides){
      const b=x+s*9.332+u*3.372
      box(nickel,b,y+4.561,q+.082,5.842,2.778,1.17,.34)
      box(ink,b,y+4.555,q+.629,4.643,1.947,.316)
      if(fine)for(let j=-1;j<=1;j++)box(weld,b,y+4.551+j*.461,q+.824,4.328,.217,.249)
    }
  }
}
