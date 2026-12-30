import { type Car, seal, iron } from '../../../urban/fleet/schedule'
import type { V } from '../../../vessel/geometry'
import { rib, type Frame } from '../motor/monocoque'
import { press } from '../motor/pressingDie'
import { namiMirror } from './namiMirror'
import { metal } from '../../../port/metalwork'
import { cast, flint } from './marqueShell'
import { coal, nickel } from './shop'
import { namiRails } from './namiPlan'
import { shoulder } from './namiWell'

const posts=namiRails.slice(2).map(r=>r[0])
const pulls=[-.708,.038]
const reveal=.0024,handHeight=.73
const steel=metal.satin(0x898f90)
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const fade=(x:number)=>clamp(x)**2*(3-2*clamp(x))
// Meet the rib 8 mm forward of the glazing foot, at the arch toe.
const heel=(z:number)=>.857+(.854-.007*.008/.428-.857)*(z+1.09)/2.16
const bends=(z:number)=>.073*fade((1.09+z)/.103)*fade((-.54-z)/.423)
  -.088*fade((z-.62)/.422)*fade((1.07-z)/.004)
const shadow=(z:number)=>fade((1.09+z)/.247)*fade((1.07-z)/.286)
const rearHeel=posts[0]+bends(posts[0]),frontHeel=posts[2]+bends(posts[2])
const faceWidth=(f:Frame,y:number,z:number)=>rib(f,z)[3]-.014
  +.005*clamp((y-.738)/.045)**2+.0004*clamp((.684-y)/.017)**2

// The dark rocker rises out of a 36 mm stone guard at each arch toe.
// The painted return wraps over the ends and continues up into the
// lower door fold. Both skins meet on the heel of the moving door.
function plinth(b:Car,s:number){
  const {fine,mid}=b
  const wall=b.track-b.halfTyre-.53*b.r
  const steps=fine?[-1.09,-1.063,-1.019,-.958,rearHeel,-.851,-.812,-.621,-.194,.352,.665,.784,.835,.89,.933,frontHeel,1.018,1.054,1.07]:
    mid?[-1.09,-1.031,rearHeel,-.787,.723,.911,frontHeel,1.07]:[-1.09,-.834,.783,1.07]
  const rows=steps.map(z=>{
    const k=shadow(z),w=heel(z),h=.205-.012*k
    const p=(x:number,y:number):V=>[s*(w+(x-w)*k),y,z]
    const runner:V=[s*wall,h,z]
    const base=p(.832,h),edge=p(.923,h+.022+.009*k)
    const seam=h+.036+k*(.077-.024*z)
    const rim=p(.906,seam),lip=p(.879,seam+.008)
    const end=p(w,b.r)
    if(!mid)return [runner,base,edge,rim,end]
    const hem=p(w-.001,b.r-.0038)
    if(!fine)return [runner,base,p(.91,h+.012),edge,p(.925,edge[1]+.006),rim,lip,hem,end]
    return [runner,base,p(.889,h+.004),p(.905,h+.008),p(.917,h+.016),edge,
      p(.926,edge[1]+.003),p(.923,edge[1]+.006),p(.914,edge[1]+.008),rim,lip,
      p(.865,.5*(hem[1]+lip[1])),hem,end]
  })
  press(b,iron,rows,-s,0,1)
  const ridge=fine?5:mid?3:2,edge=fine?7:mid?4:3,land=fine?9:mid?5:3
  press(b,cast,rows,-s,1,ridge)
  press(b,mid?steel:flint,rows,-s,ridge,edge)
  if(mid)press(b,coal,rows,-s,edge,land)
  if(!mid)return press(b,b.ink,rows,-s,land)
  // Fold the hem into a continuous lower shut between the two feet.
  // Only the moving leaves have a seal here. The fixed wing wraps
  // around each wheel opening uninterrupted.
  const fold=rows[0].length-2
  const rear=steps.indexOf(rearHeel),front=steps.indexOf(frontHeel)
  press(b,b.ink,rows,-s,land,fold)
  press(b,b.ink,rows.slice(0,rear+1),-s,fold)
  press(b,seal,rows.slice(rear,front+1),-s,fold)
  press(b,b.ink,rows.slice(front),-s,fold)
}

// The face below the shoulder is one convex draw, interrupted by the
// shallow handle pocket and a long descending break above the rocker.
// The lower part of each shut sweeps clear of the wheel. Give the fold
// itself the exact same stations as the fixed wings.
function cut(b:Car,s:number,f:Frame,z:number,pocket?:number,notch=0){
  const row=rib(f,z),[,,,ledge,crest]=row
  const sweep=bends(z)
  const hinge=.599-.058*fade((z-.616)/.326)
  // Both edges of a vertical shut turn into the sill. The corners of
  // the two moving leaves split around the centre post.
  const j=posts.findIndex(a=>Math.abs(a-z)<reveal+.00001)
  const edge=j<0?0:(z-posts[j])/reveal
  const curl=!b.fine||j<0?0:j===0?.004*(edge+1):j===2?.004*(edge-1):.006*edge
  const p=(x:number,y:number):V=>{
    const round=1-Math.sqrt(1-clamp(1-(y-b.r)/.01)**2)
    const u=z+sweep*fade((crest-y)/(crest-hinge))+curl*round
    const base=heel(u),k=shadow(u)
    const flat=base+(ledge-base)*(y-b.r)/(crest-b.r)
    if(b.fine&&y>=.667&&y<=.783)x=faceWidth(f,y,u)
    // The middle-distance skin has one simplified finger recess.
    // The near pressing receives a separate die with rolled ends.
    let depth=0
    if(pocket!==undefined){
      const dz=u-pocket+.005
      const across=Math.max(0,Math.abs(dz)-.062)/.068
      const high=(y-.723+.022*dz)/.043
      depth=.018*fade((1-across*across-high*high)/.82)
    }
    return [s*(flat+k*(x-flat)-depth),y,u]
  }
  const side=ledge-.014
  const low=b.r+.042-.018*z,fold=.497-.041*z
  // Hold the shut vertical through both hinge pads on every drawing.
  // Its softer upper turn starts well above the last hinge.
  const foot=z+sweep+curl
  const a:V=[s*heel(foot),b.r,foot]
  const wall=[
    a,p(.862,low),p(.871,low+.012),p(.908,fold-.039),
    p(.922,fold-.012),p(.925,fold),p(.925,fold+.012),
    p(side+.003,hinge),p(side+.0004,.667),p(side,.683),p(side,.705),
    p(side,.744),p(side+.002,.764),p(side+.005,.783),
    p(ledge-.002,crest-.024),
  ]
  const toe=(v:number)=>p(heel(foot)+(.862-heel(foot))*v/(low-b.r),b.r+v)
  const profile=b.fine?[a,toe(.0021),toe(.0072),...wall.slice(1,10),
    p(side,.692),wall[10],p(side,.725),wall[11],p(side+.001,.756),...wall.slice(12)]:
    b.mid?[a,wall[1],wall[4],wall[5],wall[7],wall[9],
    wall[10],wall[11],wall[12],wall[14]]:[a,wall[1],wall[5],wall[7],wall[8]]
  const outline=profile.concat(shoulder(b,s,row))
  if(!notch)return outline
  // At the rolled shoulder the recess goes down into the panel. On
  // the vertical door face it goes inboard. Both lips meet the seal.
  return outline.map((v,i):V=>{
    if(i===0||i===outline.length-1)return v
    const a=outline[i-1],c=outline[i+1],dx=c[0]-a[0],dy=c[1]-a[1]
    const d=notch*s/Math.hypot(dx,dy)
    return [v[0]-dy*d,v[1]+dx*d,v[2]]
  })
}

// The long runs and semicircular ends share one continuous bead. The
// outer ring is the actual opening left in the press, including its
// sweep towards the back wheel. Fit the tool to the paddle in world
// coordinates so it stays centred even on the shorter rear leaf.
function fingerCup(b:Car,s:number,f:Frame,opening:V[][],handle:number){
  const low=10,high=18
  const end=opening.at(-1)!
  const border=[
    ...opening.map(r=>r[low]),...end.slice(low+1,high),
    ...opening.map(r=>r[high]).reverse(),...opening[0].slice(low+1,high).reverse(),
  ]
  const z0=handle-.005,y0=.725
  const section=(y:number,z:number,d:number):V=>[s*(faceWidth(f,y,z)-d),y,z]
  const tool=border.map(([,y,z])=>{
    const a=z0+Math.max(-.077,Math.min(.077,z-z0))
    const r=Math.hypot(y-y0,z-a)
    return (v:number,d:number)=>section(y0+v*(y-y0)/r,a+v*(z-a)/r,d)
  })
  const rows=[border]
  for(const [r,d] of [[.048,0],[.043,.0006],[.039,.0028],
    [.031,.013],[.026,.018],[.021,.0208],[.015,.0215]])
    rows.push(tool.map(point=>point(r,d)))
  for(const row of rows)row.push(row[0])
  press(b,b.ink,rows,s)
  const base=section(y0,z0,.0215),bed=rows.at(-1)!
  for(let j=1;j<bed.length;j++)b.t.face([base,bed[j-1],bed[j]],b.ink,[s,0,0])
}

// Tangency at the opening belongs to the whole door. Give the shared
// perimeter and the undrawn outer bead the same surface derivative,
// even where the arc and the straight strips are sampled differently.
function tangent(b:Car,s:number,f:Frame,start:number,z0:number){
  const {pos,norm}=b.t
  for(let i=start;i<pos.length;i+=3){
    const y=pos[i+1],z=pos[i+2],u=Math.abs(z-z0)
    if(y<.66699||y>.78301||u>.181)continue
    if(Math.hypot(Math.max(0,u-.077),y-.725)<.0479)continue
    const dy=.01*clamp((y-.738)/.045)/.045-.0008*clamp((.684-y)/.017)/.017
    const dz=(rib(f,z+.012)[3]-rib(f,z-.012)[3])/.024
    const length=Math.hypot(1,dy,dz)
    norm[i]=s/length
    norm[i+1]=-dy/length
    norm[i+2]=-dz/length
  }
}

function leaf(b:Car,s:number,f:Frame){
  const {mid,fine}=b
  const draw=(rows:V[][],handle?:number,last=0)=>{
    const crest=fine?20:mid?10:5
    const fold=crest+(fine?3:mid?2:1)
    if(handle===undefined)press(b,b.ink,rows,-s,0,crest)
    else{
      const first=b.t.pos.length
      press(b,b.ink,rows,-s,0,10)
      press(b,b.ink,rows,-s,18,crest)
      press(b,b.ink,rows.slice(0,2),-s,10,18)
      press(b,b.ink,rows.slice(last),-s,10,18)
      fingerCup(b,s,f,rows.slice(1,last+1),handle)
      tangent(b,s,f,first,handle-.005)
    }
    press(b,b.ink,rows,-s,crest,fold)
    press(b,b.ink,rows,-s,fold)
  }
  for(const [i,z] of pulls.entries()){
    const a=posts[i]+reveal,c=posts[i+1]-reveal
    const pocket=fine?[-.184,-.16,-.137,-.113,-.092,-.062,.041,.068,.089,.112,.137,.155]:
      mid?[-.136,-.094,.088,.129]:[]
    const rows=[cut(b,s,f,a),...pocket.map(u=>cut(b,s,f,z+u,fine?undefined:z))]
    if(fine||!mid)rows.push(cut(b,s,f,(z+c)*.5))
    if(i===1){
      if(fine)rows.push(cut(b,s,f,.708),cut(b,s,f,.799))
      if(mid)rows.push(cut(b,s,f,.858))
      rows.push(cut(b,s,f,.962))
    }
    rows.push(cut(b,s,f,c))
    draw(rows,fine?z:undefined,pocket.length)
    if(mid)pull(b,s,f,z)
  }
  for(const [i,z] of posts.entries()){
    const gap=(u:number,d:number)=>cut(b,s,f,z+u,undefined,d)
    const a=gap(-reveal,0),c=gap(reveal,0)
    press(b,seal,fine?[a,gap(-.00126,.0025),gap(.00126,.0025),c]:[a,c],-s)
    if(i===0){
      const stations=fine?[-1.09,-1.071,-1.044,-1.02,-.998]:mid?[-1.09,-1.041]:[-1.09]
      draw([...stations.map(u=>cut(b,s,f,u)),a])
    }
    if(i===2){
      const stations=fine?[1.0668,1.068,1.0693,1.07]:[1.07]
      draw([c,...stations.map(u=>cut(b,s,f,u))])
    }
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
    [namiRails[1][0],-1.51,-1.09,posts[0]-reveal],
    [posts[0]+reveal,-.63,posts[1]-reveal],
    [posts[1]+reveal,.317,.812,posts[2]-reveal],
  ]:[[namiRails[1][0],posts[0],posts[1],posts[2]]]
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

export function namiDoors(b:Car,s:number,f:Frame){
  plinth(b,s)
  leaf(b,s,f)
  belt(b,s,f)
  namiMirror(b,s)
}
