import { type Coating, type V, Y } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { fastCharge } from '../mobility/marques/registry'
import { type Yard, seal } from './yard'

// Dimensions on the shop drawings are relative to the spindle. Positive
// depth cuts down from the rolling datum. Every joint replaces the top
// skin there, including the small recessed hardware. Nothing is a decal.
export const bronze=metal.grit(0x96734e),rail=metal.carbon(0x737771)
export const lap=metal.elastic(0x373734),shoe=metal.elastic(0x292f2e)
// The wide load-bearing guide blocks use aggregate keyed into the
// substrate. Restrict reflective line paint to the narrow running keys.
export const porcelain=metal.grit(0xa6ad9e),signal=metal.grit(0xbe8435)
export const slot=metal.grate(0x484846),nut=metal.carbon(0x8b8a80)
export const joint=metal.elastic(0x151b1b)

type Bands=readonly (readonly [number,Coating])[]
export function fixture(b:Yard){
  const {t,ev,fine,mid,ice,dry}=b
  const [cx,h,cz]=ev.bay,R=ev.turnRadius
  const owner=fastCharge(b.theme,b.family)
  const rothe=owner==='ROTHE',sen=owner==='SEN'
  const fall=metal.grit(dry?0x85664e:ice?0x767e7c:0x67706a)
  const cut=metal.grit(dry?0x5b4e42:ice?0x454f53:0x484944)
  const rubber=metal.wheelpath(dry?0x514539:ice?0x414746:0x393d3b)
  const track=metal.wheelpath(dry?0x473c33:ice?0x343b3e:0x303431)
  const lip=rothe?bronze:sen?metal.stripe(0x408a83):signal
  const bed=rothe?metal.grit(0x60544e):sen?metal.grit(0x405856):metal.grit(0x675542)
  const entry=rothe?metal.grit(0x443b39):sen?metal.grit(0x2b4647):metal.grit(0x4a4945)

  const point=(x:number,z:number,d=0):V=>[cx+x,h-d,cz+z]
  const face=(m:Coating,a:V,c:V,d:V,e:V)=>t.face([a,c,d,e],m,Y)
  function rect(m:Coating,l:number,r:number,a:number,v:number,d=0){
    face(m,point(l,a,d),point(l,v,d),point(r,v,d),point(r,a,d))
  }
  function across(l:number,a:number,v:number,bands:Bands,d=0){
    for(const [r,m] of bands){rect(m,l,r,a,v,d);l=r}
  }
  function along(l:number,r:number,a:number,bands:Bands,d=0){
    for(const [v,m] of bands){rect(m,l,r,a,v,d);a=v}
  }
  // Scarf each side down to the insert. The cut stops below the tyre
  // surface; the machined crown and the run-in remain on the same plane.
  function rim(m:Coating,l:number,r:number,a:number,v:number,w:number,d:number,start=0){
    const A=point(l,a,start),B=point(l,v,start),C=point(r,v,start),D=point(r,a,start)
    const E=point(l+w,a+w,d),F=point(l+w,v-w,d),G=point(r-w,v-w,d),H=point(r-w,a+w,d)
    face(m,A,B,F,E)
    face(m,B,C,G,F)
    face(m,C,D,H,G)
    face(m,D,A,E,H)
  }
  // Flush recessed square drives, integral to the webs alongside a cover.
  function keys(l:number,r:number,a:number,v:number,plate:Coating,n:number,d=0){
    if(!fine){rect(plate,l,r,a,v,d);return}
    const u=(l+r)*.5,k=Math.min((r-l)*.372,.032)
    let start=a
    for(let i=0;i<n;i++){
      const z=a+(i+.5)*(v-a)/n
      rect(plate,l,r,start,z-k,d)
      rect(plate,l,u-k,z-k,z+k,d)
      rect(plate,u+k,r,z-k,z+k,d)
      rim(nut,u-k,u+k,z-k,z+k,k*.54,d+.003,d)
      rect(seal,u-k*.46,u+k*.46,z-k*.46,z+k*.46,d+.003)
      start=z+k
    }
    rect(plate,l,r,start,v,d)
  }
  return {b,owner,rothe,sen,R,fine,mid,ice,dry,fall,cut,rubber,track,lip,bed,entry,
    point,face,rect,across,along,rim,keys}
}
export type Bed=ReturnType<typeof fixture>
