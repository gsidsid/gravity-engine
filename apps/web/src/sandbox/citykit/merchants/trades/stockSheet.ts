import { metal } from '../../../port/metalwork'
import { type Rig, ahead, bronze, ebony, flax, gun, pair } from './kit'

const paper=metal.grit(0xe9dab9),night=metal.grit(0x283249),lacquer=metal.grit(0x953f34)
const marine=metal.grit(0x2c585b),salt=metal.grit(0x95b4a7),grey=metal.grit(0xb5a58f)

// Separate print jobs clipped to the drying rod. A two-colour skyline,
// bridge engraving and star wheel have different cuts and ink coverage.
// All plates stay in relief on the existing stock under its real clips.
export function proof(b:Rig,x:number,y:number,z:number,w:number,h:number,edition:number){
  const {box,t,rod,at,fine,ice,dry}=b
  const key=edition%3
  const m=dry?lacquer:ice?night:marine
  box(paper,x,y,z,w,h,.019)
  if(key===0){
    const a=x-.089*w
    box(night,a,y+.039*h,z+.011,.632*w,.762*h,.007)
    const r=Math.min(w,h)*.266
    t.band(paper,at(a,y+.062*h,z+.014),-.002,.004,r,r-.009,0,fine?29:17,ahead)
    rod(lacquer,[a,y+.062*h,z+.013],[a,y+.062*h,z+.02],r*.247,12)
    for(let j=0;j<(fine?11:4);j++){
      const alpha=1.871*j,q=(.32+.063*(j%7))*r,u=a+q*Math.sin(alpha),v=y+.062*h+q*Math.cos(alpha)
      rod(j%4?salt:paper,[u,v,z+.014],[u,v,z+.019+j*.00031],j%3?.007:.011,6)
    }
    box(m,x+.321*w,y-.043*h,z+.009,.098*w,h*.638,.011)
    if(fine)box(ebony,a,y-.277*h,z+.015,.378*w,.015,.008)
  }else if(key===1){
    const low=y-.143*h
    box(ice?marine:night,x,low-.064*h,z+.011,.85*w,.126*h,.006)
    box(m,x,low,z+.012,.878*w,.027,.011)
    const peak=y+.247*h
    for(const s of pair){
      const a=x+w*.221*s
      box(gun,a,y+.018*h,z+.011,w*.053,.522*h,.008)
      t.beam(lacquer,at(a,peak,z+.016),at(x+.423*w*s,low,z+.012),.014,.008)
      t.beam(lacquer,at(a,peak,z+.016),at(x+.017*w*s,y,z+.014),.012,.008)
      if(fine)for(let j=0;j<4;j++){
        const v=x+s*(.049+.039*j)*w
        box(ebony,v,low+.081*h+.018*j*h,z+.009,.006,h*(.172+.037*j),.008)
      }
    }
    if(fine)for(let j=0;j<3;j++){
      const q=x+(j-1)*w*.163
      box([night,marine,lacquer][j],q,y-.353*h,z+.009,w*.137,h*.054,.009)
    }
  }else{
    box(salt,x+w*.091,y+.078*h,z+.009,.58*w,.649*h,.009)
    const n=fine?8:4
    for(let j=0;j<n;j++){
      const width=.837*w/n,v=h*(.292+.267*((j*7+3)%5)/4)
      const u=x+width*(j+.5-n*.5)
      box(j%3===1?lacquer:m,u,y-.214*h+.5*v,z+.013,width*.852,v,.009)
      if(fine&&j%3)box(paper,u,y-.239*h+v,z+.018,width*.625,.016,.006)
    }
    box(ebony,x+.018*w,y-h*.251,z+.014,w*.814,.022,.013)
    if(fine)box(grey,x-.141*w,y-.336*h,z+.009,.471*w,.028,.011)
  }
}

// Open tooled cloth binding on a reading cradle. Keep the gilt panel
// in front of the timber lining and below the reading ledge.
export function cover(b:Rig,x:number,y:number,z:number,w:number,h:number){
  const {box,rod,t,at,ice,fine}=b
  const col=ice?marine:night
  box(paper,x,y,z,w-.051,h-.046,.017)
  for(const s of pair){
    const v=x+s*w*.246
    box(s===1?col:lacquer,v,y,z+.008,w*.474,h,.023)
    for(const q of pair)box(bronze,v,y+h*.413*q,z+.019,w*.373,.013,.011)
    if(s<0)continue
    t.band(flax,at(v,y+.059*h,z+.024),-.006,.003,w*.148,w*.134,0,fine?21:12,ahead)
    rod(bronze,[v,y+.059*h,z+.018],[v,y+.059*h,z+.029],w*.046,12)
    if(fine)for(let j=0;j<3;j++)box(flax,v,y-h*(.211+j*.042),z+.021,w*(j===2?.096:.189),.009,.008)
  }
  box(ebony,x,y,z+.004,.026,h+.012,.061)
  if(fine)for(let j=0;j<4;j++)box(bronze,x,y+h*(j-1.5)*.208,z+.032,.033,.021,.022)
}
