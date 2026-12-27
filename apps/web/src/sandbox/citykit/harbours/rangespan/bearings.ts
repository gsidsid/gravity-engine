import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { X, Y, Z, type V } from '../../../vessel/geometry'
import { cast, lamp, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gum, nickel, porcelain, sight, tread } from '../lofts/fabric'
import { returnWall } from '../reveal'
import { ice, lights, schist, soot, strake, wash } from './joinery'
import type { Seat } from './layout'

// A through-pin ties a pair of fork plates to the shaft. The two
// machined circles are the boss and its removable thrust washer.
function trunnion(d:Yard,x:number,y:number,z:number) {
  const {t,fine,mid}=d
  const q:V=[x,y,z], n=fine?28:mid?16:8
  t.turn(nickel,q,[[39,0],[39,18],[53,18],[55,16],[55,0]],n,[Z,X,Y])
  if(!mid)return
  t.band(rib,q,54,57,13.6,7.8,.57,fine?28:24,[Z,X,Y])
  t.pipe(brass,[x,y,z+53.61],[x,y,z+57.6],7.94,n,6.91)
  if(fine)for(let i=0;i<8;i++){
    const a=x+10.41*Math.cos(i*Math.PI/4),b=y+10.41*Math.sin(i*Math.PI/4)
    t.pipe(zinc,[a,b,z+56.5],[a,b,z+58],1.14,6)
  }
}

function forks(d:Yard,x:number,y:number,z:number){
  const {t,box,mid,fine}=d
  for(const s of sides){
    // End stops are square and level. A continuous steel throat occupies
    // the inner third of the 45° member, even on distant approaches.
    const point=(r:number,q:number):V=>[x+s*r,y-248+r,z+q]
    t.beam(wash,point(60,0),point(234,0),38,86,3.7)
    t.beam(rib,point(69,43),point(229,43),23,5.6)
    box(soot,x+220*s,y-11.8,z,72,23.88,104,2.7)
    box(nickel,x+220*s,y-4.7,z,77,11.83,96,1.9)
    trunnion(d,x+s*183,y-65,z)
    if(!mid)continue
    t.beam(strake,point(72,46),point(221,46),12,4.28,1.18)
    t.beam(d.lip,point(70,-43),point(218,-43),18.7,5.73)
    for(const r of [102,147,192]){
      const [a,b]=point(r,0)
      t.beam(ice,[a-9*s,b+9,z+48],[a+9*s,b-9,z+48],7.28,6.4,1.21)
      if(fine)for(const q of sides)
        t.pipe(zinc,[a+6*s*q,b-6*q,z+50],[a+6*s*q,b-6*q,z+52],.927,6)
    }
  }
}

// The lift cage rides two polished guides in the recess between split
// piers. It meets the city station at -416. The sheaves, brake blocks
// and counterweight rope all share the guide plane.
function lift(d:Yard,x:number,z:number,y:number,express:boolean){
  const {box,t,mid,fine}=d
  const h=y+493,b=(y-675)*.5
  box(soot,x,b,z+44,41,h,8)
  const v=express?-405.4:-263.8
  for(const s of sides){
    const p=x+s*14.7
    box(nickel,p,b,z+48.4,4.69,h-1.47,6.27)
    box(s<0?d.dim:sight,p,b,z+51.1,1.12,h-11.32,1.46)
    if(mid){
      t.pipe(brass,[p+s*3.3,-582,z+51],[p+s*3.3,y-101,z+51],1.03,fine?12:7)
      for(let i=0;i<7;i++)box(d.spine,p+s*3,b+h*(i-3)/7,z+49,6,7,5)
    }
  }
  box(ink,x,y-93,z+52,39,26,13,2.51)
  t.pipe(weld,[x,y-93,z+57],[x,y-93,z+67],11.33,mid?16:8)
  if(mid){
    t.band(brass,[x,y-93,z+65],1.28,3.93,10.32,7.13,.46,24,[Z,X,Y])
    for(const s of sides)t.pipe(zinc,[x+s*9.34,v+9,z+62],[x+s*9.34,y-93,z+62],.57,8)
  }
  pad(d,x,z+59,38,19,v-10.6,v+10.49,3.1,express?d.alum:strake,1.41)
  slab(d,[x,v+1,33,13,2.35],z+68,z+70,ink,.56)
  lights(d,x,v+2.2,z+70.13,28,8.53,true)
  box(fir,x,v-6.3,z+69.74,35,3.09,2.46)
  box(lamp,x,v-6.3,z+70.75,29,.73,1.1)
  if(express)for(let i=0;i<10;i++){
    const a=-549+i*41
    box(cast,x+25,a,z+63,6.04,9.14,2.8)
    box(i===3?sight:d.dim,x+25,a,z+64.61,3.73,5.17,.87)
    d.g.lamp([x+25,a,z+65.2],i===3?sight[0]:d.dim[0],2.79,3+i/30)
  }
  if(!mid)return
  for(const s of sides)for(const k of sides){
    const u=x+s*17.8
    box(rib,u,v+k*7.06,z+54,5.21,5.14,8.48,1.11)
    if(fine){
      t.pipe(gum,[u-2.69,v+k*7.91,z+51.77],[u+2.69,v+k*7.91,z+51.77],1.47,12)
      box(brass,u,v+k*7.13,z+58,4.6,3.2,1.31)
    }
  }
}

// A short pressure neck and two shear keys take the platform loads
// into the concrete shaft. The station wall sits behind the visible
// face of the lift. All three other metro piers land on the far side.
function dock(d:Yard,x:number,z:number,s:number,stores:boolean) {
  const h=stores?-435:-416
  pad(d,x,z+s*62,139,44,h-7,h+27,7,schist,1.73)
  pad(d,x,z+s*61,125,47,h+22,h+39,6,d.hull,1.32)
  for(const j of sides){
    const u=x+j*49
    d.box(strake,u,h-10,z+s*55,31,19,57,2.86)
    if(d.mid)d.box(nickel,u,h-16,z+s*54,33,4.7,60)
  }
}

export function bearing(d:Yard,[x,z,y,along]:Seat) {
  const {box,mid,fine}=d
  const station=x===2350, exposed=station||x===-3340
  pad(d,x,z,168,170,-689,-577,20,schist,1.77)
  pad(d,x,z,158,159,-608,-563,17,d.hull,2.43)
  pad(d,x,z,144,145,-579,-554,19,rib,1.2)
  pad(d,x,z,42,89,-559,y-42,7,soot)
  const centre=(y-595)*.5, h=y+527
  for(const s of sides){
    const p=x+s*44
    pad(d,p,z,58,125,-560,y-34,9.5,wash,1.34)
    box(strake,p,centre,z+63.7,19,h-11,4.78)
    box(rib,p,centre,z-63,29,h-16,5.3)
    box(ice,p+s*28,centre,z-10,4.51,h-23,52)
    if(mid){
      box(d.lip,p+s*10,centre,z+65.3,2.69,h-41,3.47)
      const n=Math.ceil(h/85)
      for(let i=1;i<n;i++){
        const u=-560+h*i/n
        box(nickel,p,u,z+64.9,43,4.72,6.16)
        box(s===1?brass:d.service,p,u,z+68.3,21.83,2.47,1.74)
        if(fine)for(const j of sides)box(zinc,p+j*15,u,z+68,1.8,2.89,1.49)
      }
    }
  }
  pad(d,x,z,164,155,y-46,y-14,17,rib,1.97)
  pad(d,x,z,160,151,y-24,y+1.2,11.74,d.alum,1.26)
  if(along)forks(returnWall(d,x,z),0,y,0)
  else forks(d,x,y,z)
  if(station||z===-1650||z===-1900)dock(d,x,z,station?-1:1,z===-1900)
  if(exposed)lift(d,x,z,y,station)
  if(mid){
    box(tread,x,-560,z+69,101,6.83,16)
    box(ink,x,-581,z+79,89,19,3.72)
    lights(d,x,-581,z+81.28,77,12.74)
    box(porcelain,x,-571,z+78,95,1.64,8.32)
  }
}
