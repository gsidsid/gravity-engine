// Breakaway coupler. The two flat-faced halves close at an exchangeable
// carbon ring. The earth pole lies on the vertical centreline, and each
// copper contact lands against its opposite when the cart backs onto shore.
import { type V,type Axes,tau } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,pair } from './coachwork.ts'
import { at,brass,cast,dark,die,gun,rect,screw,steel } from './machining.ts'
import { amber,ash } from './fleet.ts'
const resin=metal.ceramic(0x8e877a)
export const linkHeight=.736

export function coupler(a:Yard,p:V,b:Axes,shore:boolean) {
  const {g,fine,m}=a,n=fine?32:12
  // Bellows on the powered side allow a shallow vertical misalignment.
  const face=(x:number,y:number,z:number)=>at(p,b,x,y,z)
  const mount=face(0,0,-.147)
  die(a,shore?ash:m.frame,mount,b,rect(.347,.338),.062,.044,fine?4:1)
  g.turn(dark,p,[[-.169,0],[-.169,.138],[-.123,.153],[-.071,.123],[-.057,.131],
    [-.039,.111],[-.039,0]],n,b)
  g.band(gun,p,-.069,-.013,.139,.084,.009,n,b)
  g.band(steel,p,-.035,0,.126,.102,.005,n,b)
  g.band(resin,p,-.052,-.008,.106,0,.006,n,b)
  const d=shore?1:-1
  for(const [x,y,r] of [[0,.057,.024],[-.056,.017,.017],[.056,.017,.017],[-.047,-.043,.017],[.047,-.043,.017],[0,-.011,.013]]) {
    const c=face(x*d,y,0)
    if(fine)g.band(dark,c,-.019,-.005,r*1.34,r*.82,.002,16,b)
    g.band(brass,c,-.011,0,r,0,.002,fine?14:8,b)
  }
  g.box(amber,face(.049*d,.127,-.076),[.069,.054,.041],.006,b)
  if(!fine)return
  for(const s of pair) {
    for(const t of pair)screw(a,face(s*.129,t*.12,-.147),b,.026)
    const lock=face(s*.148,0,-.063)
    g.box(cast,lock,[.086,.044,.079],.007,b)
    g.box(amber,at(lock,b,0,0,.036),[.024,.032,.052],.003,b)
  }
  if(shore) {
    for(let i=0;i<5;i++) {
      const z=-.139+i*.017
      g.turn(dark,p,[[z,.107],[z+.005,.158],[z+.009,.159],[z+.016,.116]],n,b)
    }
  }else {
    g.band(m.inlay,p,-.132,-.058,.152,.112,.007,n,b)
    for(let j=0;j<18;j++){
      const t=j*tau/18
      g.pipe(steel,face(.148*Math.cos(t),.148*Math.sin(t),-.113),
        face(.148*Math.cos(t),.148*Math.sin(t),-.064),.009,8)
    }
  }
}
