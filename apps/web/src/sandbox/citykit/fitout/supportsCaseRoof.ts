import type { Fabrication } from './supportsCase'
import { brass, felt, gun, hands, iron, nickel, seal, steel } from './supportsKit.ts'

// Behind the letter case is a continuous rolled cable rail. Outboard
// of the building, a pair of drops transfers the load to the actual
// soffit. Within the pedestrian passage it hangs on two wall cleats.
export function shelter(a:Fabrication){
  const {b,box,x,y,size,w,reach:d,fine,inside}=a
  if(inside){
    box(b.p.flank,0,y,.092,w+.034,.282,.247)
    for(const s of hands){
      const q=x+s*size*.328
      box(gun,q,y+.017,.209,.217,.468,.389)
      if(fine)box(steel,q,y+.241,.164,.367,.101,.321)
    }
    return
  }
  box(b.p.frame,0,4.42,d-.399,w+.298,.241,.519)
  for(const s of hands){
    const q=x+s*size*.332
    const bottom=y-.124
    box(iron,q,(bottom+b.ceiling)*.5,d-.392,.197,b.ceiling-bottom+.038,.267)
    if(!fine)continue
    box(steel,q,b.ceiling-.057,d-.399,.451,.172,.417)
    box(b.p.flank,q,4.48,d-.378,.333,.224,.293)
    box(nickel,q,4.162,d-.419,.147,.667,.199)
  }
  if(b.dry)shade(a)
  else if(b.ice)airReturn(a)
  else collector(a)
}

// A shallow roof pan, tubular downstand and waterfall lip. Packing
// plates at the two straps take the fall out of the hanging sign.
function collector(a:Fabrication){
  const {b,box,t,at,w,reach:d,fine,hand}=a
  box(b.p.flank,0,4.787,.5*d-.171,w+.466,.244,d-.163)
  box(gun,0,4.701,d-.275,w+.618,.337,.281)
  if(!fine)return
  box(steel,0,4.837,d-.187,w+.652,.068,.157)
  box(brass,0,4.592,d-.145,w+.53,.127,.118)
  const run=w*.5-.123
  for(const s of hands){
    const x=run*s
    box(b.woodwork,x,4.626,d*.487-.051,.176,.194,d-.019)
    box(nickel,x,4.777,.139,.269,.457,.369)
    box(b.light,x,4.514,d*.421,.087,.063,d*.73)
    box(s===hand?b.p.rib:brass,x,4.58,d-.227,.279,.301,.368)
  }
  const q=hand*(run-.181)
  t.pipe(brass,at(q,4.464,.219),at(q,4.464,d-.177),.068,8)
  box(gun,q,4.527,.223,.219,.284,.514)
  box(steel,q,4.511,d-.271,.174,.241,.289)
}

// Boxed warm return with twin recessed intakes. Intake slots and
// screen are under the case, above the display's unobstructed view.
function airReturn(a:Fabrication){
  const {b,box,w,fine,reach:d}=a
  box(b.p.rib,0,4.669,d*.5-.262,w+.173,.637,d-.237)
  box(b.slab,0,4.997,d*.5-.168,w+.476,.179,d-.111)
  if(!fine)return
  box(gun,0,4.343,d*.484-.234,w-.074,.147,d-.434)
  for(const s of hands){
    const q=s*w*.38
    box(b.p.frame,q,4.263,d*.429,w*.197,.138,d*.691)
    box(felt,q,4.206,d*.418,w*.162,.091,d*.654)
    for(let j=0;j<4;j++)
      box(steel,q,4.158,d*(.198+.134*j),w*.139,.069,.079)
    box(b.light,q,4.152,d*.688,w*.128,.062,.136)
    const x=s*(w*.5+.072)
    box(b.p.shell,x,4.615,d-.48,.327,.772,.642)
    box(gun,x,4.637,d-.168,.246,.392,.123)
    for(const k of [-1,0,1])box(nickel,x,4.635+k*.116,d-.114,.201,.044,.081)
  }
}

// A light steel sunshade. Deep side members and two rear outriggers
// carry the blades. Open slots cast alternating sun and broken shade.
function shade(a:Fabrication){
  const {b,box,t,at,w,fine,reach:d}=a
  for(const s of hands)
    box(iron,s*(w*.5-.053),4.611,d*.5-.198,.239,.429,d-.077)
  box(gun,0,4.735,.094,w+.324,.354,.332)
  box(b.p.flank,0,4.692,d-.33,w+.472,.357,.314)
  const n=fine?Math.ceil(d/.645):2
  const pitch=(d-.843)/n
  for(let j=0;j<n;j++){
    const z=.329+(j+.5)*pitch
    box(j===n-1?b.ink:b.p.rib,0,4.811,z,w+.088,.109,pitch*.61)
    if(fine)box(steel,0,4.756,z+pitch*.288,w+.138,.142,.071)
  }
  if(!fine)return
  for(const s of hands){
    const x=s*(w*.5-.131)
    t.beam(brass,at(x,3.888,-.091),at(x,4.515,.536),.135,.159)
    box(steel,x,3.959,.046,.246,.382,.248)
    box(b.light,x,4.389,d*.486,.121,.076,d*.602)
    const q=s*w*.433
    box(iron,q,4.665,d-.303,.359,.554,.374)
    box(seal,q,4.653,d-.141,.267,.346,.098)
  }
}
