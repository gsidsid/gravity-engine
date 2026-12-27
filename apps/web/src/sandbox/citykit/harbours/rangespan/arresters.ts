import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { number as mark } from '../../../berths/markings'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { beacon, cast, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gum, nickel, ochre, porcelain, sight, tread } from '../lofts/fabric'
import { deck, paint, prow, track } from '../sill'
import { returnWall } from '../reveal'
import type { Finger } from './layout'
import { bays, ice, line, schist, seams, soot, strake, wash } from './joinery'

// Each brake shoe rides a pair of rams. The cylinder heads seat in the
// fixed outboard block. The inboard friction liner stops at x = ±213 m,
// preserving the 420 m clear run between the two sets of arresters.
function shoe(d:Yard,x:number,y:number,z:number,s:number,key:number) {
  const {t,box,mid,fine}=d
  const p=x+s*282, e=x+s*228
  pad(d,p,z,78,124,y+14,y+55,15,key%3?wash:fir,2.61)
  box(soot,e,y+33,z,20,33,97,2.74)
  box(ice,e-s*9.4,y+33,z,5,28,88)
  for(const j of sides){
    const q=z+j*30
    t.pipe(nickel,[e,y+32,q],[p,y+32,q],8.11,mid?12:7)
    box(sight,p+s*38.8,y+38,q,1.49,6.4,26)
    if(!mid)continue
    t.pipe(rib,[e+s*21,y+32,q],[p,y+32,q],10.8,fine?20:10)
    t.pipe(brass,[e+s*18,y+32,q],[e+s*24,y+32,q],11.16,fine?20:10)
    box(gum,e-s*12.3,y+33,q,3.3,22,25,1.11)
    if(fine)for(let i=-2;i<=2;i++)box(soot,e-s*14,y+33,q+4.7*i,.78,21,1.84)
  }
  // Servicing drum with a lobed thrust plate and bronze bearing.
  const a:V=[p,y+55,z],n=fine?24:mid?14:8
  t.turn(cast,a,[[-1,0],[-1,23],[5,23],[8,20],[8,0]],n,[Y,Z,X])
  t.band(key%2?d.alum:strake,a,7,12.3,19.4,12.2,.87,n,[Y,Z,X])
  t.pipe(brass,[p,y+62,z],[p,y+67,z],8.6,n,7.22)
  if(!mid)return
  for(let i=0;i<8;i++){
    const r=i*Math.PI/4,u=p+Math.cos(r)*15.8,v=z+Math.sin(r)*15.8
    t.pipe(i===0?lamp:zinc,[u,y+67,v],[u,y+68.57,v],1.83,6)
  }
  for(const j of sides){
    box(rib,p,y+55.8,z+j*39,48,3.8,16.21)
    box(nickel,p,y+57.43,z+j*39,38,1.7,10.44)
    if(fine)for(let i=-3;i<=3;i++)box(weld,p+i*5,y+58.27,z+j*39,1.23,1.03,11.33)
  }
}

// The shoulder power rail is broken only at the expansion joints. A
// descending chase on the dry side cues an operator standing at the tail.
function shoulder(d:Yard,{x,end,top:y}:Finger,s:number) {
  const {box,mid,fine}=d
  const back=-1446,nose=end-131,p=x+s*269,z=(nose+back)/2,run=nose-back
  pad(d,p,z,107,run,y-.17,y+16.2,32,d.spine,1.48)
  pad(d,p,z,95,run-19,y+14.6,y+21,31,soot,.84)
  const count=y===306?6:4
  for(let i=0;i<count;i++){
    const k=back+run*(i+.5)/count
    shoe(d,x,y,k,s,i)
    const a=i===0?36:0,b=i===count-1?36:0
    box(tread,p-s*29,y+21.5,k+(a-b)*.5,23,1.7,run/count-3.3-a-b)
    box(i%3?d.lip:ochre,p-s*37,y+22.57,k+(a-b)*.5,1.77,.64,run/count-9-a-b)
    const q=k+run*.383/count
    box(porcelain,p,y+22.1,q,84,6.82,19.6,mid?1.39:0)
    box(fir,p,y+26,q,41,2.82,15)
    box(i%2?sight:lamp,p,y+27.3,q,31,.97,8.88)
    d.g.lamp([p,y+28,q],i%2?sight[0]:lamp[0],4.93,3+(count-i)/(3*count))
    if(!mid)continue
    for(let j=-2;j<=2;j++){
      const v=k+j*run/(count*5)
      box(weld,p+s*51.93,y+9,v,6.17,12.61,17)
      if(fine)box(brass,p+s*54.4,y+11,v,2.96,4.2,9.29)
    }
  }
  beacon(d,p,y+20.96,nose-47,2.02,s<0?1:1.21)
}

function stripes(d:Yard,{x,end,top:y}:Finger) {
  const to=end-28,from=-1383,run=to-from
  track(d,x,y,from,to,211,y===306?2:3)
  for(const s of sides){
    const u=x+s*191
    paint(d,soot,u,y+.11,(to+from)/2,18.3,run)
    paint(d,ochre,u-s*5.4,y+.18,(to+from)/2,2.67,run-4.6)
    for(let i=0;i<9;i++){
      const z=to-14-i*17
      const p=(a:number,v:number):V=>[u+s*a,y+.33,z+v]
      d.t.face([p(-2,-7),p(8,3),p(8,9),p(-2,-1)],i===8?ochre:line,Y)
    }
    if(d.mid)for(let i=0;i<run/36-1;i++){
      const z=from+18+36*i
      paint(d,nickel,u+s*1.2,y+.266,z,10.73,1.24)
      if(d.fine)for(const t of sides)paint(d,rib,u+s*(1.2+3.7*t),y+.318,z,.91,.76)
    }
    paint(d,ice,x+s*96,y+.46,to-6,147,7.44)
    paint(d,strake,x+s*205,y+.271,to-46,9.24,81)
  }
}

export function arrester(d:Yard,site:Finger) {
  const {x,end,top:y}=site,back=-1537,front=end-10
  const {box,mid,fine}=d
  const length=front-back,z=(front+back)*.5, keel=y===306?82:20
  pad(d,x,z-64,471,length-128,keel+1.56,y-168,60,soot,3.2)
  pad(d,x,z-22,593,length-44,y-169,y-113,58,schist,2.9)
  pad(d,x,z,678,length,y-114,y-34,82,d.hull,3.86)
  pad(d,x,z-2,666,length-5,y-37,y-15,79,ink,1.18)
  pad(d,x,z,674,length-2,y-16,y,85,deck,2.3)
  prow(d,x,y,front-1.3,205,99,y===306?6:7)
  const face=front-44
  seams(d,x,y-142,face,449,35,6)
  for(const s of [1,-1] as const){
    const wall=returnWall(d,x+s*339,z,s)
    bays(wall,0,y-72,0,length-194,53,y===306?11:6,s+4)
    const below=returnWall(d,x+s*296.5,z-22,s)
    seams(below,0,y-141,0,length-198,31,y===306?15:8)
    box(d.service,x+s*209,keel+3.2,z-61,31,6.4,length-295)
    if(mid)for(let i=0;i<8;i++){
      const a=back+126+i*(length-368)/7
      box(weld,x+s*219,keel+8,a,21,14.6,27)
      if(fine)box(ink,x+s*219,keel+1,a,18,1.6,21)
    }
    shoulder(d,site,s)
  }
  stripes(d,site)
  pad(d,x,-1437,347,86,y-.12,y+22,13,d.spine,1.61)
  slab(d,[x,y+10.1,294,16,3.6],-1395,-1391,ink)
  legend(d,'RANGE',x-11,y+10.1,-1390.98,63,11.27)
  mark(d.g,y===306?5:6,[x+35,y+10.1,-1390.89],X,[0,-1,0],9.61,sight[0])
  mark(d.g,y===306?5:6,[x,y+.55,end-244],X,Z,34.6,line[0])
  for(const s of sides)box(lamp,x+130*s,y+10,-1390.7,24,3.14,1.18)
}
