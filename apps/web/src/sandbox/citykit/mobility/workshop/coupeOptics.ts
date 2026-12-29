import { type Car, alloy, steel, seal, iron } from '../../../urban/fleet/schedule'
import { type Coating, type V, mul } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { brake, diode } from '../../../motorpool/shop'
import { end } from '../heavy/form'
import { sheet } from '../motor/die'
import { press } from '../motor/pressingDie'
import { flint, fog, orbit } from './marqueShell'
import { garnet, nickel } from './shop'
import { coupeLamps } from './coupePlan'

const red=metal.glass(0x451e1c),gold=metal.glass(0x845029)
type Rim=[x:number,y:number][]

// The tail moulding has one optical datum across the rear and around
// the corner. Each channel follows a common draw, including the emitter,
// its tinted conductor, its aluminium retainer and the closing seal.
function returnLight(b:Car,q:number){
  const {mid,fine,t}=b
  const turnX=.764, radius=.146, d=-coupeLamps[3]
  const section=(x:number,z:number,angle:number,lo:number,hi:number,h:number,k:number,w:number)=>{
    const r=Math.sin(angle),c=Math.cos(angle)
    const at=(y:number,inset:number):V=>[q*(x-r*inset),y,-z+c*inset]
    return {at,h,k,w,lo,hi,out:[q*r,0,-c] as V}
  }
  // The tail narrows between the boot recess and the side marker.
  // Keep the straight section on the measured brake and indicator plane.
  const cuts=[
    section(.194,d,0,.661,.739,.704,.689,.006),
    section(.252,d,0,.624,.742,.701,.674,.011),
    section(.403,d,0,.585,.747,.689,.632,.014),
    section(.676,d,0,.554,.748,.675,.611,.014),
    section(.704,d,0,.553,.747,.675,.611,.014),
    section(turnX,d,0,.556,.743,.675,.615,.014),
  ]
  const n=fine?18:mid?10:5
  for(let i=1;i<=n;i++){
    const u=i/n,a=u*Math.PI*.5,f=u*u
    cuts.push(section(turnX+radius*Math.sin(a),d-radius*(1-Math.cos(a)),a,
      .556+.052*f,.743-.006*f,.675+.015*f,.615+.028*f,.014-.003*f))
  }
  const z=d-radius
  cuts.push(section(turnX+radius,z-.041,Math.PI*.5,.628,.731,.693,.657,.009))
  cuts.push(section(turnX+radius,z-.101,Math.PI*.5,.649,.722,.695,.673,.004))
  cuts.push(section(turnX+radius,z-.111,Math.PI*.5,.652,.72,.693,.675,.003))
  const rows=cuts.map(({at,lo,hi})=>[
    at(lo+.004,.103),at(lo-.001,.031),at(lo+.005,.01),
    at(lo+.013,.007),at(lo+.019,.023),at(hi-.018,.023),
    at(hi-.011,.006),at(hi-.004,.007),at(hi,.015),at(hi-.002,.108),
  ])
  const panel=(m:Coating,a:number,c:number)=>press(b,m,rows,-q,a,c)
  panel(b.ink,0,2)
  panel(seal,2,3)
  panel(iron,3,4)
  panel(red,4,5)
  panel(iron,5,6)
  panel(seal,6,7)
  panel(b.ink,7,9)
  for(const i of [0,rows.length-1]){
    const v=rows[i],out:V=i?[0,0,1]:[-q,0,0]
    // The lip folds back against the lens. Close the wings separately
    // so the back plate does not extend across either inset.
    for(const [a,r,c] of [[0,1,9],[1,4,9],[4,5,9],[5,8,9],[5,6,7],[5,7,8],[1,2,3],[1,3,4]])
      t.face([v[a],v[r],v[c]],seal,out)
  }
  const guide=(start:number,stop:number,lower:boolean,turn=false)=>{
    const m=turn?gold:garnet
    const track=cuts.slice(start,stop+1).map(({at,h,k,w})=>{
      const y=lower?k:h,r=lower?.71*w:w
      return [at(y-r*1.22,.029),at(y-r,.0028),at(y-r*.82,0),
        at(y+r*.82,0),at(y+r,.0028),at(y+r*1.22,.029)]
    })
    press(b,m,track,-q,0,2)
    press(b,m,track,-q,3,5)
    // Register one optical chart per light pipe. Resetting U on each
    // bend facet would duplicate twelve diode sectors on every chord,
    // including the seal at the ends. The lens and its normal instead
    // follow the length of the real extrusion around the shoulder.
    const distance=[0],uv=t.content().uv
    for(let i=1;i<track.length;i++){
      const a=track[i-1][2],v=track[i][2]
      distance.push(distance[i-1]+Math.hypot(a[0]-v[0],a[1]-v[1],a[2]-v[2]))
    }
    const span=distance.at(-1)!
    for(let i=0;i<track.length-1;i++){
      const v=track[i],a=track[i+1],first=uv.length
      b.rig.skin(turn?0xffac29:0xff3121,[v[2],a[2],a[3],v[3]],
        cuts[start+i].out,turn?9:brake)
      for(let k=0;k<4;k++){
        const j=i+(k===1||k===2?1:0),u=first+2*k
        uv[u]=.018+.192*distance[j]/span
        const n=cuts[start+j].out
        for(let l=0;l<3;l++)t.norm[1.5*u+l]=n[l]
      }
    }
    for(const i of [0,track.length-1]){
      const v=track[i],out:V=i&&stop>5?[0,0,1]:[i?q:-q,0,0]
      t.face(v,m,out)
    }
  }
  guide(1,3,false)
  guide(4,cuts.length-2,false,true)
  guide(2,cuts.length-2,true)
  if(!mid)return
  // Polished upper rain edge and the heat sink behind the two guides.
  const clip=cuts.slice(1,-1).map(({at,hi})=>[at(hi-.015,.018),at(hi-.011,.009),at(hi-.009,.005)])
  press(b,nickel,clip,-q)
  for(let i=0;i<(fine?10:5);i++){
    const u=.435+i*(fine?.035:.071)
    t.beam(iron,[q*u,.648,-2.176],[q*(u+.014),.659,-2.193],.007,.008)
  }
}

// The nose has two separate projectors under the running light.
export function optics(b:Car,s:number,q:number){
  if(s<0)return returnLight(b,q)
  const {t,fine,mid}=b
  const axis=end(s), at=(x:number,y:number,z:number):V=>[q*x,y,s*z]
  const d=coupeLamps[2]
  const outline:Rim=[[.173,.591],[.349,.525],[.421,.509],[.65,.508],[.754,.531],
    [.836,.586],[.816,.629],[.757,.663],[.491,.644],[.207,.613]]
  const x=.548,y=.579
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
  step(.971,2.193,.002,steel,true)
  if(mid)step(.932,2.169,0,iron,true)
  t.face(last,orbit,axis[0])

  const segment=(a:number,h:number,c:number,k:number,w:number,turn=false)=>{
    const rim=[[a,h-w],[c,k-w],[c,k+w],[a,h+w]]
    const face=rim.map(([u,v])=>at(u,v,d))
    const base=rim.map(([u,v])=>at(u,v,mid?2.156:2.171))
    b.rig.skin(turn?0xffac29:0xdbf5ff,face,axis[0],turn?9:diode)
    skin(base,face,turn?gold:fog)
  }
  segment(.303,.589,.702,.605,.0125)
  segment(.73,.611,.779,.604,.013,true)
  segment(.398,.557,.477,.55,.008)
  if(!mid)return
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
