import { type Car, alloy, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type Coating, type V, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake, diode } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { sheet } from '../motor/die'
import { flint, fog, orbit } from './marqueShell'
import { garnet, nickel } from './shop'
import { coupeLamps } from './coupePlan'

const red=metal.glass(0x451e1c),gold=metal.glass(0x845029)
type Rim=[x:number,y:number][]

// An asymmetric casting. The long upper branch is a running light
// above a pair of separate projectors. At the back the same extrusion
// folds down, ending in a second stop filament below the hatch joint.
export function optics(b:Car,s:number,q:number){
  const {t,fine,mid}=b
  const back=s<0, axis=end(s), at=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const d=Math.abs(coupeLamps[back?3:2]),lamp=back?red:orbit
  const outline:Rim=back?
    [[.196,.698],[.293,.603],[.645,.549],[.796,.55],[.847,.603],
     [.849,.691],[.796,.74],[.494,.742],[.222,.733]]:
    [[.173,.591],[.349,.525],[.421,.509],[.65,.508],[.754,.531],
     [.836,.586],[.816,.629],[.757,.663],[.491,.644],[.207,.613]]
  const x=back?.543:.548,y=back?.67:.579
  const row=(k:number,z:number,corner:number)=>
    outline.map(([u,v])=>at(x+k*(u-x),y+k*(v-y),z-corner*u*u))
  const skin=(a:V[],c:V[],m:Coating,inside=false,flat=false)=>{
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      const normal:V=[q*(a[j][1]-a[i][1]),q*(a[i][0]-a[j][0]),0]
      sheet(b,m,a[i],a[j],c[j],c[i],flat?axis[0]:inside?mul(normal,-1):normal)
    }
  }
  let last=row(1.251,2.051,.108)
  const step=(k:number,z:number,corner:number,m:Coating,inside=false,flat=false)=>{
    const next=row(k,z,corner)
    skin(last,next,m,inside,flat)
    last=next
  }
  if(mid)step(1.21,2.161,.051,b.ink)
  step(1.12,2.191,.017,b.ink)
  if(fine)step(1.093,2.201,.009,flint)
  step(1.008,2.202,.006,seal,false,true)
  step(.971,2.193,.002,back?red:steel,true)
  if(mid)step(.932,2.169,0,iron,true)
  t.face(last,lamp,axis[0])

  const segment=(a:number,h:number,c:number,k:number,w:number,turn=false)=>{
    const rim=[[a,h-w],[c,k-w],[c,k+w],[a,h+w]]
    const face=rim.map(([u,v])=>at(u,v,d))
    const base=rim.map(([u,v])=>at(u,v,mid?2.156:2.171))
    b.rig.skin(turn?0xffac29:back?0xff3121:0xdbf5ff,face,axis[0],turn?9:back?brake:diode)
    skin(base,face,turn?gold:back?garnet:fog)
  }
  if(back){
    segment(.223,.697,.682,.677,.0155)
    segment(.397,.627,.68,.607,.013)
    segment(.714,.664,.797,.676,.012,true)
    if(mid)segment(.711,.607,.797,.632,.014)
  }else{
    segment(.303,.589,.702,.605,.0125)
    segment(.73,.611,.779,.604,.013,true)
    segment(.398,.557,.477,.55,.008)
  }
  if(!mid)return
  if(back){
    // The two light pipes are separated by anti-glare baffles.
    for(let i=0;i<(fine?9:4);i++){
      const u=.436+i*(fine?.037:.077)
      t.beam(iron,at(u,.636,2.164),at(u+.014,.663,2.189),.007,.009)
    }
    if(fine)t.beam(nickel,at(.308,.714,2.167),at(.693,.713,2.183),.004,.006)
  }else{
    for(const x of [.536,.614,.685]){
      const y=x>.66?.56:.551
      const r=x>.66?.022:.027
      const o=at(x,y,2.171),n=fine?16:10
      t.turn(iron,o,[[-.023,0],[-.023,r],[.016,r],[.018,r*.789],[.018,0]],n,axis)
      t.turn(alloy,o,[[.014,.953*r],[.022,.954*r],[.024,.844*r],[.022,.787*r]],n,axis)
      t.pipe(fog,at(x,y,2.185),at(x,y,2.199),.773*r,n,.563*r)
      if(fine)t.pipe(orbit,at(x,y,2.197),at(x,y,2.201),.317*r,11,.185*r)
    }
    if(fine)for(let i=0;i<6;i++){
      const x=.508+.036*i
      t.beam(steel,at(x,.619,2.164),at(x+.021,.628,2.184),.003,.007)
    }
  }
}
