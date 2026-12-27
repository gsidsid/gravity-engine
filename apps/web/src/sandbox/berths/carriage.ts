import type { Capital } from './operations'
import {type Works, aluminium, steel, carbon, night, cream, coat, tile} from '../port/kit'
import {type V, X, Y, Z} from '../vessel/geometry'
import {type Paint, ink, number} from './markings'
import {course, slab, truss} from '../port/fabrication'
import { carriageSkin } from '../citykit/harbours/carriageSkin'

// The bogies are carried on rails at both ends. Each higher leaf overhangs
// the lower rail at closure. Travel never intrudes into the opposite pack.
export const track = (c: Capital, index: number) => c.roof + (index - (c.leaves - 1) / 2) * 16
export const span = (c: Capital) => (c.u+8) / c.leaves
export function displacement(c:Capital,j:number,opening:number){
  const w=span(c)
  return w*(j+.5) + (c.u+16-w*j)*opening
}

const down:V=[0,-1,0], cross:V=[0,0,-1], sides=[-1,1]
function flash(g:Works,x:number,z:number,y:number,w:number,h:number,d:number,color:number) {
  g.g.face([[x-w*.5,y,z-h*.5-d],[x+w*.5,y,z-h*.5+d],
    [x+w*.5,y,z+h*.5+d],[x-w*.5,y,z+h*.5-d]],coat(color),Y)
}

// The deep structure is exposed below. The two longitudinal box girders
// carry transverse open-web steelwork, underslung lights and maintenance
// conduits. The roof above is continuous to keep the ice out of the pocket.
export function carriage(g:Works,c:Capital,p:Paint,j:number,near:boolean) {
  const w=span(c), a=w*.5, b=c.v+11, polar=c.leaves===3
  const inner=j===0
  const metal=polar?0x9ca8af:0x9a684b
  const top=polar?(inner?0xc7ccca:0xbac5ca):(inner?0x995740:0x825244)
  const offset=inner?1.72:0
  const u=inner?a-.32:a+1.4
  slab(g,p.spine,[offset,.48,0],[2*u,4.94,2*b],2)
  course(g,top,[offset,0,0],[2.91,u-1,b-1.8,4],[3.76,u-1.6,b-2.4,6],[4.38,u-3,b-4,7.6])
  for(const s of sides){
    const edge=s*(a-3.8)
    // Longitudinal torsion beam and underside bearing plate.
    g.box(carbon,[edge,-3.74,0],[5.6,6.72,b*2.004],.56)
    g.box(p.inset,[edge,-7.12,0],[6.1,.57,b*2.001],.19)
    g.pipe(aluminium,[s*(a-9),-4.71,-b+2],[s*(a-9),-4.71,b-2],1.07,12)
    g.box(p.inset,[s*(a-10.8),4.33,0],[3.7,1.61,2*b-8],.2)
    g.box(metal,[s*(a-10.8),5.12,0],[2.41,.24,2*b-13],.07)
    g.box(steel,[0,-1.82,s*(b-1.7)],[w-.64,8.01,6.72],1)
    for(const t of sides){
      g.box(night,[t*a*.62,-5.31,s*(b-1.1)],[a*.54,5.63,6],1.3)
      g.pipe(aluminium,[t*a*.62,-6.96,s*(b-2.7)],[t*a*.62,-6.96,s*(b+2.73)],1.09,12)
    }
  }
  // Interleaved gasket tongues. One half carries the weather cap. Bringing
  // them together must not leave two identical coplanar faces at the seam.
  if(inner) {
    g.box(night,[-a+1.06,-.73,0],[2.112,8.81,2*b],.15)
    g.box(steel,[-a+2.67,4.17,0],[4.72,1.68,2*b],.32)
    ink(g,[-a+17.1,4.428,0],X,Z,4.82,b*1.967,p.stripe)
    number(g,4,[0,4.53,0],X,Z,83,polar?p.spine:cream)
    for(const r of sides){
      ink(g,[0,4.452,r*b*.721],X,Z,5.67,b*.421,polar?p.spine:cream)
      for(const k of [0,1,2]){
        flash(g,0,r*(.259*b+k*42),4.49,a*1.29,18,-r*25,p.stripe)
      }
    }
  }else{
    const paint=polar?0x657683:0xd4be91
    // A single broken marking spans most of the roof. The negative space
    // between the arrows is a usable path for the service carriage.
    for(const s of sides){
      flash(g,-.27*a,s*.446*b,4.479,.39*a,b*.73,s*31,paint)
      flash(g,.18*a,s*.479*b,4.472,.36*a,b*.728,s*31,paint)
      if(j===c.leaves-1)flash(g,.51*a,s*.472*b,4.462,5,b*.65,s*9,p.stripe)
    }
  }
  const count=polar?14:12, pitch=(2*b-32)/count
  for(let k=0;k<count;k++){
    const z=-b+16+(k+.5)*pitch
    for(const s of sides) {
      const x=s*(a-22)
      g.roof(p.beacon,s*(a-11),5.274,z,.99,19)
      g.box(steel,[x,-2.42,z],[4.67,1.3,23],.29)
      g.sheet(tile.light,0xffffff,[
        [x-1.34,-3.123,z-10],[x+1.34,-3.123,z-10],
        [x+1.34,-3.123,z+10],[x-1.34,-3.123,z+10]],down)
      if(near){
        for(const m of [-1,1]){
          g.pipe(aluminium,[s*(a-7.32),4.731,z+m*1.5],[s*(a-7.32),4.731,z+m*51],.41,10)
          g.box(steel,[s*(a-7.32),4.687,z+m*49],[1.32,1.08,4.2],.4)
        }
      }
    }
    // Exposed web occupies only the 14.3m vertical nesting envelope.
    const z1=z-pitch*.5
    g.beam(carbon,[-a+3,-2.17,z1],[a-3,-2.17,z1],3.41,2.42)
    if(near)truss(g,[-a+4,-2.7,z1],[a-4,-2.7,z1],[0,-4.4,0],16,.64,steel)
    else g.beam(steel,[-a+3,-6.63,z1],[a-3,-6.63,z1],.91,1.62)
    if(!inner){
      const x=.612*a
      slab(g,carbon,[x,4.62,z],[14,1.44,pitch*.57],2.43)
      g.roof(tile.rib,x,5.37,z,11.3,pitch*.53)
      g.box(metal,[x,5.47,z-3.67],[14.1,.39,3.16],.13)
      if(near)for(let n=-4;n<5;n++)g.box(metal,[x,5.44,z+n*6],[12.7,.52,.45])
    } else if(Math.abs(z)>82) {
      for(let n=-2;n<=2;n++)flash(g,-a+29,z+n*9,4.468,12,3,-4,cream)
    }
    if(near){
      g.box(steel,[.13*a,-2.981,z],[4.51,2.42,pitch-.63],.33)
      g.pipe(0xaa6943,[a*.085,-4,z1],[a*.085,-4,z1+pitch],.52,10)
      g.box(carbon,[.13*a,-4,z-17],[5.96,2.13,8.67],.65)
      ink(g,[.13*a,-5.098,z-17],X,cross,5.15,1.87,p.stripe)
    }
  }
  if(c.leaves===2)carriageSkin(g,inner,near)
}
