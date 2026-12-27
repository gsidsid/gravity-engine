import type { PortTheme } from '../../berths/reserve'
import { type Axes, type Coating, type V, roll, tau } from '../../vessel/geometry'
import { type Plate, enamel, lamp, line, pearl, resin, steel } from './plate'

const zero:V=[0,0,0]
const radial=(x:number,r:number,a:number):V=>[x,r*Math.cos(a),r*Math.sin(a)]

// Split annuli leave a clean, genuinely hollow cut. Each end plate spans
// just the wall thickness. Do not triangulate through the open bore.
function segment(p:Plate,m:Coating,l:number,r:number,bore:number,rim:number,
  start:number,end:number,count:number) {
  const t=p.t
  const at=(x:number,d:number,a:number)=>radial(x,d,a)
  for(let i=0;i<count;i++){
    const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count
    for(const side of [-1,1]){
      const h=side>0?rim:bore
      const x=side>0?r:l
      const u=at(0,side,a),v=at(0,side,b)
      t.face([at(l,h,a),at(l,h,b),at(r,h,b),at(r,h,a)],m,at(0,side,(a+b)*.5),[u,v,v,u])
      t.face([at(x,rim,a),at(x,rim,b),at(x,bore,b),at(x,bore,a)],m,[side,0,0])
    }
  }
  for(const side of [-1,1]){
    const a=side>0?end:start
    t.face([at(l,bore,a),at(r,bore,a),at(r,rim,a),at(l,rim,a)],enamel,at(0,side,a+Math.PI*.5))
  }
}

function stator(p:Plate,x:number,r:number,n:number) {
  const {t,arc}=p
  const outward:V=[x<0?-1:1,0,0]
  // A through-bore in the ceramic boss preserves the black centre. The
  // vanes are twisted in two planes with one real crease per blade.
  for(let i=0;i<n;i++){
    const a=i*tau/n
    const root=radial(x+1.27,r*.27,a)
    const tip=radial(x,r,a+.23)
    const toe=radial(x-1.3,r*.26,a+.149)
    const end=radial(x-3.04,r,a+.41)
    const stock=i%4?steel:enamel
    t.face([root,tip,end],stock,outward)
    t.face([root,end,toe],stock,outward)
    t.beam(line,root,tip,.49,.56)
  }
  t.turn(enamel,zero,[[x-4,r*.173],[x-4,r*.251],[x-1.8,r*.352],
    [x+1.3,r*.352],[x+2.6,r*.28],[x+2.6,r*.173],[x-4,r*.173]],16)
  t.band(steel,zero,x-2.3,x+1.1,r+.71,r-.16,.21,26)
  t.band(lamp,zero,x-3.64,x-2.88,r-.1,r-1.27,0,20)
  const front=x<0?x-4.05:x+2.66
  arc(front,0,0,r*.214,0,tau,.59,1.41,1)
  for(let i=0;i<6;i++)arc(x+1.2,0,0,r+.3,i*tau/6+.05,(i+1)*tau/6-.094,.51,1.6,i%3===2?.84:0)
}

// M90 orbital refit. Across the open quadrant, a fired-gold core runs
// from the inlet into a three-point carrier inside the divergent nozzle.
function core(p:Plate){
  const {t,arc,path}=p
  t.turn(resin,zero,[[-30.54,3.82],[-30.54,6.25],[-23.1,9.8],[7.2,9.8],
    [13.15,7.3],[20.62,7.3],[24.8,5.82],[24.8,3.82],[-30.54,3.82]],20)
  t.turn(enamel,zero,[[-22,9.33],[-22,10.35],[-20.2,12.1],[6.5,12.1],
    [10.6,10.23],[10.6,9.33],[-22,9.33]],20)
  for(const [x,r,w] of [[-20.15,14.83,1.63],[-16.2,13.24,.92],[-9.11,16.45,2.33],
    [-1.93,13.63,1.11],[4.31,15.7,1.74]]){
    t.band(w<1.5?steel:line,zero,x,x+w,r,11.72,0,18)
    arc(x+w*.5,0,0,r+.08,.12,2.87,.5,1.38,w<1.5?.36:.94)
  }
  for(let i=0;i<5;i++){
    const a=.29+i*.499
    const lo=radial(-19.8,12.11,a),hi=radial(5.16,12.11,a)
    t.beam(i===2?lamp:enamel,lo,hi,.96,1.41)
    path([lo,hi],i===2?.72:.44,1.21,.98)
  }
  for(let j=0;j<3;j++){
    const a=j*tau/3+.224
    t.beam(steel,radial(18.61,6.7,a),radial(23.89,15.53,a+.41),1.91,2.41)
    path([radial(20.37,6.8,a),radial(25.02,14.5,a+.41)],.47,1.07,.54)
  }
  arc(24.81,0,0,4.76,0,tau,.72,1.38,.91)
}

function turbine(p:Plate,theme:PortTheme) {
  const {t,arc,path}=p
  const polar=theme==='ice',dry=theme==='badlands'
  const root=polar?2.39:dry?2.96:2.69
  const end=polar?6.81:dry?6.57:6.38
  core(p)
  stator(p,-32,20.39,17)
  t.turn(steel,zero,[[-43,19.9],[-43,21.73],[-40,24.73],[-34,24.73],[-29,22.61],
    [-29,20.69],[-34.9,21.38],[-40.13,21.38],[-43,19.9]],28)
  arc(-42.94,0,0,21.76,0,tau,.75,1.72)
  t.turn(line,zero,[[9,18.62],[9,20.2],[14.8,20.2],[21.7,16.59],[29,16.59],
    [42.99,23.26],[42.99,21.42],[29.38,14.61],[21.22,14.61],[13.68,18.62],[9,18.62]],28)
  for(const a of [3.7,4.91,5.72])
    t.beam(steel,radial(11.64,19.19,a),radial(10.67,22.46,a),2.11,2.59,.35)
  t.band(enamel,zero,40,44,24.26,22.1,.32,26)
  t.band(lamp,zero,27,29.81,14.9,13.62,0,26)
  for(const [x,r,tint] of [[16.53,19.79,.18],[29.34,16.95,.66],[43.95,23.78,1]])
    arc(x,0,0,r,0,tau,.62,1.4,tint)
  const ribs=polar?8:dry?12:9
  for(let i=0;i<ribs;i++){
    const a=tau*i/ribs+.15
    t.beam(resin,radial(23,16.62,a),radial(30,16.62,a),1.9,3)
    t.beam(i%4?steel:pearl,radial(29,16.8,a),radial(40.5,22.67,a),1.83,2.43)
    if(!(i%3))path([radial(23,17.69,a),radial(29,17.69,a),radial(41,23.71,a)],.47,1.05)
  }
  segment(p,steel,-32,-8,21.4,23.81,root,end,13)
  segment(p,pearl,-7.79,12.2,20.7,24.1,root,end,13)
  for(const x of [-31,-9,10]){
    segment(p,resin,x,x+2.8,23.52,26.47,root-.02,end+.02,13)
    arc(x+.87,0,0,26.54,root,end,.66,1.13,.86)
  }
  for(const a of [root,end]){
    path([radial(-29,24,a),radial(-27,26,a),radial(9,26,a),radial(12,23,a)],.79,1.41,1)
    t.pipe(line,radial(-30,23.49,a),radial(12,23.49,a),.74,8)
  }
  if(polar) {
    // Offset insulated saddle. The side rails clamp the nested shells.
    for(const a of [3.16,4.91,6.09]){
      t.loft(pearl,[[-34,4,6,1.7],[-27,5.1,8,2.6],[9,5.1,8,2.6],
        [15,2.28,5.18,1.44]],radial(0,26.84,a),roll(a))
      for(const x of [-25.7,-1.45,7.1])
        t.box(enamel,radial(x,31.4,a),[2.45,1.75,12],.27,roll(a))
      path([radial(-30,31,a),radial(6,31,a),radial(10,27,a)],.53,1.06,.52)
    }
  } else if(dry) {
    // Slatted intake skirts stand off the segmented outer casing.
    for(let i=0;i<7;i++){
      const a=3.07+i*.53
      t.loft(i%2?enamel:steel,[[-28,3,4,1],[-23,6,4,1.6],[4,6,4,1.6],
        [9,2.29,3.18,.94]],radial(0,26.25,a),roll(a))
      for(const x of [-21,-16,-11,-6])t.box(resin,radial(x,32.16,a),[2.1,1.36,6],0,roll(a))
      if(!(i%2))path([radial(-27,30,a),radial(-23,34,a),radial(2,34,a)],.68,1.42)
    }
  } else {
    // Paired return circuits, independent from the disappearing cut.
    for(const a of [3.17,4.25,5.32,6.03]){
      const run=[radial(-29,23,a),radial(-23,29,a),radial(8,29,a),radial(18,19,a)]
      for(let j=1;j<run.length;j++)t.pipe(enamel,run[j-1],run[j],1.98,10)
      for(const x of [-21,5])t.band(line,radial(x,29,a),-1.17,1.17,2.56,1.91,0,10)
      path(run,.62,1.2,.77)
    }
  }
}

function cartridge(p:Plate,theme:PortTheme) {
  const {t,path,arc}=p
  const polar=theme==='ice',hot=theme==='badlands'
  // M90 exchange unit. Interlocking dogs on the aft carrier, a visible
  // amber spool and the exposed vane pack all share an open axial socket.
  stator(p,28,23.7,13)
  t.turn(resin,zero,[[-36,5],[-36,12],[-25,17],[-14,17],[-9,12],[6,12],
    [11,17],[17,17],[29,11],[29,5],[-36,5]],18)
  t.band(pearl,zero,-36.4,-30.47,20,10,1.29,22)
  for(let j=0;j<8;j++){
    const a=j*tau/8
    segment(p,j%4?steel:enamel,-38,-35.2,13.76,19.6,a+.071,a+.56,2)
  }
  t.band(steel,zero,25,34,28.4,23.8,.77,24)
  t.band(lamp,zero,31.76,32.7,29,28.09,0,24)
  for(const [x,r,h] of [[-30,22.76,12.8],[-17,27,16.43],[13,26,16.43]]){
    t.band(steel,zero,x,x+3.51,r,h,.4,20)
    for(let j=0;j<4;j++)
      arc(x+1,0,0,r+.04,j*tau/4+.14,(j+1)*tau/4-.1,.62,1.21,x<-20?.89:0)
  }
  t.turn(enamel,zero,[[-11,13],[-11,16],[-8.6,18.4],[6.5,18.4],[9,15.9],[9,13],[-11,13]],20)
  for(let i=0;i<8;i++){
    const a=i*tau/8
    const lo=radial(-14.15,19.3,a),hi=radial(14,19.3,a)
    t.beam(i%2?line:steel,lo,hi,2.41,1.86)
    path([lo,hi],.55,1.18,.86)
  }
  arc(-4.1,0,0,18.48,0,tau,.59,1.31,1)
  const n=polar?3:hot?6:4
  for(let i=0;i<n;i++){
    const a=i*tau/n+.231
    const axes:Axes=roll(a)
    const span=tau/n*(hot?.46:polar?.58:.35)
    const shell=polar?pearl:hot?enamel:steel
    segment(p,shell,-17.73,15,26.4,polar?31:29.43,a-span*.5,a+span*.5,5)
    t.loft(steel,[[-34,2.7,3.6,1.04],[-28,3.6,5.92,1.04],[23,3.6,5.92,1.04],
      [29,2.6,4.1,1.06]],radial(0,28.5,a),axes)
    for(const x of [-28,-20,20])
      t.loft(resin,[[-1.58,6.38,3.96,.82],[1.58,6.38,3.96,.82]],radial(x,25,a),axes)
    if(hot){
      for(let j=0;j<5;j++)t.box(enamel,radial(j*6-12,32.48,a),[2.48,1.29,8.76],0,axes)
    } else {
      const u=polar?34:32.8
      t.box(shell,radial(-3,u-1,a),[29,3.66,polar?14.98:6.71],.77,axes)
      t.box(line,radial(-3,u+.65,a),[23,1.15,2.7],.32,axes)
    }
    path([radial(-32,30,a),radial(-27,35,a),radial(13,35,a),radial(18,30,a)],.69,1.11,.69)
  }
  arc(-38,0,0,17.7,0,tau,.82,1.48)
  arc(32.2,0,0,29.01,0,tau,.77,1.56,1)
}
export function drive(p:Plate,theme:PortTheme,spare:boolean){
  if(spare)cartridge(p,theme)
  else turbine(p,theme)
}
