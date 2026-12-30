import type { V } from '../../../vessel/geometry'
import { type Car, down, seal, iron } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import type { Frame, Rib } from './monocoque'
import { press } from './pressingDie'

const welt=metal.elastic(0x333739)
const tray=metal.carbon(0x494f50)
const zinc=metal.satin(0x7e837f)

// The replaceable shoe over the bottom of each wheel tub returns into
// the toe of the sill, or into the valance at the opposite end. Its lower
// edge tucks under the liner, turning out only at the jacking seam.
function shoe(b:Car,s:number,z:number,hand:number,level:number){
  const inner=z*hand<0
  const sole=inner?.184:level-.012
  const end=inner?.873:.853
  const face=inner?.459:.506
  const belt=(height:number,scale:number,seat:number)=>{
    const at=(x:number,d:number):V=>[s*(.776+(x-.776)*scale),height,z+hand*(d+seat)]
    const p=[at(.764,.377),at(.784,.3655),at(.825,.3635),at(.837,.3655),
      at(.849,.372),at(.856,.387),at(.857,.41),at(end-.001,.438),
      at(end,face),at(end-.033,face+.016),at(.766,face+.023)]
    return b.fine?p:b.mid?[p[0],p[2],p[4],p[6],p[8],p[10]]:[p[0],p[3],p[6],p[8],p[10]]
  }
  const toe=belt(sole,.884,.005)
  const lip=belt(sole+.014,.992,.0004)
  const flange=belt(.294,.989,.001)
  const endcap=belt(.32,.714,.012)
  const out=s*hand
  if(b.mid){
    press(b,seal,[toe,lip],out)
    if(b.fine){
      const a=belt(.256,1,0),c=belt(.264,.991,.0007)
      press(b,welt,[lip,a],out)
      press(b,iron,[a,c],out)
      press(b,tray,[c,flange],out)
    }else press(b,welt,[lip,flange],out)
    press(b,iron,[flange,endcap],out)
  }else press(b,welt,[toe,flange,endcap],out)
  b.t.face(toe,seal,down)
}

// Leave the existing flange centre and axle centre untouched. The
// painted edge is rolled inwards towards the tyre cheek before the
// black elastomer seal starts. The shoulder is drawn separately so it
// cannot pull the front lip out as the body widens above the wheel.
export function fareWell(b:Car,f:Frame,s:number,z:number,section:(frame:Frame,z:number)=>Rib,
                         side:(rib:Rib,foot:V,recess:number)=>void){
  const {r,fine,mid}=b
  const wall=b.track-b.halfTyre-.53*r
  const n=fine?32:mid?16:10
  const bands:V[][]=[]
  const outer=f.arch+f.welt
  for(let i=-1;i<=n+1;i++){
    const a=Math.PI*Math.min(n,Math.max(0,i))/n
    const u=-Math.cos(a),v=Math.sin(a)
    const rib=section(f,z+outer*u)
    const [,low,x]=rib
    const crown=(z<0?.062:.054)*v*v
    const at=(w:number,d:number):V=>[s*w,i<0||i>n?low:r+(f.arch+d)*v,z+(f.arch+d)*u]
    const base=at(wall,0)
    const sealEdge=at(x-.011+crown*.046,0)
    const rolled=at(x-.004+crown*.169,.006)
    const root=at(x+crown,f.welt)
    // The lip retains the same tangency and section at every detail.
    // A change in sheet stock marks the visible drip edge along the seal.
    const ring=[base]
    if(fine)ring.push(at(.694,.004*v),at(.751,.004*v),at(.77,.001*v))
    if(mid)ring.push(at(.803,0))
    ring.push(sealEdge)
    if(fine)ring.push(at(x-.007+crown*.092,.0016))
    ring.push(rolled)
    if(mid)ring.push(at(x-.001+crown*.434,.016))
    if(fine)ring.push(at(x+.001+crown*.845,.03))
    ring.push(root)
    bands.push(ring)
    if(i>0&&i<=n)side(rib,root,0)
  }
  const rim=fine?5:mid?2:1
  press(b,seal,bands,-s,0,fine?2:1)
  if(fine)press(b,iron,bands,-s,2,4)
  if(mid)press(b,welt,bands,-s,rim-1,rim)
  if(fine)press(b,zinc,bands,-s,rim,rim+1)
  press(b,b.ink,bands,-s,fine?rim+1:rim)
  for(const hand of [-1,1]){
    const cap=hand<0?bands[0]:bands.at(-1)!
    const h=cap[0][1]
    const inner:V=[s*wall,h,z+hand*outer]
    for(let j=1;j<cap.length;j++)b.t.face([inner,cap[j-1],cap[j]],iron,down)
    shoe(b,s,z,hand,h)
  }
}
