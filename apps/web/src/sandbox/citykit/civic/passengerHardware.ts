// Replaceable parts of the borough's rail equipment. Work in surface
// coordinates so seams, retaining screws and worn lips follow each panel.
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V } from '../../vessel/geometry'
import { type Yard, pair } from '../mobility/coachwork.ts'
import { at, cast, clock, dark, die, gun, nickel, rect, rivet, screw, shade, steel } from '../mobility/machining.ts'
import { bleed, chip, fretting, rand } from '../mobility/yardwear.ts'
import { stamp } from '../mobility/waybill.ts'

export const verdigris=metal.enamel(0x334743), ash=metal.grit(0x514f48), chalk=metal.ceramic(0xbcb49d)
export const salt=metal.ceramic(0x838d90), slate=metal.enamel(0x374953), oldRed=metal.enamel(0x7d4133)
export const copper=metal.satin(0x78563f), pitch=metal.cord(0x252522), ochre=metal.enamel(0xa47a48)
export const fired=metal.grit(0x63493a), kelp=metal.cord(0x4f4737), zinc=metal.satin(0x6d7471)

// An inclined face pointing towards the reader. Positive tilt tips the top away.
export function inclined(angle:number):Axes {
  const c=Math.cos(angle),s=Math.sin(angle)
  return [[0,s,c],[1,0,0],[0,c,-s]]
}

export function cover(a:Yard,m:Coating,p:V,b:Axes,w:number,h:number,d:number,k=.013) {
  die(a,m,p,b,rect(w,h),d,k,a.fine?3:1)
}

// A recessed inlet with individual vanes behind the return. Both the inboard
// and outboard surfaces carry oil, with a heavier drip on the low side.
export function vents(a:Yard,p:V,b:Axes,w:number,h:number,n:number,stock=steel,seed=71) {
  const {g,fine}=a
  const q=(x:number,y:number,z:number)=>at(p,b,x,y,z)
  cover(a,gun,q(0,0,.005),b,w,h,.009,.008)
  g.box(dark,q(0,0,.0054),[.003,w-.019,h-.018],0,b)
  const step=(h-.018)/n
  for(let j=0;j<n;j++) {
    const y=(j+.5-n*.5)*step
    g.box(j===1?cast:stock,q(0,y,.009),[.008,w-.025,step*.39],fine?.001:0,b)
    if(fine)g.box(j===2?nickel:steel,q(0,y-.128*step,.013),[.002,w-.033,step*.15],0,b)
  }
  bleed(a,q(-w*.21,-.47*h,0),b,.055,w*.179,seed)
}

// Stamped aluminium inspection plates. Bottom serial line has irregular
// bar widths cut into its backing. It is deliberately lightless.
export function plate(a:Yard,p:V,b:Axes,w:number,text:string,seed:number,paint=chalk) {
  const {g,fine}=a
  const h=w*.39
  cover(a,shade,at(p,b,0,0,.003),b,w,h,.006,.004)
  stamp(a,at(p,b,0,h*.086,.003),b,text,Math.min(h*.448,w*.83/text.length),paint)
  if(!fine)return
  const roll=rand(seed)
  let x=-.36
  while(x<.325) {
    const k=.004+roll()*.018
    g.box(roll()>.26?zinc:paint,at(p,b,x*w,-.256*h,.00313),[.0005,k*w,h*.107],0,b)
    x+=k+.008+roll()*.028
  }
  for(const s of pair)rivet(a,at(p,b,s*w*.438,.006*h,.003),b,.018*w)
  fretting(a,at(p,b,-w*.158,h*.423,.003),b,w*.41,h*.044,6,seed)
}

// A flush barrel lock with a dust flap dividing the keyway.
export function cylinder(a:Yard,p:V,b:Axes,r:number,angle=.08) {
  const {g,n,fine}=a
  g.turn(gun,p,[[-.21*r,.65*r],[-.19*r,r],[.14*r,r],[.239*r,.891*r],[.239*r,.493*r]],n,b)
  g.band(copper,p,.078*r,.29*r,r*.762,0,.064*r,n,b)
  g.band(nickel,p,.24*r,.328*r,r*.573,0,.037*r,n,b)
  const k=clock(b,angle)
  g.box(dark,at(p,k,0,0,.332*r),[.041*r,.163*r,.73*r],0,k)
  if(!fine)return
  g.box(shade,at(p,k,.094*r,-.165*r,.34*r),[.055*r,.119*r,.107*r],0,k)
  for(const i of pair)rivet(a,at(p,k,.462*r*i,0,.328*r),k,r*.051)
}

// Folded mounting brackets at the pivot carry an inset circlip on the
// outboard face. The lip conceals the end of the axle and its grease seal.
export function bearing(a:Yard,p:V,b:Axes,r:number,stock=steel) {
  const {g,n,fine}=a
  g.band(stock,p,-.305*r,.207*r,r,0,.087*r,n,b)
  g.band(dark,p,.196*r,.24*r,.755*r,.429*r,.01*r,n,b)
  g.band(cast,p,.168*r,.32*r,.591*r,0,.052*r,n,b)
  if(!fine)return
  g.band(nickel,p,.237*r,.279*r,.711*r,.638*r,.009*r,n,b)
  screw(a,at(p,b,0,0,.32*r),b,.667*r)
  for(const s of pair)rivet(a,at(p,b,.822*r*s,.136*r,.207*r),b,.044*r)
  chip(a,at(p,b,.29*r,.819*r,.207*r),b,.146*r,.064*r,860)
}
