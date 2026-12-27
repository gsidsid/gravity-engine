import { type V, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, dark, gun, nickel, rivet, side, steel, type XY } from '../mobility/machining.ts'
import { journal } from './tooling.ts'
import { ferric, stain } from './repairWear.ts'

// A solid shop tyre with a small interrupted centre rib or a broad low-
// pressure tyre with splayed tread and a bead-lock ring. Hub height and
// rolling diameter are identical across both levels of detail.
export function cartWheel(a:Yard,x:number,z:number,r:number,width:number) {
  const {g,fine,m,dust}=a
  const p:V=[x,r,z], b=side(Math.sign(x)), n=fine?(dust?40:32):12
  const contour=(section:XY[])=>section.map(([s,t]):XY=>[width*s,r*t])
  const steps:XY[]=dust?
    [[-1,.655],[-1,.778],[-.902,.912],[-.674,.979],[-.544,1],[-.461,1],
      [-.39,.964],[.4,.964],[.45,1],[.544,1],[.688,.981],[.852,.939],[.973,.852],[1,.738],[1,.655]]:
    [[-1,.617],[-1,.868],[-.962,.929],[-.817,.976],[-.76,1],[-.607,1],[-.583,.967],
      [.553,.967],[.617,1],[.757,1],[.906,.978],[1,.902],[1,.617]]
  const simple:XY[]=[[-1,.624],[-1,.86],[-.657,1],[.657,1],[1,.86],[1,.624]]
  g.turn(dark,p,contour(fine?steps:simple),n,b)
  g.turn(fine?nickel:cast,p,contour([[-.977,.509],[-.974,.677],[-.743,.69],
    [.817,.693],[1.003,.671],[1.003,.601],[.707,.601],[.531,.487],[-.977,.509]]),n,b)
  g.band(cast,p,-1.41*width,1.02*width,.321*r,0,fine?.002:0,fine?20:8,b)
  const count=dust?7:5
  for(let i=0;i<count;i++){
    const q=clock(b,tau*i/count)
    const start=at(p,q,.261*r,0,.406*width),end=at(p,q,.545*r,.124*r,-.136*width)
    g.beam(dust?m.trim:gun,start,end,r*.147,.73*width,fine?.002:0)
    if(!fine)continue
    g.beam(steel,at(start,q,0,0,.09*width),at(end,q,0,0,.13*width),r*.072,.881*width,.002)
    rivet(a,at(p,q,.636*r,0,1.001*width),q,.004)
  }
  journal(a,at(p,b,0,0,width),b,.211*r)
  if(!fine)return
  g.band(gun,p,width*.873,width*1.046,r*.745,r*.671,.0014,n,b)
  g.band(charcoal,p,width*.913,width*1.018,r*(dust?.804:.87),r*(dust?.773:.832),.001,n,b)
  for(let i=0;i<(dust?14:5);i++){
    const q=clock(b,(i+.38)*tau/(dust?14:5))
    const v=at(p,q,.712*r,0,1.046*width)
    g.band(i===3?ferric:steel,v,-.002,.004,dust?.007:.005,0,.0004,6,b)
  }
  const grooves=dust?24:19
  for(let i=0;i<grooves;i++){
    const q=clock(b,(i+.4)*tau/grooves)
    const stock=i%11===1?stain:i%3?charcoal:metal.elastic(0x191a1a)
    for(const s of [-1,1]){
      const start=at(p,q,.977*r,.024*r,s*.623*width)
      const end=at(p,q,.983*r,-.036*r,-s*.014*width)
      g.beam(stock,start,end,r*.018,r*.058,.00065)
    }
  }
  const v=clock(b,-.447),c=at(p,v,.564*r,0,.444*width)
  g.pipe(brass,c,at(c,v,0,0,.684*width),.005,8)
  g.band(steel,c,.493*width,.701*width,.007,0,.001,8,v)
}
