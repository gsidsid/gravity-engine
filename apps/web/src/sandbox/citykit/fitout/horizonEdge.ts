import { metal } from '../../port/metalwork'
import type { Works } from '../../port/kit'
import { type V, type Coating, type Axes, Y } from '../../vessel/geometry'
import type { PortTheme } from '../../berths/reserve'

export const airGap = metal.carbon(0x262b2e)
export const joint = metal.elastic(0x262328)
export const clamp = metal.turned(0xb3aa91)
export const lead = metal.satin(0x60605a)

// Shop coordinates. The glazing rebate is negative, cantilevers positive.
// The ends, crowns and bearing seats belong to the existing building.
export function horizonEdge(g: Works, theme: PortTheme, lod: number, origin: V, n: V) {
  const t=g.g, fine=lod===2, hot=theme==='badlands', frost=theme==='ice'
  const u: V=[n[2],0,-n[0]], axes: Axes=[u,Y,n]
  const at=(x:number,y:number,z:number):V=>[origin[0]+x*u[0]+z*n[0],y,origin[2]+x*u[2]+z*n[2]]
  function box(m:Coating,x:number,y:number,z:number,w:number,h:number,d:number,cut=0) {
    t.box(m,at(x,y,z),[w,h,d],fine?cut:0,axes)
  }
  function strut(m:Coating,a:V,b:V,h:number,w=h) {
    t.beam(m,at(...a),at(...b),h,w)
  }
  const alloy=metal.satin(hot?0xab7851:frost?0x9ea9ac:0x8c8d83)
  const cover=metal.enamel(hot?0x784e3c:frost?0x697787:0x497167)
  const edge=metal.satin(hot?0xd8b380:frost?0xd1d4cf:0xc3bcaa)
  const paint=metal.grit(hot?0x644d3f:frost?0x4b5760:0x4d514c)
  // A pleated, zinc-covered horizontal airfoil. Deep boxed heel, rolled
  // lower return and a relieved nose keep a sharp line under grazing sun.
  function blade(l:number,r:number,y:number,heel:number,toe:number,m:Coating,lift=.12) {
    const a=at(l,y+.134,heel)
    const profile=[
      a,at(l,y+.083-lift,toe-.198),at(l,y-.011-lift,toe),
      at(l,y-.138-lift,toe-.023),at(l,y-.175,heel),
    ]
    const end=profile.map(([x,v,z]):V=>[x+u[0]*(r-l),v,z+u[2]*(r-l)])
    t.face(profile,paint,[-u[0],0,-u[2]])
    t.face(end,paint,u)
    const normals:V[]=[Y,n,n,[0,-1,0],[-n[0],0,-n[2]]]
    const coat=[m,edge,m,paint,airGap]
    for(let i=0;i<5;i++) {
      const j=(i+1)%5
      t.face([profile[i],profile[j],end[j],end[i]],coat[i],normals[i])
    }
  }
  // A removable section of rainscreen. Four captive quarter-turn studs
  // engage the flange, with mineral trails below the lower gutter.
  function access(x:number,y:number,z:number,w:number,h:number,m=cover) {
    box(airGap,x,y,z+.043,w,h,.222)
    box(m,x-.013,y+.032,z+.159,w-.129,h-.158,.097,.029)
    box(alloy,x,y-h*.5+.059,z+.217,w+.069,.124,.164)
    if(!fine)return
    const lip=w*.5-.176, v=y+h*.5-.218
    for(const dx of [-lip,lip]){
      box(lead,x+dx,y-.042,z+.218,.081,h-.382,.06)
      for(const y0 of [v,y-h*.5+.215])box(clamp,x+dx,y0,z+.259,.134,.094,.068)
    }
    box(joint,x,y-.175,z+.233,w*.333,.147,.086)
    box(clamp,x+.021,y-.115,z+.278,w*.252,.036,.057)
    for(let j=0;j<2;j++) {
      const dx=(j?-.25:.226)*w, length=j?.294:.581
      box(paint,x+dx,y-h*.5-length*.5+.108,z+.041,.074+j*.06,length,.121)
    }
  }
  return {at,box,strut,blade,access,g,fine,hot,frost,alloy,cover,edge,paint}
}
export type Edge = ReturnType<typeof horizonEdge>

// Building maintenance unit resting on the inboard rail. The suspended
// cradle runs below this pair of heads and can pass the weather joint.
export function traverse(e:Edge,l:number,r:number,y:number,sill:number,reach:number) {
  const {box,strut,at,g,fine,edge,alloy,paint}=e
  const z=reach-.164
  const w=r-l,x=(l+r)*.5
  box(airGap,x,y-.164,(sill+reach)*.5,w,.359,reach-sill)
  box(paint,x,y-.023,(sill+reach)*.5,w-.127,.136,reach-sill+.083)
  box(alloy,x,y-.173,reach+.057,w+.067,.268,.14)
  for(const dx of [l+.292,r-.292]) {
    box(lead,dx,y-.528,.33,.264,1.04,1.048)
    strut(airGap,[dx,y-.884,.436],[dx,y-.228,reach-.182],.231,.207)
    box(edge,dx,y+.498,(z-.23)*.5,.066,.083,z+.306)
  }
  const bays=Math.max(2,Math.ceil(w/2.19))
  for(let i=0;i<=bays;i++){
    const a=l+.292+(w-.584)*i/bays
    box(lead,a,y+.519,z,.096,1.126,.132)
    if(fine)box(clamp,a,y+.128,z+.043,.169,.199,.133)
  }
  box(edge,x,y+1.079,z,w-.365,.114,.147)
  box(lead,x,y+.531,z,w-.479,.068,.117)
  if(!fine)return
  box(airGap,x,y-.23,reach+.124,w-.145,.049,.059)
  const unit=r-1.727
  for(const dx of [unit-.443,unit+.443]){
    box(lead,dx,y+.628,.512,.191,1.343,.43)
    strut(alloy,[dx,y+1.209,.475],[dx,y+1.684,reach+.326],.19,.167)
    g.g.pipe(airGap,at(dx-.124,y+1.633,reach+.202),at(dx+.138,y+1.633,reach+.202),.163,8)
    box(clamp,dx,y+1.618,reach+.342,.194,.07,.101)
  }
  box(e.cover,unit,y+.834,.461,1.247,.559,.705,.085)
  box(airGap,unit,y+.856,.839,.739,.324,.118)
  box(clamp,unit,y+.923,.901,.588,.047,.068)
}
