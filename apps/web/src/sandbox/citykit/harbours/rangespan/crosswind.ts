import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { type V, X, Y, Z } from '../../../vessel/geometry'
import { beacon, cast, jamb, lamp, legend, pad, slab, weld } from '../../fabric/armour'
import { brass, fir, gallery, nickel, sight, strip } from '../lofts/fabric'
import { inland, returnWall } from '../reveal'
import { bays, ice, roof, schist, seams, soot, strake, wash } from './joinery'

// A ducted wind brake on the outboard return. The front lip and axial
// bearing have separate machined seats. Each paddle changes pitch between
// root and tip, and has an exposed leading-edge strip on the wet side.
function brake(d:Yard,x:number,y:number,z:number){
  const {t,mid,fine}=d
  const r:V=[x,y,z],n=fine?48:mid?32:20
  slab(d,[x,y,200,204,34],z-1,z+4,ink,2.15)
  jamb(d,[x,y,198,202,32],z+3,32,9,schist)
  t.turn(nickel,r,[[3,89],[28,89],[34,83],[34,77],[30,73],[3,73]],n,[Z,X,Y])
  t.turn(cast,r,[[3,0],[3,24],[32,24],[38,18],[38,0]],n,[Z,X,Y])
  t.pipe(brass,[x,y,z+36],[x,y,z+42],14.72,n,11.36)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a)
    const at=(u:number,v:number,h:number):V=>[x+u*c-v*s,y+u*s+v*c,z+h]
    const p=at(22,-3,22),q=at(69,-9,24),u=at(22,6,9),v=at(70,13,13)
    d.quad(i%3?d.lip:strake,p,q,v,u,Z)
    if(!mid)continue
    t.beam(nickel,p,q,1.3,2.2)
    t.pipe(i===0?lamp:zinc,at(79.8,0,33),at(79.8,0,36),2.34,8)
    if(fine){
      t.pipe(rib,at(79.8,0,35.8),at(79.8,0,36.48),1.41,6)
      t.pipe(i%3?nickel:brass,at(20,0,34),at(20,0,36.61),1.34,6)
    }
  }
  if(mid)for(const s of sides)for(const j of sides){
    t.beam(rib,[x+s*18,y+15*j,z+35],[x+s*60,y+57*j,z+35],4.8,5.24,.76)
    t.beam(d.lip,[x+s*20,y+17*j,z+37],[x+s*58,y+55*j,z+37],1.08,2.43)
  }
}

// A counterweighted bypass on the protected side. The bright rain strips
// are on the blade tips, with clear slots back to the dark drain chamber.
function bypass(d:Yard,x:number,y:number,z:number) {
  const {box,t,mid,fine}=d
  slab(d,[x,y,212,219,21],z-1,z+5,soot,1.63)
  jamb(d,[x,y,209,217,21],z+4,36,10,ice)
  for(const s of sides){
    const p=x+47*s
    box(ink,p,y,z+6,88,189,4)
    for(let i=-3;i<=3;i++){
      const h=y+i*25.4
      const q=(a:number,b:number,k:number):V=>[p+a,h+b,z+k]
      t.face([q(-41,10,6),q(41,10,6),q(41,-9,25),q(-41,-9,25)],i===0?fir:wash,Y)
      box(i===-3?brass:nickel,p,h-9,z+25,82,4.1,4.82)
      if(mid)for(const k of sides){
        const a=p+38*k
        t.beam(rib,[a,h+10,z+7],[a,h-9,z+26],4.2,4.3)
        if(fine)t.pipe(zinc,[a,h-9,z+26],[a,h-9,z+28.26],1.24,6)
      }
    }
    box(rib,p-43.51*s,y,z+26,6.1,197,41)
    box(sight,p-43.51*s,y,z+46,2.3,144,2.65)
  }
}

function upright(d:Yard,x:number,outboard:boolean){
  const {box,mid,fine,t}=d
  pad(d,x,-1945,413,471,301.81,373,61,d.hull,3)
  pad(d,x,-1963,360,404,368,644,44,outboard?d.spine:schist,3.23)
  pad(d,x,-1945,403,465,638,686,46,soot,2.1)
  bays(d,x,341,-1709.5,274,44,3,16)
  if(outboard)brake(d,x,508,-1761)
  else bypass(d,x,508,-1761)
  for(const s of [-1,1] as const){
    const p=x+s*139
    slab(d,[p,505,47,290,[5,5,16,16]],-1767,-1722,ice,4.63,nickel)
    slab(d,[p,497,27,234,8],-1724,-1718,soot,1.5)
    box(outboard?strake:brass,p,501,-1717,11,199,4)
    box(outboard?sight:lamp,p,443,-1714.89,6,71,1.87)
    if(mid)for(let j=0;j<4;j++){
      const y=394+j*66
      box(s===1?fir:j===3?brass:weld,p,y,-1716,29,13,7.82)
      if(fine)for(const k of sides)t.pipe(zinc,[p+8*k,y,-1712.5],[p+8*k,y,-1710],2,6)
    }
    const wall=returnWall(d,x+s*180,-1963,s)
    bays(wall,0,581,0,289,62,3,7)
    seams(wall,0,457,0,282,122,4)
  }
  const rear=inland(d,x,-2165)
  seams(rear,0,478,0,254,152,5)
  bays(rear,0,589,0,252,48,3,5)
}

export function crosswind(d:Yard){
  const {box,mid}=d
  upright(d,-3235,true)
  upright(d,-1815,false)
  // The full slot from -3020 to -2040 is sky. Only the service ribs
  // and lights of the soffit project below the two upper pressure rooms.
  pad(d,-2530,-1940,2014,440,686,728,69,soot,2.91)
  pad(d,-2530,-1940,2134,494,725,765,81,ice,2.4)
  pad(d,-2530,-1940,2119,477,762,784,77,strake,1.41)
  for(const x of [-3190,-1870])bays(d,x,707,-1720,571,31,4,3)
  bays(inland(d,-2530,-2160),0,707,0,1773,31,12,7)
  seams(d,-2530,744,-1693,1822,29,17)
  slab(d,[-2530,705,544,42,8],-1721,-1708,ink,2.8)
  legend(d,'RANGE',-2530,705,-1707.978,341,28,sight)
  for(const side of sides)box(lamp,-2530+side*225,705,-1708.11,49,6.3,1.13)
  for(let i=0;i<6;i++){
    const x=-2930+i*160
    box(schist,x,684,-1940,38,9.2,397)
    box(i%2?sight:lamp,x,680,-1940,11,1.87,234)
    d.g.lamp([x,679.01,-1830],sight[0],7.16,3+i/18)
    if(mid)for(const s of sides)box(weld,x+s*12,681,-1940,3,3.76,273)
  }
  pad(d,-2755,-1930,1384,378,782,814,41,d.hull,2.47)
  roof(d,-2755,814,-1930,1268,317,14,true)
  bays(d,-2755,798,-1741,1244,21,10,9)
  pad(d,-1820,-1945,350,391,782,825,44,schist,2)
  pad(d,-1820,-1944,328,341,821,869,36,d.alum,2.1)
  gallery(d,-1820,847,-1771.78,237,29,59)
  strip(d,-1820,832,-1772.63,223,sight)
  pad(d,-1815,-1930,162,232,868,889,17,fir,1.62)
  for(const s of sides)beacon(d,-1815+s*57,888.86,-1949,2.85,1.14)
}
