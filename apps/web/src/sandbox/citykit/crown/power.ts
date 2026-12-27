import type { Coating } from '../../vessel/geometry'
import { type Shop, casing, sides, folded, iron, zinc, seal, charcoal, steel, copper, caution } from './shop'
import { fins } from './machine'
import { hatch, channel } from './service'

// A cable vault changes into a wet return or dry filter house at the
// access end. Keep all lines inside this bank. On Union the long gap
// between the cabinets and the fans belongs to other service operators.
function serviceEnd(a:Shop,x:number,z:number,l:number,d:number) {
  const { block, h, hot, cold, near, paint, band, seam, insulator } = a
  const c=Math.min(.217*d,l*.161,.743), lip=Math.min(h*.086,c*.47)
  const top=h*(cold?.817:hot?.668:.724)
  casing(a,x,z,[[0,l-.152,d-.152,c-.054,iron],[top*.25,l,d,c,paint],
    [top-2*lip,l,d,c,band],[top-lip,l-2*lip,d-2*lip,c-.58*lip,band],
    [top,l-2*lip,d-2*lip,c-.58*lip,seam]],seam)
  const k=z+d*.5, height=top*.38
  if(near) {
    fins(a,x-l*.112,top*.494,k,l*.522,height,1,iron,8)
    block(charcoal,x+l*.255,top*.461,k,l*.153,.492*top,.101,.018)
    block(a.light,x+l*.258,top*.576,k+.051,l*.094,.051,.028,.006)
    block(steel,x+l*.244,top*.448,k+.057,l*.032,.119,.049)
  }else block(iron,x,top*.493,k,l*.53,top*.337,.072)
  const run=l*.621, b=d*.353, offset=x-(cold?0:.081*l), rise=h-top
  if(cold) {
    // Cartridge pairs come out in opposite directions. The centre split
    // continues through the ice roof and carries the heater lead.
    for(const side of sides) {
      const u=x+side*l*.198
      const c=Math.min(run*.088,b*.243)
      casing(a,u,z,[[top,.607*run,1.842*b,c,band],
        [h-rise*.57,.607*run,1.842*b,c,insulator],
        [h,.582*run,1.532*b,c*.719,paint]],paint)
      if(near)block(zinc,u,h-rise*.387,z+.873*b,run*.362,rise*.243,.104)
    }
    block(copper,x,top+.227*rise,z,.012*l,.454*rise,b*1.761)
  } else {
    // A stand-off between the flue skins collects dust or condensing mist.
    const m=hot?band:paint, d=Math.min(.375*b,rise*.419)
    folded(a,offset-run*.5,offset+run*.5,[[z-b,top,iron],[z-b,h-d,m],
      [z-b+d,h,seam],[z+b-d,h,m],[z+b,h-d,iron],[z+b,top,iron]],seam)
    const count=near?Math.min(16,Math.ceil(run/.378)):3
    const step=.88*run/count
    for(let j=0;j<count;j++) {
      const u=offset+step*(j+.5-count*.5)
      block(hot?iron:steel,u,top+.26*rise,z+b,step*.817,rise*.322,.088)
    }
    if(near)block(caution,offset,top+.261*rise,z-b,run*.371,.076,.042)
  }
}

function trunk(a: Shop, x: number, z:number, l:number, d:number, y:number, bays:number) {
  const { block,hot,cold,lod,near,h,paint,band,insulator,seam,g,at }=a
  const pitch=l/bays
  const v=z+d*.5
  const cut=Math.min(d*.193,pitch*.148,.638)
  casing(a,x,z,[[0,l,d,cut,iron],[y*.144,l,d,cut,seam],
    [y*.913,l,d,cut,paint],[y,l-.134,d-.134,cut-.045,paint]],cold?insulator:seam)
  for(let i=0;i<bays;i++) {
    const q=x+pitch*(i+.5-bays*.5)
    block(i%3?paint:band,q,y*.54,v,pitch*.867,y*.59,.115)
    if(!near)continue
    block(iron,q,y*.518,v+.061,pitch*.788,y*.516,.067)
    block(seam,q-pitch*.094,y*.52,v+.103,pitch*.537,y*.467,.041,.012)
    block(i===0?caution:zinc,q+pitch*.287,y*.626,v+.114,pitch*.117,y*.081,.046)
    block(zinc,q-pitch*.307,y*.484,v+.13,.061,y*.127,.038)
    block(band,q,y*.774,v-d,pitch*.75,.129,.043)
    if(i%3===2&&d>2.73&&!hot&&!cold)hatch(a,q,z+d*.28,y,pitch*.756,d*.201,band,.106)
  }
  if(cold) {
    const width=Math.min(d*.684,y*.974)
    const level=y+(h-y)*.492
    const n=Math.min(near?8:4,bays),pitch=l/n
    for(let j=0;j<n;j++) {
      const q=x+(j+.5-n*.5)*pitch
      const r=Math.min(width*.216,.382)
      casing(a,q,z,[[y,pitch*.973,width,r,seam],[level-.106,pitch*.973,width,r,paint],
        [level,pitch*.973-.212,width-.212,r*.644,insulator]],j%3?paint:insulator)
      if(!near)continue
      for(const side of sides)block(copper,q,level-.128,z+side*width*.496,pitch*.745,.076,.081)
    }
    return
  }
  // Twin return rails share the pedestal pitch. The dark expansion cuffs
  // are proper split collars, keeping the tubes attached at every station.
  const line=z-d*.091, r=Math.min(.239,.104*d,(h-y-.091)/2.417)
  const level=y+r+.073
  const n=near?Math.min(14,bays+1):2
  const step=(l-1.564)/(n-1)
  for(let i=0;i<n;i++) {
    const q=x+step*(i+.5-n*.5)
    block(iron,q,y+.052,line,r*1.546,.104,r*5.317)
    for(const s of sides){
      const v=line+s*1.449*r
      g.pipe(hot?band:zinc,at(q-.089,level,v),at(q+.089,level,v),r*1.21,near?10:7)
    }
  }
  const left=x-.5*l,right=x+.5*l
  for(const s of sides){
    const v=line+1.449*r*s
    const coat:Coating=s===1?(hot?band:copper):steel
    if(!near)g.pipe(coat,at(left+.229,level,v),at(right-.226,level,v),r,7)
    else{
      // Terminate in cast elbows at the dry end instead of leaving the
      // long high-pressure return visibly blind at the end of the bank.
      const bend=1.437*r
      a.tube(coat,[[left+.194,y-.133,v],[left+.194,level,v],
        [right-.198,level,v],[right-.198,y-.125,v]],r,bend,10)
      for(const x of [left+.194,right-.198]) {
        block(seal,x,y+.018,v,r*2.415,.069,r*2.333)
      }
    }
  }
  if(hot&&lod&&d>1.45)channel(a,band,x,y,z+d*.321,l*.44,0,1,Math.min(bays,8)+1)
}

export function power(a: Shop, e:number, z:number, d:number) {
  const { lod,h,paint,band }=a
  const unit=Math.min(.616*e,Math.max(3.497,1.291*d))
  const y=h*(a.cold?.602:a.hot?.574:.669)
  if(!lod) {
    a.block(paint,-e+unit*.5,h*.5,z,unit,h,d)
    a.block(band,unit*.5,y*.586,z,2*e-unit,y*1.172,d*.94)
    return
  }
  serviceEnd(a,-e+unit*.5,z,unit,d)
  const l=2*e-unit-.148
  const count=Math.min(16,Math.max(2,Math.round(l/(a.near?4.754:9.831))))
  trunk(a,unit*.5+.074,z,l,d-.106,y,count)
}
