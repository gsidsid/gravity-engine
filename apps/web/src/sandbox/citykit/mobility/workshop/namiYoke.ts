import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { press } from '../motor/pressingDie'
import { rib } from '../motor/monocoque'
import { mix, sheet } from '../motor/die'
import { type Body, cast, flint, orbit } from './marqueShell'
import { coal } from './shop'

// Hold the central roof nearly level, with a short bevel above the
// hatch and a longer, shallower turn over the windscreen. The drain
// and the folded cant rail follow the actual heads of the four bays.
// [station, crown, height over glazing, inward draw at shoulder, detail]
const loft=[
  [-1.479,1.377,.029,.041,0],
  [-1.407,1.397,.033,.043,2],
  [-1.345,1.410,.037,.046,0],
  [-1.141,1.432,.040,.045,1],
  [-.823,1.445,.036,.041,0],
  [-.529,1.450,.037,.038,2],
  [-.258,1.451,.036,.037,0],
  [.014,1.445,.037,.037,1],
  [.151,1.435,.034,.041,2],
  [.242,1.421,.031,.044,2],
  [.291,1.407,.029,.045,0],
]

// The last cheek is a continuation of the painted wing. The upper
// hem runs into the roof and its lower end splays over the wheel.
// A short black return closes the inside of the fixed quarter.
export function namiSail(b:Car,s:number,[a,c,d,e]:[V,V,V,V],body:Body){
  const spring=(b.axles[0]-body.frame.arch-body.frame.welt-e[2])/(d[2]-e[2])
  const us=b.fine?[0,.098,spring,.512,.756,.893,.951,.978,1]:
    b.mid?[0,spring,.736,.928,1]:[0,spring,.784,1]
  const rows=us.map(u=>{
    const top=mix(a,c,u),z=e[2]+(d[2]-e[2])*u
    const [,,,,,x,h]=rib(body.frame,z)
    const foot:V=[s*x,h-.011,z]
    const load=4*u*(1-u)
    const at=(v:number,w:number):V=>{
      const [x,y,z]=mix(top,foot,v)
      return [x+s*load*w,y,z]
    }
    return b.fine?[top,at(.058,.003),at(.338,.012),at(.618,.017),at(.823,.013),
      at(.937,.005),at(.972,.002),foot]:[top,at(.66,.016),foot]
  })
  // A pressed highlight beside the aperture stops at the frit. The
  // edge touching the rear wing is uninterrupted body colour.
  const cut=b.fine?6:3
  press(b,b.ink,rows.slice(0,cut+1),s)
  if(b.mid)press(b,coal,rows.slice(cut),s)
  const rear=([x,y,z]:V):V=>[x-s*.021,y,z]
  sheet(b,coal,rear(a),rear(c),rear(d),rear(e),[-s,0,0])
  sheet(b,seal,c,d,rear(d),rear(c),[0,0,1])
  sheet(b,seal,a,e,rear(e),rear(a),[0,0,-1])
  if(b.mid){
    sheet(b,coal,a,c,rear(c),rear(a),[0,1,0])
    sheet(b,coal,d,e,rear(e),rear(d),[0,-1,0])
  }
}

// The two black pillar caps tuck under the cant rail, then flare
// over the belt scraper. A folded centre joint picks up the door gap.
export function namiPost(b:Car,s:number,head:V,foot:V){
  const {fine}=b
  const courses=fine?[[0,.027,.001],[.031,.028,.009],[.091,.029,.012],
    [.763,.03,.014],[.901,.031,.016],[.952,.032,.018],[.974,.032,.014]]:
    [[0,.027,.001],[.075,.03,.009],[.966,.032,.015]]
  const rows=courses.map(([u,w,d])=>{
    const [x,y,z]=mix(head,foot,u)
    const p=(h:number,t:number):V=>[x+s*h,y,z+w*t]
    const inner=p(-.014,-1)
    if(!fine)return [inner,p(d-.003,-1),p(d,-.79),p(d,.79),p(d-.003,1),p(-.014,1),inner]
    return [inner,p(d-.004,-1),p(d-.001,-.949),p(d,-.88),
      p(d,-.104),p(d-.002,-.062),p(d-.002,.062),p(d,.104),
      p(d,.88),p(d-.001,.949),p(d-.004,1),p(-.014,1),inner]
  })
  if(!fine)press(b,coal,rows,-s)
  else{
    press(b,coal,rows,-s,0,2)
    press(b,orbit,rows,-s,2,4)
    press(b,seal,rows,-s,4,7)
    press(b,orbit,rows,-s,7,9)
    press(b,coal,rows,-s,9)
  }
  for(const j of [0,rows.length-1]){
    const row=rows[j],a=row[0],root:V=[a[0]+s*.005,a[1],.5*(a[2]+row.at(-2)![2])]
    for(let k=1;k<row.length;k++)b.t.face([root,row[k-1],row[k]],coal,[0,j?-1:1,0])
  }
}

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
    else rows.push([foot,p(w+.002,y+.009),p(w-.002,y+.014),
      p(w-.008,y+.017),p(w-.015,y+.019),p(crown,y+lip),p(crown-.049,y+lip+.012),
      p(crown-.055,y+lip+.009),p(crown-.063,y+lip+.009),
      p(crown-.069,y+lip+.014),p(w*.717,h-(h-y-lip-.014)*.54),
      p(w*.476,h-(h-y-lip-.014)*.189),p(w*.223,h-.001),p(0,h)])
  }
  const reveal=mid?2:1,shoulder=fine?4:mid?2:1,joint=fine?6:mid?4:3
  press(b,seal,rows,-s,0,reveal)
  if(fine)press(b,flint,rows,-s,reveal,shoulder)
  press(b,b.ink,rows,-s,shoulder,joint)
  if(mid)press(b,coal,rows,-s,joint,fine?9:5)
  press(b,orbit,rows,-s,fine?9:mid?5:3)
  for(let j=1;j<rows.length;j++)
    sheet(b,coal,rows[j-1][0],rows[j][0],datum[j],datum[j-1],[0,-1,0])
  for(const j of [0,rows.length-1]){
    const row=rows[j],normal:V=[0,0,j?1:-1]
    // Close the cant rail directly under the drain. A fan aimed
    // across the whole roof would double back inside the groove.
    const root:V=[row[0][0]-.093*s,datum[j][1],row[0][2]]
    for(let i=1;i<row.length;i++)t.face([root,row[i-1],row[i]],iron,normal)
    t.face([root,row[row.length-1],datum[j]],iron,normal)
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
  const span=fine?[[-.012,.558],[.031,.876],[.091,.969],[.223,.921],
    [.855,.826],[.941,.773],[.981,.652],[1,.487],[1.013,.298]]:
    mid?[[-.01,.621],[.075,.959],[.93,.814],[1.013,.32]]:
    [[0,.9],[.956,.866],[1.014,.51]]
  const rows=span.map(([u,k])=>{
    const x=low+(high-low)*u,y=land-.011+d*u,z=toe+(head-toe)*u
    const p=(v:number,h:number):V=>[s*(x+k*v),y+k*h*a/l,z+q*k*h*d/l]
    const start=p(-.051,-.019)
    if(!mid)return [start,p(-.045,.028),p(-.013,.035),p(.016,.011),p(.009,-.036),start]
    if(!fine)return [start,p(-.048,.025),p(-.037,.034),p(-.013,.037),
      p(.012,.021),p(.019,.008),p(.01,-.033),start]
    return [start,p(-.049,.025),p(-.042,.034),p(-.035,.036),
      p(-.028,.033),p(-.009,.034),p(.004,.029),
      p(.014,.021),p(.019,.011),p(.015,-.026),p(.011,-.034),start]
  })
  const hand=-s*q,foot=mid?2:1
  press(b,seal,rows,hand,0,foot)
  press(b,mid?flint:cast,rows,hand,foot,fine?4:foot+1)
  press(b,b.ink,rows,hand,fine?4:foot+1,fine?8:mid?5:3)
  press(b,coal,rows,hand,fine?8:mid?5:3)
  for(const j of [0,rows.length-1]){
    const row=rows[j],t=j?1:-1
    const u=span[j][0]
    const c:V=[s*(low+(high-low)*u-.016*span[j][1]),land-.011+d*u,toe+(head-toe)*u]
    for(let i=1;i<row.length;i++)b.t.face([c,row[i-1],row[i]],cast,[0,t*d/l,-q*t*a/l])
  }
}
