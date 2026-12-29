import type { Coating, V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { type Car, seal, steel, alloy, sides, iron } from '../../../urban/fleet/schedule'
import { end, flank, pin, insert } from '../heavy/form'
import { type Frame, rib } from '../motor/monocoque'
import { mirror, mix, sheet } from '../motor/die'
import { type Post } from '../motor/glasshouse'
import { coal, edge, scrub } from './shop'

// Pigmented urethane is stock 69. Unlike interchangeable fleet enamel
// it retains the production colour through the public-road dye pass.
// Dirt, age, footwell shadow and tyre spray still follow the traffic lot.
export const paint=(rgb:number,rough=.286):Coating=>[rgb,rough,69]
export const oxblood=paint(0x752631,.213), chalk=paint(0xdbdacf,.297)
export const teal=paint(0x376963), ochre=paint(0xc4892b,.337)
export const cast=metal.carbon(0x3a4246), flint=metal.satin(0x565d60)
export const silver=metal.satin(0xbabeba), fog=metal.glass(0x354451)
export const orbit=metal.glass(0x161e24)

export type Body = { ink:Coating, accent:Coating, frame:Frame, posts:Post[],
  paintwork:(b:Car)=>void, blind?:number }

// Keep a flat land clear for the separate production mark. Front and
// rear marks use the same fastening slot, even in the distant drawing.
export function badgeHeight(id:number,s:number){
  return id===10?s>0?.663:.712:id===11?s>0?.694:.768:s>0?.865:.826
}
export function mounting(b:Car,id:number){
  for(const s of sides){
    // The Nami has press-formed seats in the charge door and liftgate.
    // Vesper retains only the back carrier. The lower plate stays common.
    if(id===11||(id===10&&s>0))continue
    const y=badgeHeight(id,s),axis=end(s)
    const surround=id===12?flint:b.ink
    const wide=id===10?.377:.388
    insert(b,surround,[0,y,s*2.408],axis,wide,.125,.019,.212,b.mid?.005:0)
    insert(b,id===12?coal:b.ink,[0,y,s*2.412],axis,.331,.104,.009,.022,b.mid?.003:0)
    if(b.fine&&id===12)for(const q of sides)pin(b,[q*.175,y,s*2.408],axis,.007,steel)
  }
  // A painted stock 72 front to the plate under the rear badge. The
  // plate's two digits are assigned by the existing mobile lot shader.
  const h=id===10?.452:.558,axis=end(-1)
  insert(b,seal,[0,h,-2.404],axis,.519,.218,.019,.218,b.mid?.007:0)
  insert(b,metal.enamel(0xcec9b5),[0,h,-2.413],axis,.456,.17,.008,.027,b.mid?.003:0)
  if(!b.mid)return
  for(const s of sides){
    edge(b,[s*.144,h+.098,-2.422],axis,iron,.076,.018,.035,.006)
    if(!b.fine)continue
    edge(b,[s*.144,h+.092,-2.423],axis,metal.ceramic(0xc9cbbb),.053,.008,.018,.002)
    for(const q of sides)pin(b,[s*.238,h+.062*q,-2.405],axis,.009,alloy)
  }
}

export function repeater(b:Car,s:number,frame:Frame,offset=.19){
  const [z,,,,,x,y]=rib(frame,frame.front)
  const root:V=[s*(x-.023),y+.034,z-.141]
  const first:V=[s*(x-.021),y-.013,z-.141]
  b.t.beam(seal,first,root,.054,.062,b.mid?.008:0)
  mirror(b,s,root,offset)
  if(!b.mid)return
  const y0=y+.015
  b.t.beam(steel,[s*(x+.005),y0,z-.164],[s*(x+.005),y0,z-.116],.012,.009)
  if(b.fine)b.t.beam(coal,[s*(x+.004),y-.006,z-.159],[s*(x+.006),y+.036,z-.159],.014,.015)
}

// Locate the vertical shut on the actual swaged door skin. The cut goes
// below the return, independent of whether the rocker is in shadow.
function joint(b:Car,frame:Frame,s:number,z:number){
  const [,,x,w,h,,,dip]=rib(frame,z)
  const cut=(a:number,d:number):V=>[s*(x+(w-x)*a-dip*Math.min(a/.524,(1-a)/.476)+d),b.r+(h-b.r)*a,z]
  const courses=b.fine?[0,.314,.524,.869,1]:[0,.524,1]
  for(let j=1;j<courses.length;j++){
    const a=cuts(courses[j-1]),c=cuts(courses[j])
    sheet(b,seal,a[0],c[0],c[1],a[1],[s,0,0])
    sheet(b,iron,a[1],c[1],c[2],a[2],[s,0,0])
    sheet(b,seal,a[2],c[2],c[3],a[3],[s,0,0])
  }
  function cuts(a:number):V[]{
    const make=(d:number,dz:number):V=>{
      const p=cut(a,d)
      p[2]+=dz
      return p
    }
    return [make(-.012,-.008),make(.007,-.004),make(.007,.004),make(-.012,.008)]
  }
}

export function closure(b:Car,frame:Frame,s:number,a:number,z:number,y:number,handle:number,kind:number){
  if(!b.mid)return
  const {t}=b
  joint(b,frame,s,a)
  if(z>0)joint(b,frame,s,z)
  const f=flank(s),x=kind===10?.933:kind===11?.942:.944
  const w=kind===10?.245:kind===11?.172:.212
  const p=(u:number,v:number,d:number):V=>[s*(x+d),y+v,handle+u]
  const m=kind===10?flint:kind===11?b.ink:coal
  if(kind===10){
    // The coupe's leaf handle sits flush in a slightly tapered recess.
    insert(b,seal,p(0,0,0),f,w,.053,.013,.105,.005)
    insert(b,silver,p(.007,0,.005),f,w-.029,.029,.007,.019,.003)
    if(b.fine)edge(b,p(.082,.001,.008),f,fog,.023,.017,.014,.003)
  }else{
    insert(b,seal,p(0,0,0),f,w+.019,.092,.029,.112,.008)
    insert(b,m,p(.004,0,.006),f,w-.008,.076,.024,.034,.005)
    const lift=kind===11?.016:.022
    for(const q of sides){
      t.box(coal,p(.352*w*q,.007,.01),[lift+.006,.026,.025])
      if(b.fine&&kind===12)pin(b,p(.42*w*q,-.017,.006),f,.006)
    }
    edge(b,p(0,.01,lift),f,kind===11?chalk:flint,w*.862,.024,.016,.006)
    if(b.fine)scrub(b,p(0,.012,lift),f,w*.632,.014,kind+21*s)
  }
}

// Flush roof gutters have a visible turned-under rubber edge even from
// above. Every end dives back into its pillar, closing the rain channel.
export function rail(b:Car,s:number,posts:Post[],m:Coating){
  if(!b.mid)return
  const wagon=b.model===4
  const points=posts.map(([,z,x,y]):V=>[s*(x-.035),y+(wagon?.055:.051),z])
  for(let j=1;j<points.length;j++){
    const a=points[j-1],d=points[j]
    b.t.beam(m,mix(a,d,-.012),mix(a,d,1.012),.025,.038,b.fine?.004:0)
  }
}
