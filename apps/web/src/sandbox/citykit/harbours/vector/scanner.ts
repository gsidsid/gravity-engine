import { type Yard, ink, rib, ruby, sides, zinc } from '../../../urban/admiralty/works'
import { beacon, cast, jamb, lamp, pad, slab, weld } from '../../fabric/armour'
import { brass, nickel, ochre, porcelain, sight, tread } from '../lofts/fabric'
import { interval, type Book } from '../plan'
import { inland } from '../reveal'
import { climb } from './maintenance'

// Replaceable transmit/receive cassettes in a recessed face. The lowest
// band is the service shelf, with an individual field connector per rack.
// Origin on the wall. Allow 10 m in front of it for waveguides and seal.
export function array(d:Yard,x:number,y:number,z:number,w:number,h:number,n:number,k:number){
  const {t,box,mid,fine}=d
  const rx=w*.5,ry=h*.5
  slab(d,[x,y,w,h,7.5],z-.81,z+3.2,cast,1.06)
  jamb(d,[x,y,w+.43,h+.63,7.37],z+1.13,7.38,4.89,d.alum)
  const step=(w-15)/n,pitch=(h-15)/k
  // Keep the waveguide joints on the first streamed version. The
  // screen must read as banks of replaceable elements during approach.
  for (let j=1;j<k;j++) {
    const p=y+pitch*(j-k*.5)
    box(j%3 ? nickel : d.lip,x,p,z+5.362,w-12.131,1.193,3.337)
    if(mid) box(rib,x,p,z+7.086,w-14.544,.441,.634)
  }
  for(let i=0;i<n;i++){
    const u=x+(i-(n-1)*.5)*step
    box(i%4===0?rib:ink,u,y,z+3.14,step-.35,h-12,1.84)
    if(i>0) {
      const x0=u-step*.5
      box(i%4 ? weld : d.lip,x0,y,z+5.741,i%4 ? .991 : 1.89,h-12.113,3.782)
      if (i%4===0) box(brass,x0,y-ry+9.547,z+7.826,1.284,5.102,1.112)
    }
    if(!mid)continue
    box(i%4===0?brass:nickel,u,y-ry+3.11,z+8.84,step*.816,1.27,1.01)
    for(let j=0;j<k;j++){
      const p=y+(j-(k-1)*.5)*pitch
      const tall=pitch-.72,span=step-.69
      if(fine)slab(d,[u,p,span,tall,1.21],z+3.69,z+5.28,(i+j)%3===0?d.lip:weld,.38)
      else box((i+j)%3===0?d.lip:weld,u,p,z+4.32,span,tall,1.71)
      box((i+2*j)%7 ? tread : d.spine,u,p,z+5.13,span-.98,tall-1.24,1.34)
      if(!fine)continue
      // Recessed slots in orthogonal pairs for the two polarisations.
      for(const s of sides){
        box(rib,u+s*span*.21,p+tall*.172,z+5.83,span*.071,tall*.374,.48)
        box(ink,u+s*span*.21,p-tall*.223,z+5.79,span*.319,tall*.076,.64)
        const q=u+s*(span*.5-.88)
        t.pipe(i%4===0?brass:nickel,[q,p,z+5.49],[q,p,z+6.02],.287,6)
      }
    }
  }
  for(const s of sides){
    const u=x+s*(rx-2.31)
    box(d.service,u,y,z+8.92,3.65,h-19.18,1.57)
    box(s<0?lamp:sight,u,y-ry+15.72,z+9.62,2.12,6.31,.59)
  }
}

// The search screen turns in azimuth on the large slewing ring. Its
// service side has restrained vertical ribs, cable ducts and slip rings.
// Overall survey W+10 by 96 m, crown 42 + H, incl. the two corner lights.
function scanner(d:Yard,x:number,y:number,z:number,w:number,h:number){
  const {t,box,fine,mid}=d,n=fine?48:mid?24:12
  pad(d,x,z,109,91,y-.39,y+6,16,d.spine,.75)
  t.pipe(ink,[x,y+5.61,z],[x,y+13.9,z],37,n)
  t.pipe(brass,[x,y+13.1,z],[x,y+17.12,z],34,n,31)
  t.pipe(nickel,[x,y+16.64,z],[x,y+28.37,z],29,n,24)
  climb(d,x,y,z+45.5,6)
  const b=y+32,p=b+h*.5
  pad(d,x,z,113,69,y+24.76,b+3.43,11,d.service,.81)
  slab(d,[x,p,w,h,7.69],z-11.23,z+8,d.hull,2.38)
  array(d,x,p,z+8,w-3,h-3,Math.floor(w/18),Math.floor(h/16))
  const rear=inland(d,x,z-11.23)
  rear.box(ink,0,p,.98,w-22,h-13,4.96)
  for(const s of sides){
    beacon(d,x+s*(w*.5-18),b+h,z,1.71,s+2)
    rear.box(d.spine,0,p+s*(h*.5-7.59),4.38,w-27,6.25,9.83)
  }
  // Guarded technician walk on the moving side of the bearing.
  // The access cage hangs from the moving ledge. Its lowest tread
  // clears the fixed race, lining up with the plinth at the park mark.
  rear.box(rib,0,b+2.794,15.78,w-31,3.233,15.48)
  rear.box(nickel,0,b+4.417,22.514,w-32.161,.669,2.918)
  for(const s of sides) {
    const width=w*.5-22.73, u=s*(width*.5+5.221)
    rear.box(weld,u,b+6.181,22.917,width,.417,.578)
    rear.box(d.spine,u,b+7.378,22.912,width,.397,.605)
    if (mid) for(let j=0;j<6;j++)
      rear.box(j%3?weld:ochre,u+width*(j/5-.5),b+5.956,22.962,.634,3.41,.718)
  }
  rear.box(d.service,0,b+3.131,25.261,9.583,2.713,7.161,.482)
  climb(rear,0,y+6.613,28.8415,29.874)
  for(const s of sides) {
    rear.box(rib,s*1.277,y+21.337,31.31,.284,29.746,.305)
    for(let j=0;j<7;j++)
      rear.box(j===0?ochre:weld,s*1.146,y+8.27+j*4.367,30.16,.51,.362,2.754)
  }
  const count=Math.round(w/24)
  for(let i=0;i<count;i++){
    const a=(w-41)*(i/(count-1)-.5)
    rear.box(i%4===0?d.feature:nickel,a,p,5.21,4.09,h-4.86,12.38,mid?.47:0)
    rear.box(d.lip,a,b+2.523,9.621,6.787,6.117,11.31)
    if(!mid) {
      if(Math.abs(a)>5)rear.box(weld,a,b+5.894,22.983,.712,3.612,.821)
      continue
    }
    for(const s of sides){
      const q=p+s*(h*.5-7.13)
      rear.box(cast,a,q,11.33,7.14,4.39,3.85,.48)
      rear.t.pipe(brass,[a,q,12.51],[a,q,14.7],1.58,12)
      if(fine)rear.t.pipe(zinc,[a,q,14.08],[a,q,15.05],.768,8)
    }
  }
  for (const s of sides) {
    const a=x+s*41
    box(rib,a,y+13.037,z,17.332,14.798,25.281,1.716)
    box(weld,a,y+19.473,z,18.792,4.463,21.977,.991)
    if(mid) {
      t.pipe(nickel,[a,y+19.964,z],[a,y+26.118,z],6.231,fine?20:10)
      for(const k of sides)
        box(ochre,a,y+14.047,z+k*12.74,10.236,2.792,1.228)
    }
  }
  if(!mid)return
  for(const s of sides){
    const q=z+s*32
    box(rib,x,y+7.52,q,44,5.01,9.37,.6)
    if(fine)for(let i=-3;i<=3;i++){
      t.pipe(zinc,[x+i*5.82,y+9.57,q],[x+i*5.82,y+11.41,q],1.21,6)
    }
  }
}

// Staggered VHF blades and an obstruction light on an earthed post.
export function aerial(d:Yard,x:number,y:number,z:number,h:number){
  const {t,box,mid,fine}=d
  pad(d,x,z,14,17,y-.372,y+7.6,2.1,d.service,.47)
  t.pipe(rib,[x,y+7,z],[x,y+h*.75,z],2.14,mid?12:6,1.21)
  t.pipe(porcelain,[x,y+h*.74,z],[x,y+h-.38,z],1.18,mid?10:6,.74)
  for(let i=-1;i<2;i++){
    const p=y+h*(.55+i*.126),span=13-i*2
    box(nickel,x,p,z,2*span,1.63,2.14)
    for(const s of sides){
      const a=x+s*(span-.91)
      box(i===0?d.feature:d.hull,a,p,z,1.79,10.81,1.93)
      if(!mid)continue
      t.pipe(zinc,[a,p+4.98,z],[a,p+7.26,z],.41,6,.17)
      if(fine)t.pipe(brass,[a,p,z+.7],[a,p,z+1.48],.441,8)
    }
  }
  t.pipe(ruby,[x,y+h-.74,z],[x,y+h,z],.83,8)
  d.g.lamp([x,y+h,z],ruby[0],9.6,2)
}

// The identification mast feeds the same equipment room as the search
// screen. Run the screened pair over the roof to a sealed right-angle
// pull box, clear of the rotating envelope. The lid can lift off intact.
export function terminal(book:Book,name:string,x:number,y:number,z:number,w:number,h:number,
  a:number,b:number,post:number) {
  const u=x+Math.sign(a-x)*26
  const left=Math.min(u,a),right=Math.max(u,a)
  book(name,[
    [x,z,w*.5+5,48,y-.39,y+h+42],[a,b,16,10,y-.39,y+post],
    interval(left-6,right+6,b-6,b+6,y-.39,y+5),
    interval(u-4,u+4,z+34,b+3,y-.39,y+4)
  ],d=>{
    const {t,box,mid,fine}=d
    scanner(d,x,y,z,w,h)
    aerial(d,a,y,b,post)
    box(rib,(left+right)*.5,y+.84,b,right-left,1.94,6.7)
    box(cast,u,y+.88,(z+34+b)*.5,6.4,2.12,b-z-34)
    pad(d,u,b,10.74,10.98,y-.19,y+3.21,1.39,d.service,.38)
    pad(d,u,b,9.75,9.87,y+2.84,y+3.94,1.22,d.lip,.26)
    if(!mid)return
    for(const s of sides){
      const m=s===1?brass:nickel
      t.pipe(m,[left+1.97,y+2.18,b+s*1.7],[right-1.97,y+2.18,b+s*1.7],.67,8)
      t.pipe(m,[u+s*1.7,y+2.21,z+36],[u+s*1.7,y+2.21,b-2.03],.68,8)
      if(fine)for(const j of sides){
        const p=u+s*3.64,q=b+j*3.61
        t.pipe(zinc,[p,y+3.61,q],[p,y+4.22,q],.41,6)
      }
    }
    const n=Math.floor((right-left)/12)
    for(let i=1;i<n;i++)box(d.hull,left+i*(right-left)/n,y+2.17,b,1.34,1.73,5.71)
  })
}
