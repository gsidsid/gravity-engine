import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { rib } from '../motor/monocoque'
import { sheet } from '../motor/die'
import { type Body, cast, flint, orbit } from './marqueShell'
import { coal } from './shop'

// The upper pressure shell is stamped once, from hinge to screen.
// Its folded edge follows the window chords. Only the crown passes
// continuously over the hinges. Do not force a straight gap between
// a separately moulded glass cap and the upper corners of the screen.
// [station, crown, height over glazing, inward draw at shoulder, detail]
const loft=[
  [-1.326,1.473,.034,.034,0],
  [-1.241,1.509,.039,.029,2],
  [-1.108,1.563,.04,.025,2],
  [-.991,1.604,.033,.033,0],
  [-.819,1.649,.046,.024,1],
  [-.534,1.687,.05,.024,2],
  [-.221,1.704,.04,.033,0],
  [.108,1.699,.04,.024,2],
  [.374,1.681,.036,.025,1],
  [.537,1.655,.028,.036,0],
  [.694,1.612,.033,.026,2],
  [.812,1.568,.035,.03,2],
  [.878,1.537,.029,.037,0],
]

export function namiYoke(b:Car,s:number,body:Body){
  const {fine,mid,t}=b,{posts}=body
  const rows:V[][]=[]
  const datum:V[]=[]
  let segment=1
  for(const [z,h,lip,draw,lod] of loft){
    if(lod>(fine?2:mid?1:0))continue
    if(z>posts[segment][1])segment++
    const a=posts[segment-1],c=posts[segment]
    const f=(z-a[1])/(c[1]-a[1])
    const w=a[2]+(c[2]-a[2])*f,y=a[3]+(c[3]-a[3])*f
    const p=(x:number,v:number):V=>[s*x,v,z]
    const crown=w-draw,foot=p(w,y)
    datum.push(p(0,y))
    const panel=p(crown-.072,h-(h-y-lip)*.48)
    if(!mid)rows.push([foot,p(w+.002,y+.016),p(crown,y+lip),panel,p(w*.58,h-.007),p(0,h)])
    else if(!fine)rows.push([foot,p(w+.002,y+.013),p(w-.004,y+.02),p(crown,y+lip),
      p(crown-.038,y+lip+.014),p(crown-.052,y+lip+.014),p(w*.58,h-.006),p(0,h)])
    else rows.push([foot,p(w+.003,y+.008),p(w+.003,y+.014),p(w-.002,y+.019),
      p(w-.009,y+.021),p(crown,y+lip),p(crown-.014,y+lip+.007),p(crown-.036,y+lip+.013),
      p(crown-.041,y+lip+.012),p(crown-.044,y+lip+.009),p(crown-.05,y+lip+.009),
      p(crown-.053,y+lip+.013),p(crown-.063,y+lip+.016),p(w*.784,h-(h-y-lip-.016)*.39),
      p(w*.516,h-(h-y-lip-.016)*.113),p(w*.255,h-.001),p(0,h)])
  }
  const reveal=fine?3:mid?2:1,shoulder=fine?5:mid?3:2,joint=fine?7:mid?4:3
  press(b,seal,rows,-s,0,reveal)
  press(b,mid?flint:cast,rows,-s,reveal,shoulder)
  press(b,b.ink,rows,-s,shoulder,joint)
  if(mid)press(b,coal,rows,-s,joint,fine?12:5)
  press(b,orbit,rows,-s,fine?12:mid?5:3)
  for(let j=1;j<rows.length;j++)
    sheet(b,coal,rows[j-1][0],rows[j][0],datum[j],datum[j-1],[0,-1,0])
  for(const j of [0,rows.length-1]){
    const row=rows[j],normal:V=[0,0,j?1:-1]
    for(let i=1;i<row.length;i++)t.face([datum[j],row[i-1],row[i]],iron,normal)
    jamb(b,s,j?1:-1,body)
  }
}

// The cast shoe is wider at the scuttle. The rubber on the glass side
// sits proud of the pressure sleeve by 3 mm. Continue the outside hem
// into the roof, stopping the satin witness inside the rolled lip.
function jamb(b:Car,s:number,q:number,body:Body){
  const {mid,fine}=b
  const [toe,head,high,top]=body.posts[q>0?body.posts.length-1:0]
  const [,,,,,low,land]=rib(body.frame,toe)
  const a=Math.abs(head-toe),d=top-land+.011,l=Math.hypot(a,d)
  const span=fine?[[0,.73],[.024,.973],[.067,1],[.223,.928],[.727,.887],[.94,.876],[.986,.775],[1.017,.493]]:
    mid?[[0,.77],[.059,1],[.933,.884],[1.016,.5]]:[[0,.9],[.956,.866],[1.014,.51]]
  const rows=span.map(([u,k])=>{
    const x=low+(high-low)*u,y=land-.011+d*u,z=toe+(head-toe)*u
    const p=(v:number,h:number):V=>[s*(x+k*v),y+k*h*a/l,z+q*k*h*d/l]
    const start=p(-.051,-.019)
    if(!mid)return [start,p(-.045,.028),p(-.013,.035),p(.016,.011),p(.009,-.036),start]
    if(!fine)return [start,p(-.048,.025),p(-.037,.034),p(-.013,.037),
      p(.012,.021),p(.019,.008),p(.01,-.033),start]
    return [start,p(-.052,.009),p(-.049,.025),p(-.042,.034),p(-.035,.036),
      p(-.03,.036),p(-.028,.033),p(-.021,.035),p(-.009,.034),p(.004,.029),
      p(.014,.021),p(.019,.011),p(.019,.003),p(.015,-.026),p(.011,-.034),start]
  })
  const hand=-s*q,foot=fine?3:mid?2:1
  press(b,seal,rows,hand,0,foot)
  press(b,mid?flint:cast,rows,hand,foot,fine?6:foot+1)
  press(b,b.ink,rows,hand,fine?6:foot+1,fine?11:mid?5:3)
  press(b,coal,rows,hand,fine?11:mid?5:3)
  for(const j of [0,rows.length-1]){
    const row=rows[j],t=j?1:-1
    const u=span[j][0]
    const c:V=[s*(low+(high-low)*u-.016*span[j][1]),land-.011+d*u,toe+(head-toe)*u]
    for(let i=1;i<row.length;i++)b.t.face([c,row[i-1],row[i]],cast,[0,t*d/l,-q*t*a/l])
  }
}
