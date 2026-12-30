import type { V } from '../../../vessel/geometry'
import { type Car, down, seal, iron } from '../../../urban/fleet/schedule'
import { metal } from '../../../port/metalwork'
import type { Frame, Rib } from './monocoque'
import { press } from './pressingDie'

const welt=metal.elastic(0x333739)
const zinc=metal.satin(0x7e837f)

// A folded dogleg joins the sill and the lower edge of the mouth. It
// has no square end cap. The front and rear aprons turn up at different
// heights, and the painted steel continues to the rising splash seam.
function dogleg(b:Car,s:number,z:number,hand:number,level:number){
  const inner=z*hand<0
  const rise=inner?-.006:z>0?.02:.038
  const sole=inner?.186:level-.006
  const end=inner?.876:.853
  const face=inner?.467:.521
  const course=(h:number,scale:number,seat:number)=>{
    const at=(x:number,d:number):V=>{
      const t=Math.max(0,Math.min(1,(d-.386)/(face-.386)))
      const lift=rise*t*t*(3-2*t)
      return [s*(.776+(x-.776)*scale),h+lift*(.326-h)/(.326-sole),z+hand*(d+seat)]
    }
    const p=[at(.77,.375),at(.804,.365),at(.833,.3653),at(.842,.369),
      at(.848,.378),at(.851,.398),at(.855,.42),at(end,face),
      at(end-.031,face+.024)]
    return b.fine?p:b.mid?[p[0],p[2],p[4],p[6],p[7],p[8]]:[p[0],p[3],p[6],p[7],p[8]]
  }
  const toe=course(sole,.829,.007)
  const lip=course(sole+.014,.972,.0017)
  const cheek=course(inner?.252:.26,1,0)
  const endcap=course(.326,.71,.012)
  const out=s*hand
  press(b,seal,[toe,lip],out)
  if(b.fine){
    const a=course(sole+.021,1,.001),c=course(.299,.978,.0006)
    press(b,iron,[lip,a],out)
    press(b,b.ink,[a,cheek,c,endcap],out)
  }else if(b.mid)press(b,b.ink,[lip,cheek,endcap],out)
  else press(b,b.ink,[lip,endcap],out)
  for(let k=2;k<toe.length;k++)b.t.face([toe[0],toe[k-1],toe[k]],seal,down)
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
    const [,low,x,ledge,top]=rib
    // Match the inclination of the neighbouring panel at both ends.
    // An uncorrected square-law flare makes an upright crease at the
    // point where the circular station rolls into the rocker.
    const start=(ledge-x)*outer/(top-r)
    const crown=v*(start*(1-v)+(z<0?.052:.046)*v)
    const at=(w:number,d:number):V=>[s*w,i<0||i>n?low:r+(f.arch+d)*v,z+(f.arch+d)*u]
    const base=at(wall,0)
    const sealEdge=at(x-.014+crown*.059,0)
    const rolled=at(x-.006+crown*.206,.006)
    const root=at(x+crown,f.welt)
    // The lip retains the same tangency and section at every detail.
    // A change in sheet stock marks the visible drip edge along the seal.
    const ring=[base]
    if(fine)ring.push(at(.694,.004*v),at(.751,.004*v),at(.77,.001*v))
    if(mid)ring.push(at(.803,0))
    ring.push(sealEdge)
    if(fine)ring.push(at(x-.009+crown*.171,.0016))
    ring.push(rolled)
    if(mid)ring.push(at(x-.003+crown*.273,.018))
    if(fine)ring.push(at(x+.0008+crown*.706,.03))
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
    dogleg(b,s,z,hand,h)
  }
}
