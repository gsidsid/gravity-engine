// Floor contacts and pipe fittings for the mobile cycle repair stands.
import { type V, type Axes, type Coating, tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard, pair } from '../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, gun, nickel, steel, top } from '../mobility/machining.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { shoe } from './tooling.ts'

export const ferric=metal.grit(0x744130)
export const stain=metal.grit(0x4b4137)
export const tallow=metal.elastic(0x393630)

// Preserve the gap under the nut and the narrow screw even at distance.
// One spun profile at distance replaces the separate pad, cup and locknut.
export function jackFoot(a:Yard,x:number,z:number,h:number,r:number) {
  if(a.fine) {
    shoe(a,x,z,h,r)
    const p:V=[x,0,z]
    a.g.band(stain,p,.014,.019,r*.946,r*.814,.001,14,top)
    for(const s of pair) a.g.band(gun,p,h-.007+s*.004,h-.0048+s*.004,.332*r,.281*r,0,12,top)
    return
  }
  a.g.turn(charcoal,[x,0,z],[[0,0],[0,r],[.018,r],[.031,r*.49],
    [.034,r*.377],[h,.377*r],[h,0]],8,top)
}

// One gland, the hex of a union and the shoulder of the barb. Datum is
// at the mating face, hose running away in the positive axial direction.
export function union(a:Yard,p:V,b:Axes,r:number,col:Coating=brass) {
  const {g,fine}=a
  if(!fine) {
    g.band(col,p,-.46*r,2.55*r,r*1.54,r*.71,0,6,b)
    return
  }
  g.turn(nickel,p,[[-.76*r,r*1.02],[-.48*r,r*1.83],[.063*r,r*1.8],[.161*r,1.25*r]],16,b)
  g.turn(col,p,[[-.018*r,r*1.26],[.17*r,r*1.76],[1.27*r,1.76*r],
    [1.48*r,1.32*r],[1.49*r,.89*r]],6,b,0,tau,true)
  g.turn(steel,p,[[1.12*r,r*1.1],[1.37*r,r*1.23],[2.15*r,r*1.23],[2.26*r,r*1.45],
    [2.72*r,1.45*r],[2.85*r,.94*r]],12,b)
  g.band(gun,p,1.512*r,1.654*r,1.31*r,1.17*r,.0003,12,b)
}

// The blackened end of a lever and the side of a sump collect wear in
// different directions. Keep the exposed primer beneath the rub marks.
export function chippedEdge(a:Yard,p:V,b:Axes,w:number,h:number,key:number) {
  if(!a.fine)return
  const random=rand(key)
  fretting(a,at(p,b,-.105*w,h*.19),b,.69*w,.23*h,7,key)
  for(let i=0;i<3;i++){
    const q=at(p,b,(i-1)*.314*w+(.5-random())*.09*w,-.173*h)
    chip(a,q,b,w*(.057+.101*random()),h*(.156+.347*random()),key+i+37)
  }
}
export function wetBolt(a:Yard,p:V,b:Axes,r:number,drop:number,key:number) {
  if(!a.fine)return
  const {g}=a
  g.turn(stain,p,[[-.18*r,.779*r],[-.065*r,1.23*r],[.062*r,1.106*r],[.11*r,.781*r]],14,b)
  g.turn(cast,p,[[.08*r,.66*r],[.1*r,.861*r],[.44*r,.829*r],[.61*r,.672*r],[.61*r,0]],6,b,0,tau,true)
  g.band(nickel,p,.55*r,.759*r,.45*r,0,.0007,10,b)
  if(drop>.002)bleed(a,at(p,b,.001,-r*.9),clock(b,-.013),drop,r*1.14,key)
}
