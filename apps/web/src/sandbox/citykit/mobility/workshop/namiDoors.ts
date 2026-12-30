import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { rib, type Frame } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { mirror } from '../motor/die'
import { metal } from '../../../port/metalwork'
import { cast, flint } from './marqueShell'
import { coal, nickel } from './shop'
import { namiRails } from './namiPlan'
import { shoulder } from './namiWell'

const posts=namiRails.slice(2).map(r=>r[0])
const pulls=[-.708,.038]
const reveal=.0034,handHeight=.73
const steel=metal.satin(0x898f90)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const fade=(x:number)=>clamp(x)**2*(3-2*clamp(x))
// Meet the rib 8 mm forward of the glazing foot, at the arch toe.
const heel=(z:number)=>.857+(.854-.007*.008/.428-.857)*(z+1.09)/2.16
const bends=(z:number)=>.073*fade((1.09+z)/.103)*fade((-.54-z)/.423)
  -.088*fade((z-.62)/.422)*fade((1.07-z)/.004)
const shadow=(z:number)=>fade((1.09+z)/.247)*fade((1.07-z)/.286)

// The pack skid and the body share the two arch toes. A narrow satin
// return on a dark rocker dies away before it reaches the wheel bead.
// Rise the upper edge gently as it enters the broad rear shoulder.
function plinth(b:Car,s:number){
  const {fine,mid}=b
  const wall=b.track-b.halfTyre-.53*b.r
  const steps=fine?[-1.09,-1.063,-1.019,-.931,-.812,-.621,-.194,.352,.665,.784,.91,1.009,1.054,1.07]:
    mid?[-1.09,-1.031,-.935,-.787,.723,.911,1.024,1.07]:[-1.09,-.834,.783,1.07]
  const rows=steps.map(z=>{
    const k=shadow(z),w=heel(z),h=.205
    const p=(x:number,y:number):V=>[s*(w+(x-w)*k),y,z]
    const runner:V=[s*wall,h,z]
    const base=p(.832,h),edge=p(.923,h+.045),rim=p(.911,.291-.019*z),lip=p(.883,.316-.012*z)
    const end=p(w,b.r)
    if(!mid)return [runner,base,edge,rim,end]
    if(!fine)return [runner,base,p(.909,h+.018),edge,p(.922,h+.053),rim,lip,end]
    return [runner,base,p(.889,h+.005),p(.905,h+.012),p(.917,h+.026),edge,
      p(.923,h+.051),p(.917,h+.054),p(.91,h+.058),rim,lip,
      p(.869,.328-.006*z),end]
  })
  press(b,iron,rows,-s,0,1)
  const ridge=fine?5:mid?3:2,edge=fine?7:mid?4:3
  press(b,cast,rows,-s,1,ridge)
  press(b,mid?steel:flint,rows,-s,ridge,edge)
  press(b,coal,rows,-s,edge)
}

// The face below the shoulder is one convex draw, interrupted by the
// shallow handle pocket and a long descending break above the rocker.
// The lower part of each shut sweeps clear of the wheel. Give the fold
// itself the exact same stations as the fixed wings.
function cut(b:Car,s:number,f:Frame,z:number,depth=0,notch=0){
  const row=rib(f,z),[,,,ledge,crest]=row
  const k=shadow(z),sweep=bends(z)
  const p=(x:number,y:number,recess=0,carry=1):V=>{
    const u=z+sweep*fade((crest-y)/.283),base=heel(u)
    const flat=base+(ledge-base)*(y-b.r)/(crest-b.r)
    return [s*(flat+k*(x-flat)-depth*recess-notch*carry),y,u]
  }
  const side=ledge-.014
  const low=b.r+.042-.018*z,fold=.474-.035*z
  const a:V=[s*heel(z+sweep),b.r,z+sweep]
  const wall=[
    a,p(.862,low),p(.869,low+.009),p(.906,fold-.027),
    p(.922,fold-.007),p(.926,fold),p(.927,fold+.012),
    p(.925,.592),p(side-.001,.67),p(side,.691),p(side,.704,.97),
    p(side,.75,1),p(side+.002,.762),p(side+.004,.783),
    p(ledge-.002,crest-.024),
  ]
  const profile=b.fine?wall:b.mid?[a,wall[1],wall[4],wall[5],wall[7],wall[9],
    wall[10],wall[11],wall[12],wall[14]]:[a,wall[1],wall[5],wall[8]]
  const top=shoulder(b,s,row)
  if(notch)for(const v of top)v[0]-=s*notch
  return profile.concat(top)
}

function leaf(b:Car,s:number,f:Frame){
  const {mid,fine}=b
  const draw=(rows:V[][])=>{
    const breakAt=fine?5:mid?3:2,crest=fine?15:mid?10:4
    const fold=crest+(fine?3:mid?2:1)
    press(b,b.ink,rows,-s,0,breakAt)
    press(b,b.ink,rows,-s,breakAt,crest)
    press(b,b.ink,rows,-s,crest,fold)
    press(b,b.ink,rows,-s,fold)
  }
  for(const [i,z] of pulls.entries()){
    const a=posts[i]+reveal,c=posts[i+1]-reveal
    const pocket=fine?[[-.126,0],[-.106,.011],[-.094,.023],
      [.083,.023],[.099,.009],[.119,0]]:
      mid?[[-.129,0],[-.094,.017],[.09,.017],[.121,0]]:[]
    const rows=[cut(b,s,f,a),...pocket.map(([u,d])=>cut(b,s,f,z+u,d))]
    if(fine||!mid)rows.push(cut(b,s,f,(z+c)*.5))
    if(i===1){
      if(fine)rows.push(cut(b,s,f,.731))
      if(mid)rows.push(cut(b,s,f,.858))
      rows.push(cut(b,s,f,.962))
    }
    rows.push(cut(b,s,f,c))
    draw(rows)
    if(mid)pull(b,s,f,z)
  }
  for(const [i,z] of posts.entries()){
    const gap=(u:number,d:number)=>cut(b,s,f,z+u,0,d)
    const a=gap(-reveal,0),c=gap(reveal,0)
    press(b,seal,fine?[a,gap(0,.0033),c]:[a,c],-s)
    if(i===0)draw([cut(b,s,f,-1.09),...(mid?[cut(b,s,f,-1.041)]:[]),a])
    if(i===2)draw([c,cut(b,s,f,1.07)])
  }
}

// An inset paddle returns into the front pivot. The dark crescent below
// it admits a fingertip. The satin edge is only on the moving casting.
function pull(b:Car,s:number,f:Frame,z:number){
  const {fine}=b
  const span=fine?[[-.109,.47],[-.104,.78],[-.093,1],[-.059,1],[.049,1],[.084,.985],[.096,.733],[.1,.435]]:
    [[-.108,.52],[-.09,1],[.085,1],[.099,.51]]
  const x=(u:number)=>rib(f,u)[3]-.014
  const rows=span.map(([a,k])=>{
    const u=z+a
    const p=(d:number,v:number):V=>[s*(x(u)+d),handHeight+v*k,u]
    const start=p(-.025,-.024)
    if(!fine)return [start,p(-.008,-.023),p(.003,-.008),p(.004,.011),p(-.021,.017)]
    return [start,p(-.013,-.026),p(-.008,-.023),p(-.009,-.014),
      p(.002,-.011),p(.005,-.007),p(.005,.009),p(.001,.013),p(-.003,.016),p(-.025,.018)]
  })
  const low=fine?4:2,high=fine?7:3
  press(b,coal,rows,-s,0,low)
  press(b,b.ink,rows,-s,low,high)
  if(fine)press(b,nickel,rows,-s,high,high+1)
  press(b,seal,rows,-s,fine?high+1:high)
  for(const j of [0,rows.length-1]){
    const r=rows[j],a:V=[r[0][0],handHeight,r[0][2]]
    for(let k=1;k<r.length;k++)b.t.face([a,r[k-1],r[k]],cast,[0,0,j?1:-1])
  }
  if(!fine)return
  const at=z+.063
  b.t.box(seal,[s*(x(at)+.004),handHeight+.001,at],[.004,.016,.004])
  if(z>0)b.t.box(iron,[s*(x(z-.067)+.004),handHeight+.001,z-.067],[.004,.008,.023],.001)
}

// Narrow folded scraper at the glazing bed. Use the door jambs as real
// interruption points so the lower seal cannot span a moving leaf.
function belt(b:Car,s:number,f:Frame){
  const {mid,fine}=b
  const spans=mid?[
    [-1.707,-1.51,-1.09,posts[0]-reveal],
    [posts[0]+reveal,-.63,posts[1]-reveal],
    [posts[1]+reveal,.317,.812,posts[2]-reveal],
  ]:[[-1.707,posts[0],posts[1],posts[2]]]
  for(const span of spans){
    const rows=span.map(z=>{
      const [,,,,,x,y]=rib(f,z)
      const p=(d:number,h:number):V=>[s*(x+d),y+h,z]
      if(!fine)return [p(.037,-.014),p(.026,.004),p(.012,.009),p(-.023,.005),p(-.029,-.022)]
      return [p(.037,-.014),p(.033,-.002),p(.027,.004),p(.019,.006),
        p(.013,.011),p(.008,.012),p(.001,.006),p(-.021,.004),p(-.029,-.022)]
    })
    const lip=fine?2:1
    press(b,coal,rows,-s,0,lip)
    press(b,fine?flint:cast,rows,-s,lip,lip+1)
    press(b,seal,rows,-s,lip+1)
  }
}

// Mount the breakaway mirror on the door skin beneath the moving pane.
// Both stems end on the actual swept shoulder, behind the screen foot.
function shoe(b:Car,s:number){
  const root:V=[s*.834,.947,.802]
  b.t.beam(iron,[s*.86,.876,.844],root,.047,.068,b.mid?.008:0)
  if(b.mid){
    b.t.beam(seal,[s*.861,.891,.862],[s*.854,.897,.767],.042,.032,.006)
    if(b.fine)b.t.beam(flint,[s*.872,.895,.837],[s*.855,.927,.804],.006,.024)
  }
  mirror(b,s,root,.102)
}

export function namiDoors(b:Car,s:number,f:Frame){
  plinth(b,s)
  leaf(b,s,f)
  belt(b,s,f)
  shoe(b,s)
}
