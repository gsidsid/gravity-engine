// Local coordinates for inclined equipment faces. Position and normal
// transforms are draw-scoped, even on a Works already holding other pieces.
import type { Works } from '../../../port/kit'
import { metal } from '../../../port/metalwork'
import { type Axes, type Coating, type V, add, mul, tau } from '../../../vessel/geometry'
import type { Piece } from '../fabrication.ts'
import { pair, yard, type Yard } from '../../mobility/coachwork.ts'
import { at, brass, cast, charcoal, clock, dark, gun, nickel, rivet, screw, steel } from '../../mobility/machining.ts'
import { chip, fretting } from '../../mobility/yardwear.ts'
import { cover } from '../../workshop/tooling.ts'

export const stage=(build:(a:Yard)=>void):Piece=>job=>build(yard(job.w,job.theme,job.fine))
export function tilt(a:Yard,p:V,b:Axes) {
  const g:typeof a.g=Object.create(a.g)
  g.vertex=(v,n,m,u,t)=>a.g.vertex(at(p,b,...v),add(mul(b[1],n[0]),add(mul(b[2],n[1]),mul(b[0],n[2]))),m,u,t)
  const w:Works=Object.create(a.w,{g:{value:g}})
  return yard(w,a.ice?'ice':a.dust?'badlands':'alpine',a.fine)
}

// The wiring shop uses muted phosphors and fired white lettering. Even
// heavily used equipment keeps the same black phenolic switch bodies.
export const slate=metal.carbon(0x353c40), basalt=metal.grit(0x252629)
export const felt=metal.grit(0x343433), timber=metal.grit(0x785642)
export const fray=metal.cord(0x564434), belt=metal.elastic(0x39332e)
export const cable=metal.cord(0x202123), tracer=metal.cord(0x8e4b2e)
export const oxide=metal.enamel(0x924631), brassplate=metal.satin(0x8f7150)
export const ivory=metal.ceramic(0xc9bfa7), label=metal.grit(0x918976)
export const lens=metal.glass(0x162121), amber=metal.optic(0xeaac67), led=metal.optic(0x85bfab)
export const shell=(a:Yard)=>a.dust?metal.enamel(0x754e3b):a.ice?metal.satin(0x506573):metal.enamel(0x3c534b)
export const trim=(a:Yard)=>a.dust?brassplate:a.ice?metal.ceramic(0x9ea6a4):metal.satin(0x6f7167)
export const wire=(a:Yard)=>a.dust?metal.cord(0x917146):a.ice?tracer:cable

// A keyed three-pin connector or a mated cable end. The plug pulls from
// the metal ferrule, with the strain relief wrapped around the loom.
export function socket(a:Yard,p:V,b:Axes,r=.019,plug=false,tone:Coating=cable) {
  const {g,fine}=a,n=fine?14:7
  g.band(steel,p,-.34*r,.224*r,r,0,fine?.061*r:0,n,b)
  if(plug) {
    g.band(cast,p,.13*r,1.38*r,.799*r,0,.046*r,n,b)
    g.turn(tone,p,[[.91*r,.52*r],[1.07*r,.822*r],[1.39*r,.842*r],
      [1.61*r,.67*r],[2.159*r,.471*r],[2.163*r,.24*r]],n,b)
    if(fine) {
      g.band(brassplate,p,.411*r,.622*r,.85*r,.72*r,.036*r,16,b)
      for(let j=0;j<3;j++)g.band(charcoal,p,(1.52+.17*j)*r,(1.612+.17*j)*r,
        (.766-.064*j)*r,.41*r,0,12,b)
    }
    return
  }
  g.band(dark,p,.193*r,.318*r,.798*r,0,0,n,b)
  if(!fine)return
  g.band(nickel,p,.241*r,.37*r,.752*r,.619*r,.018*r,16,b)
  for(let j=0;j<3;j++) {
    const q=clock(b,j*tau/3+Math.PI/2)
    g.band(brass,at(p,q,.374*r,0),.198*r,.411*r,.095*r,0,.015*r,7,b)
  }
  g.box(gun,at(p,b,0,-.754*r,.263*r),[.354*r,.319*r,.264*r],0,b)
}

export function knob(a:Yard,p:V,b:Axes,r:number,theta:number,cap:Coating=charcoal) {
  const {g,fine}=a
  if(!fine)return g.band(cap,p,-r*.24,r,r,0,0,7,b)
  g.band(steel,p,-.32*r,.22*r,r,0,.033*r,12,b)
  g.turn(cap,p,[[.13*r,.76*r],[.321*r,.959*r],[.938*r,.938*r],[1.139*r,.799*r],[1.139*r,0]],14,b)
  const q=clock(b,theta)
  g.box(ivory,at(p,q,0,r*.483,1.168*r),[.095*r,.119*r,.63*r],0,q)
  for(let j=-2;j<=2;j++){
    const axis=clock(b,j*.981)
    g.box(j===2?oxide:label,at(p,axis,0,r*1.193,0),[r*.105,r*.098,r*.198],0,axis)
  }
}

// Recessed hinged hardware on a flight case. The hasp crosses a real
// joint between two separate extrusions. Link pin remains accessible.
export function hasp(a:Yard,p:V,b:Axes,k=1) {
  const {g,fine}=a,v=(x:number,y:number,z=0)=>at(p,b,x*k,y*k,z*k)
  cover(a,steel,p,b,.096*k,.133*k,.022*k,.014*k)
  cover(a,dark,v(0,0,.003),b,.08*k,.114*k,.011*k,.011*k)
  cover(a,cast,v(0,-.013,.017),b,.053*k,.058*k,.023*k,.006*k)
  g.pipe(nickel,v(-.03,.027,fine?.014:.009),v(.03,.027,fine?.014:.009),.008*k,fine?10:6)
  if(!fine)return
  for(const s of pair) {
    g.beam(nickel,v(.021*s,.039,.012),v(.021*s,-.027,.018),.007*k,.007*k,.001*k)
    for(const t of pair)rivet(a,v(.037*s,.055*t),b,.0042*k)
  }
  g.pipe(steel,v(0,-.022,.012),v(0,-.022,.025),.013*k,12)
  g.box(trim(a),v(0,-.022,.026),[.011*k,.034*k,.008*k],.001*k,clock(b,.244))
  fretting(a,v(0,-.024,.017),b,.042*k,.006*k,5,341)
}

// Pinned grab handle, held off the skin by the actual end brackets.
export function pull(a:Yard,p:V,b:Axes,width:number,tone:Coating=cast) {
  const {g,fine,tube}=a, k=width/.24
  const v=(x:number,y:number,z=0)=>at(p,b,x*k,y*k,z*k)
  for(const s of pair){
    cover(a,gun,v(s*.11,0,.014),b,.048*k,.068*k,.029*k,.009*k)
    if(fine){
      for(const d of pair)screw(a,v(s*.11,d*.023,.014),b,.011*k)
      chip(a,v(.132*s,-.045),b,.04*k,.009*k,181+s)
    }
  }
  tube(tone,[v(-.11,0,.005),v(-.11,0,.059),v(.11,0,.059),v(.11,0,.005)],.009*k,.023*k)
  if(fine)g.pipe(belt,v(-.068,0,.059),v(.068,0,.059),.013*k,14)
}
