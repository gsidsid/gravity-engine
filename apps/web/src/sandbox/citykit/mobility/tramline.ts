// On-shore machinery below the quay. All lines share the ferry phase,
// gauge and height so adjacent drums, safeties and carriers can be chained.
import type { CitySocket } from '../asset.ts'
import { type V,type Axes,type Coating,X,Y,Z,tau } from '../../vessel/geometry'
import { type Yard,pair } from './coachwork.ts'
import { at,cast,charcoal,clock,dark,gun,nickel,screw,shade,steel,top } from './machining.ts'
import { haulRope } from './haul.ts'
import { ash,feet,scale } from './fleet.ts'
const axle:Axes=[X,Y,Z]

export function towSockets(span:number): CitySocket[] {
  return pair.map(s=>({name:s<0?'haul-west':'haul-east',at:[s*span/2,.317,0],normal:[s,0,0]}))
}
export function rope(a:Yard,span:number) {
  haulRope(a,[-span/2,.317,0],axle,span,.037)
}

/** A replaceable axial motor, including the rear breathing grille. Positive
 * values along the shaft run from the gearbox to the fan. */
export function induction(a:Yard,p:V,b:Axes,r:number,L:number,paint:Coating) {
  const {g,fine}=a,n=fine?28:9
  const point=(u:number,v:number,h:number)=>at(p,b,u*r,v*r,h*L)
  g.turn(gun,p,[[-.06*L,0],[-.052*L,r],[.093*L,1.07*r],[.118*L,.858*r],
    [.789*L,.87*r],[.884*L,.741*r],[.897*L,0]],n,b)
  g.turn(paint,p,[[.716*L,.811*r],[.751*L,.998*r],[.932*L,.974*r],
    [.997*L,.865*r],[L,.716*r],[.943*L,.68*r],[.944*L,0]],n,b)
  g.band(cast,p,.061*L,.109*L,1.108*r,.887*r,.014*r,n,b)
  g.band(cast,p,.128*L,.163*L,1.022*r,.831*r,.009*r,n,b)
  g.band(shade,p,.918*L,.958*L,.72*r,0,.01*r,n,b)
  for(let j=0;j<(fine?18:6);j++){
    const q=clock(b,tau*j/(fine?18:6))
    g.box(j%8===3?ash:paint,at(p,q,.906*r,0,.432*L),[.576*L,.182*r,.096*r],fine?.021*r:0,q)
    if(fine&&j%2===0) screw(a,at(p,q,1.013*r,0,.109*L),q,.116*r)
  }
  if(!fine)return
  for(let j=-5;j<=5;j++) {
    const h=j*.127,w=Math.sqrt(.748**2-h*h)
    g.pipe(j===2?cast:steel,point(-w,h,.984),point(w,h,.984),r*.026,7)
    if(!(j%3))g.pipe(nickel,point(h,-w,.988),point(h,w,.988),r*.024,7)
  }
  g.band(cast,p,.966*L,1.009*L,.191*r,0,r*.026,16,b)
  screw(a,point(0,0,1.009),b,.142*r)
}

export function rail(a:Yard,z:number,w:number,spacing:number) {
  const {g,m,fine}=a
  for(const s of pair){
    const x=s*spacing
    feet(a,[x,.041,z],.378,.407,.041,.029)
    g.box(m.frame,[x,.087,z],[.312,.112,.237],fine?.011:.003)
    if(fine){
      g.beam(steel,[x-.147,.062,z+.118],[x+.134,.094,z+.113],.042,.039,.006)
      g.box(scale,[x,.086,z-.119],[.254,.037,.039],.003)
    }
  }
  g.box(charcoal,[0,.113,z],[w,.084,.183],.008)
  g.box(gun,[0,.16,z],[w-.058,.056,.311],fine?.009:0)
  if(fine){
    for(const s of pair){
      g.box(steel,[0,.163,z+s*.152],[w-.151,.044,.022],.005)
      for(const j of [-1,-.69,0,.71,1])screw(a,[(w*.5-.088)*j,.188,z+s*.121],top,.019)
    }
  }
}

/** Conjugate pinch rollers. The curved shoulder is recessed over the cable
 * line. Only the moulded, compliant root of the tread contacts the lay. */
export function pinch(a:Yard,x:number,r:number,s:number,upper:number) {
  const {g,m,fine}=a,n=fine?32:12,z=(r+.034)*s
  const p:V=[x,.317,z]
  g.pipe(steel,[x,.143,z],[x,upper,z],.062,fine?18:7)
  g.band(gun,p,-.118,.128,r*.783,0,.012,n,top)
  g.turn(dark,p,[[-.087,.706*r],[-.078,r+.016],[-.052,r+.026],[-.031,r+.013],
    [-.012,r],[.013,r],[.032,r+.014],[.053,r+.024],[.079,r+.017],[.083,.697*r]],n,top)
  for(const d of pair){
    g.band(m.trim,p,.085*d-.011,.085*d+.012,r+.011,r*.739,.004,n,top)
    if(!fine)continue
    g.band(cast,p,.104*d-.009,.104*d+.009,r*.648,.058,.004,n,top)
    for(let i=0;i<9;i++){
      const q=clock(top,i*tau/9)
      g.beam(steel,at(p,q,r*.555,0,d*.116),at(p,q,r*.893,.026,d*.081),.021,.023,.002)
      if(d===1)screw(a,at(p,q,r*.853,0,.097),q,.021)
    }
  }
  g.band(charcoal,p,.126,.152,.113,.055,.004,n,top)
}
