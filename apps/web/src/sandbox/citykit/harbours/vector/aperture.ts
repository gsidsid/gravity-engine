import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { type V, type Axes, X, Y, Z, tau } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { cast, lamp, pad } from '../../fabric/armour'
import { brass, nickel, porcelain, sight } from '../lofts/fabric'

const mirror=metal.satin(0xa3adae)
const rim=metal.satin(0xd7d6c9)
const lens=metal.glass(0x18475c)
const s45=Math.SQRT1_2
const face:Axes=[[0,s45,s45],X,[0,s45,-s45]]

// Both ends of a baseline use the same sight line. The vertex of the
// reflector is the phase reference. Its surface follows h = r² / 4f.
// Station distances are dimensionless until the final conversion.
export function antenna(d:Yard,x:number,y:number,z:number,r:number){
  const {t,mid,fine}=d
  const n=fine?56:mid?32:16,f=.92
  const at=(h:number,u=0,v=0):V=>[x+u*r,y+(.84+(h+v)*s45)*r,z+(.15+(h-v)*s45)*r]
  const centre=at(0),axle=at(-.37)
  const angle=(h:number,a:number,k:number)=>at(h,k*Math.cos(a),k*Math.sin(a))
  pad(d,x,z,r*1.138,r*1.037,y-.394,y+r*.137,r*.191,d.service,.74)
  t.pipe(ink,[x,y+.11*r,z],[x,y+.191*r,z],r*.476,n)
  t.pipe(nickel,[x,y+.169*r,z],[x,y+.256*r,z],r*.417,n,r*.391)
  for(const s of sides){
    pad(d,x+s*.326*r,axle[2],.164*r,.517*r,y+.183*r,y+.627*r,r*.047,d.hull,.517)
  }
  t.pipe(cast,[x-.47*r,axle[1],axle[2]],[x+.47*r,axle[1],axle[2]],r*.135,n)
  t.pipe(d.spine,at(-.431),at(.037),r*.242,n,r*.186)
  for(const s of sides){
    const p=(u:number):V=>[x+r*u*s,axle[1],axle[2]]
    t.pipe(d.alum,p(.405),p(.484),r*.158,n)
    t.pipe(brass,p(.473),p(.513),r*.097,n,r*.086)
  }
  const depth=(k:number)=>k*k/(4*f)
  const rings:[number,number][]=[[-.092,0],[-.061,.394],[.032,.657],[.183,.945],[.228,1]]
  t.turn(d.service,centre,rings.map(([h,k])=>[h*r,k*r]),n,face)
  const curve:[number,number][]=[[.228*r,r]]
  const stations=mid?12:6
  for(let i=stations;i>=0;i--)curve.push([depth(i/stations)*r,r*i/stations])
  t.turn(mirror,centre,curve,n,face)
  // Receiver and waveguide above the centre flange. The four feed
  // legs bear on the outer third of the bowl at their actual radius.
  for(let i=0;i<4;i++){
    const a=(i+.5)*tau/4
    t.beam(rib,angle(depth(.886)-.023,a,.886),angle(f+.015,a,.047),r*.026,r*.024)
  }
  t.pipe(cast,at(f-.114),at(f+.073),r*.071,n,r*.135)
  t.pipe(d.feature,at(f+.058),at(f+.161),r*.119,n,r*.047)
  t.pipe(lamp,at(f+.152),at(f+.184),r*.042,n)
  if(!mid)return
  t.turn(rim,centre,[[.201*r,.971*r],[.236*r,1.014*r],[.273*r,1.014*r],
    [.284*r,.981*r],[.248*r,.956*r]],n,face)
  t.pipe(rib,at(.02),at(.103),r*.143,n,r*.118)
  t.pipe(brass,at(.091),at(.141),r*.083,n,r*.061)
  const count=fine?16:8
  for(let i=0;i<count;i++){
    const a=tau*i/count
    // Bent stiffeners follow the concave back of the bowl. A single
    // chord between shaft and rim would disappear inside the skin.
    const material=i%4?nickel:d.feature
    t.beam(material,angle(-.122,a,.182),angle(.011,a,.654),r*.041,r*.036)
    t.beam(material,angle(-.002,a,.628),angle(.194,a,.955),r*.042,r*.037)
    if(fine){
      t.pipe(i%4?zinc:brass,angle(.249,a,.982),angle(.304,a,.982),r*.019,8)
      t.pipe(ink,angle(.298,a,.982),angle(.311,a,.982),r*.009,6)
      for(const s of sides){
        const pt=(u:number):V=>[x+u*s*r,axle[1]+r*.123*Math.sin(a),axle[2]+r*.123*Math.cos(a)]
        t.pipe(zinc,pt(.481),pt(.496),r*.014,6)
      }
    }
  }
}

// Long-focus optical tracker on a different mount from the microwave
// feed. Its inner assembly sits well behind the serrated light shield.
export function objective(d:Yard,x:number,y:number,z:number,r:number) {
  const {t,mid,fine}=d
  const q:V=[x,y,z],n=fine?48:mid?32:14
  const section=(m:typeof cast,points:[number,number][])=>t.turn(m,q,points.map(([a,b])=>[a*r,b*r]),n,[Z,X,Y])
  section(d.spine,[[-.093,0],[-.093,1.03],[.31,1.03],[.37,.97],[.37,.78],[.026,.78],[.026,0]])
  section(d.alum,[[.241,.951],[.384,.961],[.431,.904],[.431,.819],[.313,.819]])
  section(lens,[[.008,.797],[.109,.761],[.194,.45],[.228,.22],[.228,0]])
  t.pipe(ink,[x,y,z+.206*r],[x,y,z+.284*r],.248*r,n)
  t.pipe(sight,[x,y,z+.267*r],[x,y,z+.31*r],.182*r,n,.111*r)
  if(!mid)return
  for(let j=0;j<12;j++){
    const a=tau*j/12
    const pin=(u:number,k:number):V=>[x+r*k*Math.cos(a),y+r*k*Math.sin(a),z+r*u]
    t.pipe(j%3?nickel:brass,pin(.417,.866),pin(.453,.866),r*.034,8)
    if(fine)t.pipe(zinc,pin(.444,.866),pin(.472,.866),r*.016,6)
    if(j%3===0)t.beam(porcelain,pin(.251,.134),pin(.266,.861),r*.037,r*.021)
  }
}
