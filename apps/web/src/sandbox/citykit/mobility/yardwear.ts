// Shallow, localized wear. Every cut has an edge which sinks into the
// painted underlying surface. Edge flaking is directional, with a burnished
// worn side and an older oxide lip on the side away from the load.
import { type V,type Axes,type Coating,cross,sub } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import type { Yard } from './coachwork.ts'
import { at,cast,clock,mix,nickel,shade,steel } from './machining.ts'

const ferro=metal.grit(0x583c2d),ground=metal.grit(0x332e2a)
export function rand(n:number) {
  let k=n|0
  return ()=>{
    k=(Math.imul(k,1664525)+1013904223)|0
    return (k>>>0)/4294967296
  }
}

export function scratch(a:Yard,p:V,b:Axes,w:number,h:number,tint:Coating,level=.0008) {
  const {g}=a
  const front=[at(p,b,-.51*w,-.11*h,level),at(p,b,-.14*w,-.46*h,level),
    at(p,b,.5*w,.059*h,level),at(p,b,-.04*w,.48*h,level)]
  g.face(front,tint,b[0])
  const bottom=[at(p,b,-.55*w,-.11*h,-level),at(p,b,-.17*w,-.57*h,-level),
    at(p,b,.59*w,.08*h,-level),at(p,b,-.04*w,.61*h,-level)]
  for(let i=0;i<4;i++) {
    const j=(i+1)%4
    g.face([bottom[i],bottom[j],front[j],front[i]],i>1?shade:steel,cross(sub(front[j],front[i]),b[0]))
  }
}

/** A cluster of scores distributed down a returned lip. Call with the
 * origin on the flat and the first tangent parallel to the damaged edge. */
export function fretting(a:Yard,p:V,b:Axes,length:number,span:number,count:number,seed:number) {
  if(!a.fine)return
  const roll=rand(seed)
  const cut=length/count
  for(let i=0;i<count;i++){
    const w=cut*(.16+roll()*.68),h=Math.min(.17*w,span*(.15+roll()*.78))
    const c=at(p,b,(i+.45-.5*count)*cut,(roll()-.5)*span*.6)
    const bias=clock(b,(roll()-.5)*.27)
    const tint=roll()<.35?ground:roll()>.27?mix(cast,nickel,roll()):ferro
    scratch(a,c,bias,w,h,tint,Math.min(.001,h*.44))
  }
}

/** A dribble below a drain or failed seal. The folded sides keep the
 * grime attached to the plate when viewed in silhouette. */
export function bleed(a:Yard,p:V,b:Axes,height:number,width:number,seed:number) {
  if(!a.fine)return
  const roll=rand(seed)
  const n=3+Math.floor(roll()*3),step=width/n
  for(let i=0;i<n;i++) {
    const t=height*(.19+.79*roll())
    const q=at(p,b,(i+.56-.5*n)*step,-t*.48)
    const s=clock(b,Math.PI*.5+.04*(.5-roll()))
    scratch(a,q,s,t,step*(.43+.31*roll()),i%2?mix(ferro,ground,.31):ground,.00051)
  }
}
/** A blistered patch of paint along a concrete, steel or grit-coated edge.
 * The broken lip folds below the paint. A second ragged contour separates
 * old black oxide from the fresh scrape. Keep the stamp within w by h. */
export function chip(a:Yard,p:V,b:Axes,w:number,h:number,seed:number) {
  if(!a.fine)return
  const {g}=a,roll=rand(seed)
  const base=a.ice?metal.grit(0x4a5259):a.dust?metal.grit(0x673f29):ground
  const chip=a.ice?metal.ceramic(0x939890):a.dust?metal.satin(0x96735a):metal.grit(0x834f35)
  const m=Math.min(.0011,h*.05),edge=mix(base,chip,.24+.41*roll())
  const n=14+Math.floor(roll()*9)
  const points=Array.from({length:n},(_,i)=>{
    const t=Math.PI*2*(i+.58*roll())/n
    const r=.23+.27*roll(),f=.44+.43*roll(),x=w*r*Math.cos(t),y=h*r*Math.sin(t)
    return {
      foot:at(p,b,x*1.02,y*1.02,-m),
      rim:at(p,b,x,y,m*(.26+.41*roll())),
      vein:at(p,b,x*f,y*f,m*(.66+.28*roll())),
    }
  })
  const core=at(p,b,0,0,m*.69)
  for(let i=0;i<n;i++) {
    const v=points[i],q=points[(i+1)%n]
    const normal=cross(sub(q.rim,v.rim),b[0])
    g.face([v.foot,q.foot,q.rim,v.rim],i%4?base:cast,normal)
    g.face([v.rim,q.rim,q.vein],edge,b[0])
    g.face([v.rim,q.vein,v.vein],edge,b[0])
    g.face([v.vein,q.vein,core],roll()>.71?base:mix(chip,steel,.52*roll()),b[0])
  }
}

/** Localised corrosion flaking away from a dripped fastener. A deliberate
 * irregular gap prevents adjacent damaged islands sharing any faces. */
export function rust(a:Yard,p:V,b:Axes,w:number,h:number,seed:number){
  if(!a.fine)return
  const roll=rand(seed)
  chip(a,p,b,.71*w,.58*h,seed)
  for(let i=0;i<7;i++) {
    const x=(i-3)*.121*w,h2=(.02+.08*roll())*h
    const q=at(p,b,x,(.325+.11*roll())*h*(roll()>.45?-1:1))
    chip(a,q,b,(.039+.064*roll())*w,h2,seed+i+121)
  }
}
