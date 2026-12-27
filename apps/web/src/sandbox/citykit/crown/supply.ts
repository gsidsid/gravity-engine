import { type Shop, tray, sides, cast, zinc, iron, caution, seal, steel, copper } from './shop'
import { hatch } from './service'

// Reserve the centres of both service aisles. The widest roof also has
// fixed crane pads at the midspan and at both ends. The headers pass
// between those three pads without crossing any equipment lift path.
export function supply(a: Shop, span:number, units:number, z:number, d:number) {
  const { lod, near, h, width, hot, cold, block, paint, at, g, band } = a
  const rear=-.27*width-.21, front=z-d*.5+.192, middle=(rear+front)*.5
  const length=front-rear, l=Math.min(1.34,.317*span), jog=Math.min(l*.48,length*.252)
  const height=Math.min(h*.267,1.164)
  const first = units>=5?1:0
  for(const k of sides) {
    const center=k*span*(units*.5-.5-first)
    if(!lod) {
      block(iron,center,height*.5,middle,l,height-.068,length)
      continue
    }
    const x=center-jog*.5*k, u=center+jog*.5*k
    const q=middle-jog*.5, r=middle+jog*.5
    const path:[number,number][]=[[x,rear],[x,q],[u,r],[u,front]]
    if(cold||k===1) {
      // Raised dogleg with an insulated cap. Both longitudinal seams are
      // supported inside the plinth. The ends turn into the two cabinets.
      tray(a,iron,.051,path,l*.812,height*.68)
      tray(a,cold?paint:band,height*.68+.051,path,l*.906,height*.192)
      if (near) {
        tray(a,cold?copper:zinc,height*.872+.051,path,l*.149,.046)
        for(const [cx,v] of [[x,rear+.307],[u,front-.307]]) {
          block(cast,cx,height*.676,v,l*.938,.117,.125)
          block(zinc,cx,height*.676+.059,v,l*.618,.046,.083)
        }
      }
      continue
    }
    const radius=Math.min(l*.157,.207)
    const y=height*.876
    for(const s of sides) {
      const off=s*radius*1.375
      const m=s>0?(hot?copper:paint):steel
      if(near) {
        a.tube(m,[[x+off,y,rear],[x+off,y,q],[u+off,y,r],[u+off,y,front]],radius,radius*1.419)
        for (const side of sides) {
          const v=side<0?x:u, j=side<0?rear+.316:front-.316
          g.pipe(seal,at(v+off,y,j-.103),at(v+off,y,j+.103),radius*1.166,10)
          g.pipe(zinc,at(v+off,y,j-.043),at(v+off,y,j+.043),radius*1.307,10)
        }
      } else g.pipe(m, at(x+off,y,rear),at(u+off,y,front),radius,7)
    }
    block(iron,center,height*.432,middle,l*.953,height*.864,l*.474,.034)
    if(near) {
      block(paint,center,height*.824,middle,l*.976,l*.093,l*.552)
      block(caution,center,height*.481,middle-l*.225,l*.43,.093,.054)
    }
  }
}

// The warm return enters the underside of a hood. The drive can be removed
// through the access cover without disturbing its neighbouring cassette.
export function cowl(a:Shop, x:number, z:number, l:number, d:number, y:number, j:number) {
  const {cold,block,h,near,band,seam}=a
  const rise=Math.min(.127,(h-y)*.51)
  if(!near) {
    block(seam,x,y+rise*.5,z,l*.729,rise,d*.617)
    block(cold?band:zinc,x-l*.141,y+rise,z,l*.237,.037,d*.483)
    return
  }
  const side=j%2?-1:1
  const u=x+side*l*.17, q=x-side*l*.279
  hatch(a,u,z,y,l*.496,d*.724,j%2?a.paint:seam,rise)
  const b=l*.29,k=d*.648
  block(seal,q,y+.187*rise,z,b,rise*.374,k)
  const count=Math.min(16,Math.max(5,Math.round(k/.154))), step=k/count
  for(let i=0;i<count;i++) {
    const v=z+step*(i+.5-.5*count)
    block(i===0||i===count-1?copper:zinc,q,y+rise*.577,v,b*.941,rise*.523,.526*step)
  }
  const lead=z-.429*d, jog=Math.min(d*.081,.136)
  tray(a,iron,y,[[x-l*.411,lead],[x+.458*l-jog,lead],[x+.458*l,lead+jog]],
    Math.min(.068,d*.059),rise*.65)
}
