import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import { type Coating, type V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { projectorFace } from '../motor/lowOptic'
import { brake, diode } from '../../../motorpool/shop'
import { press } from '../motor/pressingDie'
import { cast, fog, orbit } from './marqueShell'
import { coal } from './shop'
import { coupeLamps } from './coupePlan'

const garnet=metal.glass(0x502328),gold=metal.glass(0x845029)
const smoke=metal.glass(0x231f24),amber=metal.glass(0x49332a),keel=metal.satin(0x30393d)

// SEN has a straight twin rail. A blind corner casting closes the
// hatch and turns into the side under the quarter pressing. Both light
// pipes end on the flat rear wall, before that turn. Nothing about
// the angular arc at the body corner changes the optical centreline.
function returnLight(b:Car,q:number){
  const {mid,fine,t}=b
  const turnX=.789,radius=.074,d=-coupeLamps[3]
  const section=(x:number,z:number,angle:number,lo:number,hi:number,h:number,k:number,w:number,bed:number)=>{
    const r=Math.sin(angle),c=Math.cos(angle)
    const at=(y:number,inset:number):V=>[q*(x-r*inset),y,-z+c*inset]
    return {at,h,k,w,lo,hi,bed,out:[q*r,0,-c] as V}
  }
  const cuts=[
    section(0,d,0,.578,.769,.709,.605,.019,.027),
    section(.118,d,0,.578,.769,.709,.605,.019,.027),
    section(.173,d,0,.568,.769,.709,.605,.019,.043),
    section(.257,d,0,.563,.769,.709,.605,.019,.048),
    section(.359,d,0,.563,.769,.709,.605,.019,.053),
    section(.654,d,0,.563,.769,.709,.605,.019,.049),
    section(.681,d,0,.563,.769,.709,.605,.019,.046),
    section(turnX,d,0,.563,.769,.709,.605,.019,.034),
  ]
  // The flat mask behind the emblem supports the original badge.
  // Step the return well into the hatch between the long guides,
  // then draw the plenum back up into the rolled quarter at each end.
  const n=fine?8:mid?4:3
  for(let i=1;i<=n;i++){
    const a=i/n*Math.PI*.5
    const s=Math.sin(a),c=Math.cos(a),k=.68+.32/(s+c)
    cuts.push(section(turnX+radius*k*s,d-radius+radius*k*c,a,
      .563,.769,.709,.605,.019,.033-.018*s))
  }
  const z=d-radius
  cuts.push(section(.864,z-.026,Math.PI*.5,.563,.769,.709,.605,.019,.013))
  cuts.push(section(.861,z-.047,Math.PI*.5,.563,.769,.709,.605,.019,.011))
  cuts.push(section(.848,z-.064,Math.PI*.5,.563,.769,.709,.605,.019,.01))
  const rows=cuts.map(({at,lo,hi,bed},i)=>{
    // Stop the flange short of the inside radius. Carrying the full
    // draw of the centre panel through the bend inverts its back edge.
    const k=i<5?1:i===5?.89:i===6?.61:0
    const land=i<2?0:i<6?1:i===6?.63:0
    return [
      at(lo-.024,.058+.087*k),at(lo-.013,.024),at(lo-.006,.006),
      at(lo+.003,.0045),at(lo+.019,bed),at(hi-.016,bed),
      at(hi-.007,.011),at(hi-.003,.0034),at(hi+.008,.001),at(hi+.029,.054+.065*k+.012*land),
    ]
  })
  const panel=(m:Coating,a:number,c:number)=>press(b,m,rows,-q,a,c)
  if(mid){
    panel(keel,0,2)
    panel(seal,2,3)
    panel(iron,3,4)
    panel(smoke,4,5)
    panel(iron,5,6)
    panel(seal,6,7)
    panel(b.ink,7,9)
  }else{
    const stock=rows.map(a=>[a[0],a[2],a[4],a[5],a[7],a[9]])
    press(b,keel,stock,-q,0,1)
    press(b,smoke,stock,-q,1,4)
    press(b,b.ink,stock,-q,4,5)
  }
  // Both halves share the flat emblem land, so only the wing return
  // needs a closing flange. Fold down around the two re-entrant hems.
  const last=rows.at(-1)!
  const lip=mid?[[0,1,9],[1,4,9],[4,5,9],[5,6,9],[6,8,9],[6,7,8],[1,2,3],[1,3,4]]:
    [[0,2,4],[0,4,9],[4,5,9],[5,7,9]]
  for(const [a,r,c] of lip)t.face([last[a],last[r],last[c]],seal,[0,0,1])
  const guide=(start:number,stop:number,lower:boolean,turn=false)=>{
    const m=turn?amber:garnet
    const track=cuts.slice(start,stop+1).map(({at,h,k,w,bed})=>{
      const y=lower?k:h,r=turn?.37*w:lower?.518*w:.748*w
      return [at(y-r*1.36,bed+.005),at(y-r,.0028),at(y-r*.82,0),
        at(y+r*.82,0),at(y+r,.0028),at(y+r*1.36,bed+.005)]
    })
    if(fine){
      press(b,m,track,-q,0,2)
      press(b,m,track,-q,3,5)
    }else{
      press(b,m,track.map(a=>[a[0],a[2]]),-q)
      press(b,m,track.map(a=>[a[3],a[5]]),-q)
    }
    // Each guide uses a single continuous optical chart.
    const distance=[0],uv=t.content().uv
    for(let i=1;i<track.length;i++){
      const a=track[i-1][2],v=track[i][2]
      distance.push(distance[i-1]+Math.hypot(a[0]-v[0],a[1]-v[1],a[2]-v[2]))
    }
    const span=distance.at(-1)!
    for(let i=0;i<track.length-1;i++){
      const v=track[i],a=track[i+1],first=uv.length
      b.rig.skin(turn?0xb66e2e:0xc12923,[v[2],a[2],a[3],v[3]],
        cuts[start+i].out,turn?9:brake)
      for(let k=0;k<4;k++){
        const j=i+(k===1||k===2?1:0),u=first+2*k
        uv[u]=.018+.192*distance[j]/span
        const n=cuts[start+j].out
        for(let l=0;l<3;l++)t.norm[1.5*u+l]=n[l]
      }
    }
    for(const i of [0,track.length-1]){
      const v=track[i],out:V=i&&stop>7?[0,0,1]:[i?q:-q,0,0]
      t.face(v,m,out)
    }
  }
  // Long upper light, short lower stop and a separate amber relay,
  // with service access through the black aluminium spacer.
  guide(2,5,false)
  guide(6,7,false,true)
  guide(4,7,true)
  if(!mid)return
  const stay=(a:number,c:number,u:number)=>{
    const rows=cuts.slice(a,c).map(({at,k,h,bed})=>{
      const m=h*u+k*(1-u),r=bed*.53
      return [at(m-.012,bed+.006),at(m-.003,r+.003),
        at(m+.001,r),at(m+.005,bed+.005)]
    })
    press(b,coal,rows,-q,0,1)
    press(b,keel,rows,-q,1,2)
    press(b,seal,rows,-q,2,3)
    for(const i of [0,rows.length-1])t.face(rows[i],keel,[i?q:-q,0,0])
  }
  stay(2,8,.516)
  if(fine)stay(4,8,.263)
  // The reversing optic occupies the inboard gap in the lower blade.
  // Two silvered facets refract against a shadow cut behind the lens.
  const reverse=[.173,.18,.317,.324].map(x=>{
    const p=(h:number,z:number):V=>[q*x,.605+h,-d+z]
    return [p(-.016,.057),p(-.012,.006),p(.012,.006),p(.016,.057)]
  })
  press(b,iron,reverse,-q,0,1)
  press(b,fog,reverse,-q,1,2)
  press(b,seal,reverse,-q,2,3)
  for(const i of [0,3])t.face(reverse[i],seal,[i?q:-q,0,0])
  // Vertical louvres at the outer end shade the unlit return. Individual
  // rolled lips, never a string of extra emissive quads on the corner.
  if(fine){
    for(let j=1;j<=5;j+=2){
      // Die the fins between the curved backing stations. Offsetting a
      // constant width along the tangent overlaps the folded roots at
      // the short radius. Fractional chord stations give each a web.
      const rib=(y:number):V[]=>{
        const step=(i:number,face:boolean,t:number):V=>{
          const point=(k:number)=>{
            const s=cuts[7+j+k]
            return s.at(y,face?.004:s.bed+.003)
          }
          const v=point(0),m=point(i)
          return [v[0]+(m[0]-v[0])*t,y,v[2]+(m[2]-v[2])*t]
        }
        return [step(-1,false,.284),step(-1,true,.108),
          step(1,true,.174),step(1,false,.342)]
      }
      const rows=[rib(.594),rib(.733)]
      press(b,iron,rows,q,0,1)
      press(b,keel,rows,q,1,2)
      press(b,coal,rows,q,2,3)
      for(const i of [0,1])t.face(rows[i],seal,[0,i?1:-1,0])
    }
  }
}

// One stamped bridge runs from the identification plate to the return
// at the front wheel. The cover glass, dipped reflectors and light guides
// are all seated in its shadow, with no chrome pods above the pressing.
const reflector=metal.satin(0x70818a),tint=metal.glass(0x263642)
const pupil=metal.glass(0x101a21),prism=metal.glass(0x536f7c)
const darkLip=metal.satin(0x303a3d)

// The inner pair are the narrower long-throw cells. A deep rib below
// the shield supports the projector, whose curved surface finishes well
// behind the daytime guide. The silvered surface is inside the cavity.
function cell(b:Car,q:number,outer:boolean){
  const fine=b.fine
  const x=outer?.587:.462, y=outer?.561:.557
  const w=outer?.059:.052,h=.0237
  const ring=fine?
    [[-.902,-1],[.902,-1],[.971,-.935],[1,-.776],[1,.776],
      [.971,.935],[.902,1],[-.902,1],[-.971,.935],[-1,.776],[-1,-.776],[-.971,-.935]]:
    [[-.908,-1],[.908,-1],[1,-.774],[1,.774],[.908,1],[-.908,1],[-1,.774],[-1,-.774]]
  const edge=ring.map(([u,v])=>{
    const p=(a:number,c:number,z:number,bias=0):V=>
      [q*(x+w*a*u),y+h*c*v+bias,z-.0031*u*u]
    return [p(1,1,2.154),p(1,1,2.188),p(.97,.935,2.191),
      p(.934,.849,2.1915),p(.876,.798,2.189),p(.822,.721,2.179),
      p(.637,.62,2.177,.00048),p(.58,.552,2.183,.00091),
      p(.408,.42,2.186,.00127)]
  })
  edge.push(edge[0])
  const stock=(m:Coating,j:number,k:number)=>press(b,m,edge,q,j,k)
  if(fine){
    stock(seal,0,1)
    stock(darkLip,1,3)
    stock(cast,3,4)
    stock(reflector,4,5)
    stock(pupil,5,6)
    stock(fog,6,7)
    stock(tint,7,8)
  }else{
    const reduced=edge.map(a=>[a[0],a[2],a[4],a[6],a[8]])
    press(b,iron,reduced,q,0,1)
    press(b,cast,reduced,q,1,2)
    press(b,reflector,reduced,q,2,3)
    press(b,fog,reduced,q,3,4)
  }
  const center:V=[q*x,y+.00152,2.1867]
  projectorFace(b,edge.slice(0,-1).map(r=>r[8]),center)
}

export function optics(b:Car,s:number,q:number){
  if(s<0)return returnLight(b,q)
  const {mid,fine,t}=b,d=coupeLamps[2]
  const waist=(x:number,z:number,a:number,lo:number,hi:number,inset:number)=>{
    const r=Math.sin(a),c=Math.cos(a)
    const at=(y:number,k:number):V=>[q*(x-r*k),y,z-c*k]
    return {at,lo,hi,inset}
  }
  // Keep the emblem datum completely flat across the actual mount.
  // The surrounding lens sinks behind the folded steel by another 18 mm.
  const cuts=[
    waist(0,d,0,.505,.649,.023),waist(.136,d,0,.505,.649,.023),
    waist(.191,d,0,.506,.648,.026),waist(.286,d,0,.506,.649,.041),
    waist(.409,d,0,.506,.649,.044),waist(.58,d,0,.506,.65,.044),
    waist(.681,d,0,.507,.651,.043),waist(.746,d,0,.507,.651,.041),
  ]
  const n=fine?15:mid?8:4
  for(let j=1;j<=n;j++){
    const a=j/n*Math.PI*.5,r=Math.sin(a),u=1-Math.cos(a)
    cuts.push(waist(.746+.116*r,d-.116*u,a,
      .507+.009*r+.015*u,.651+.009*r+.009*u,.041-.027*u))
  }
  cuts.push(waist(.862,2.032,Math.PI*.5,.549,.673,.013),
    waist(.858,1.984,Math.PI*.5,.577,.668,.011))
  // Lower flange bridges to the cooling channel. Use a different draw
  // depth in the bend so the corner never doubles back through the wing.
  const sections=cuts.map(({at,lo,hi,inset},i)=>{
    const j=Math.max(0,(i-7)/n),k=Math.max(.056,.112-.054*j)
    const h=(hi-lo)*.118
    return [at(lo-.027,k),at(lo-.014,.034),at(lo-.006,.014),
      at(lo,.009),at(lo+h*.36,.012),at(lo+h,inset),
      at(hi-h*.919,inset),at(hi-h*.391,.007),at(hi,.0045),
      at(hi+.006,.009),at(hi+.012,.017),at(hi+.005,k)]
  })
  const band=(m:Coating,i:number,k:number)=>press(b,m,sections,q,i,k)
  if(mid){
    band(b.ink,0,3)
    band(seal,3,4)
    band(darkLip,4,5)
    band(orbit,5,6)
    band(iron,6,7)
    band(seal,7,8)
    band(b.ink,8,11)
  }else{
    // Omit the constant-profile run beneath the badge and the middle
    // of the straight lamp bed. Keep every station through the corner.
    const stock=sections.filter((_,i)=>i!==1&&i!==5)
      .map(r=>[r[0],r[3],r[5],r[6],r[8],r[11]])
    press(b,b.ink,stock,q,0,1)
    press(b,orbit,stock,q,1,4)
    press(b,b.ink,stock,q,4,5)
  }
  const last=sections.at(-1)!
  // Each moulding has an inside corner at both ends of the glass.
  // Cut the foot of the lip separately, including in the reduced die.
  const cap=mid?[[0,1,11],[1,5,11],[1,2,4],[1,4,5],[2,3,4],[5,6,11],
    [6,7,10],[7,8,9],[7,9,10],[6,10,11]]:[[0,3,5],[0,5,6],[0,6,11],[6,8,11]]
  for(const [i,j,k] of cap)t.face([last[i],last[j],last[k]],seal,[0,0,-1])

  // A single continuous white guide and a separate amber repeater.
  // Neither signal wraps into the body-coloured upper edge of the wing.
  const guide=(turn:boolean)=>{
    const m=turn?gold:fog
    const xs=turn?[.686,.721]:
      fine?[.307,.342,.419,.552,.63,.67]:[.307,.552,.67]
    const rows=xs.map(x=>{
      const k=turn?.0042:.00525
      const y=coupeLamps[1]
      const p=(v:number,z:number):V=>[q*x,y+v*k,d-z]
      return [p(-1.27,.05),p(-1.16,.0051),p(-1,0),
        p(1,0),p(1.15,.004),p(1.34,.05)]
    })
    if(mid){
      press(b,turn?darkLip:fog,rows,q,0,2)
      press(b,turn?gold:prism,rows,q,3,5)
    }else{
      press(b,m,rows.map(a=>[a[0],a[2]]),q)
      press(b,m,rows.map(a=>[a[3],a[5]]),q)
    }
    const uv=t.content().uv
    for(let j=1;j<rows.length;j++){
      const a=rows[j-1],c=rows[j],start=uv.length
      b.rig.skin(turn?0xd68934:0xc5e0e6,[a[2],c[2],c[3],a[3]],[0,0,1],turn?9:diode)
      for(let i=0;i<4;i++){
        const x=xs[j-(i===0||i===3?1:0)]
        uv[start+2*i]=.018+.192*(x-xs[0])/(xs.at(-1)!-xs[0])
      }
    }
    t.face(rows[0],m,[-q,0,0])
    t.face(rows.at(-1)!,m,[q,0,0])
  }
  guide(false)
  guide(true)
  // The guide is held by a single black-anodised bridge drawn from
  // the light bed. The stamped lower arris is visible below the hood.
  // Two short returns close each cassette at its actual mould split.
  const bracket=(x:number,end:number)=>{
    const p=(y:number,w:number):V=>[q*x,y,d-w-.006*end]
    return [p(.6057,.055),p(.604,.014),p(.606,.008),p(.609,.006),
      p(.613,.006),p(.617,.011),p(.625,.033),p(.626,.058)]
  }
  const brow=[bracket(.289,1),bracket(.309,0),bracket(.718,0),bracket(.734,1)]
  if(mid){
    press(b,coal,brow,q,0,2)
    press(b,cast,brow,q,2,3)
    press(b,iron,brow,q,3,5)
    press(b,darkLip,brow,q,5,7)
  }else{
    press(b,darkLip,brow.map(v=>[v[0],v[2],v[4],v[7]]),q)
  }
  t.face(brow[0],seal,[-q,0,0])
  t.face(brow[3],seal,[q,0,0])
  if(!mid){
    for(const [x,y] of [[.462,.557],[.587,.561]]){
      const at=(u:number,v:number,z:number):V=>[q*(x+.02*u),y+.01*v,z]
      const seat=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[at(u,v,2.154),at(u,v,2.186)])
      projectorFace(b,seat.map(r=>r[1]))
      press(b,iron,[...seat,seat[0]],q)
    }
    return
  }
  for(const [x,w] of [[.299,.006],[.678,.005],[.727,.004]]){
    const stay=(y:number,z:number,r:number)=>{
      const p=(u:number,v:number):V=>[q*(x+w*u*r),y,d-z-v]
      return [p(-1,.055),p(-1,.004),p(-.563,0),p(.467,0),p(1,.004),p(1,.055)]
    }
    const stem=[stay(.511,.018,1.19),stay(.581,.0078,1),stay(.608,.0078,1)]
    press(b,coal,stem,-q,0,2)
    press(b,x<.31?cast:darkLip,stem,-q,2,3)
    press(b,seal,stem,-q,3)
  }
  cell(b,q,false)
  cell(b,q,true)
  // Two stepped folds in the outboard aperture channel air toward the
  // brake curtain. Neither carries a lamp, chrome strip or fake lettering.
  for(let j=0;j<2;j++){
    const arc=cuts.slice(7,7+n).map(({at},i)=>{
      const f=i/n,h=.551+.023*j+.002*f*f
      const z=.018-.009*f
      return [at(h-.004,z+.035),at(h-.002,z),at(h+.001,z-.001),at(h+.005,z+.029)]
    })
    press(b,coal,arc,q,0,1)
    press(b,j?darkLip:iron,arc,q,1,2)
    press(b,seal,arc,q,2,3)
    for(const i of [0,arc.length-1])t.face(arc[i],coal,i?[0,0,-1]:[-q,0,0])
  }
}
