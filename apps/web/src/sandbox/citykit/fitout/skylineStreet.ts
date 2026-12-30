import type { Site } from '../../urban/fronts/site'
import { programme } from './skylinePrint'
import { ticketBlade } from './ticketBlade'
import { X, Z, type V } from '../../vessel/geometry'
import { brass, hands, iron, steel } from './supportsKit'
import { black, boot, carmine, copper, enamel, eye, flex, grey, ice,
  oxide, pale, print, rose, safety, scarlet, warm } from './skylineRig'

// Separate the street read from the proprietor plate underneath. A few
// lease types have a projecting arm on the high door. Low workshops
// retain a clear view of loading and the automotive forecourts.
export function blade(b:Site){
  const {id,ceiling:h,front,edge,side,plan}=b
  const s=[1,-1,0,1,1,0,0,-1,-1,0,0,-1][id]
  if(!s)return
  const high=id===4||id===8||id===11
  const tall=id===1||id===3||id===7
  const length=edge-.706-side-.821
  const count=Math.max(3,Math.round(length/(b.ice?5.516:b.dry?6.142:6.783)))
  const reach=plan.porch
  // At the cinema the air handler over the programme shop spans both
  // purlins. Return the blade to the free bay between its end and the
  // aisle fork, with a separate crosshead on the main beam below.
  // The other occupied forecourts have a clear opening one purlin
  // back from the service return, over the door rather than the case.
  const x=s*(id===4?7.023:edge-.706-length/count)
  const z=front+reach*(id===4?.341:tall?.639:.554)
  const top=h-(b.ice?.829:.76)
  const w=tall?1.026:reach*(id===4?.537:.706)
  const d=Math.min(top-4.184,tall?1.852:id===4?1.768:high?1.371:.827)
  const y=top-.5*d
  return {x,y,z,w,d,top,h,s,tall,high,track:front+reach*.664-.056}
}

export function marquee(b:Site) {
  const set=blade(b)
  if(!set)return
  const {x,y,z,w,d,h,s,tall,high,top,track}=set
  const {t,box,fine}=b
  const finish=b.dry?grey:tall?oxide:enamel
  const colour=b.id===4?rose:b.dry?warm:ice
  const cap=b.id===8?rose:b.ice?pale:warm
  if(b.id===4) {
    ticketBlade(b)
    box(grey,x,h-.139,z+.184,.309,.269,3.664)
    box(iron,x,h-.302,track,.711,.299,.447)
    box(steel,x,h-.346,z-1.217,.312,.216,.41)
  }
  // Two spaced stems bear independently on the transverse girder. The
  // stream-side stem has a channel for the armoured feeder.
  const a=z-w*.348,v=z+w*.348
  for(const k of hands){
    const u=k>0?v:a
    const foot=top+.078
    box(iron,x,(foot+h-.113)*.5,u,.143,h-.046-foot,.174)
    box(grey,x,h-.345,u,.427,.237,.36)
    box(steel,x,top+.106,u,.298,.18,.193)
    box(black,x,top+.078,u,.412,.151,.146)
    if(fine) {
      t.beam(iron,[x+k*.515,h-.324,track],[x,top+.078,u],.076,.085)
      eye(b,[x-.183,top+.067,u],[-1,0,0],.081)
      eye(b,[x+.183,top+.067,u],[1,0,0],.081)
    }
  }
  // Pressed channels, a shadow joint, separate glasses on the front and
  // rear and a deeper latching end. No light or letters under the belly.
  box(black,x,y,z,.244,d,w)
  box(iron,x,top-.014,z,.361,.093,w+.189)
  box(steel,x,y-d*.5,z,.271,.056,w+.051)
  const toe=z+w*.5,heel=z-w*.5
  box(carmine,x,y+.036,toe,.343,d+.156,.119)
  box(iron,x,y-.02,heel,.323,d+.123,.094)
  for(const k of hands) {
    box(finish,x+k*.128,y,z,.04,d-.104,w-.129)
    const n:V=[k,0,0]
    if(b.id===4&&k<0){
      programme(b,x,y,z)
    }else if(!tall){
      const accent=b.id===4?ice:b.dry?rose:colour
      print(b,false,s,[x+k*.171,y+.027,z],n,w-.461,d-.381,'signature',cap,accent)
    }else{
      print(b,false,s,[x+k*.171,y+.287,z],n,w-.227,.71,'seal',colour,cap)
      print(b,false,s,[x+k*.17,y-.307,z],n,w-.176,.214,'name',pale,colour)
    }
    if(fine){
      box(oxide,x+k*.158,y-.041,toe,.047,d*.49,.146)
      box(brass,x+k*.149,y-d*.36,heel+.099,.042,d*.132,.179)
      box(colour,x+k*.148,y-d*.371,z+.038,.026,.029,w-.414)
    }
  }
  if(!fine)return
  // The bulkhead, red end stop and screened maintenance loop remain
  // visible in profile. The warm beacon hangs in the negative space on
  // the hall side of the projecting theatre blade.
  box(grey,x,y+.067,toe+.074,.298,d*.498,.102)
  box(scarlet,x,y+.014,toe+.125,.134,d*.276,.028)
  for(let i=0;i<3;i++)
    box(black,x,top-.042,heel+.244+.091*i,.37,.066,.043)
  const root=x+s*(high?1.43:.93)
  box(oxide,root,h-.385,track,.422,.311,.443)
  box(iron,root,h-.55,track,.239,.089,.329)
  flex(b,[root,h-.544,track],[x,top+.094,v],high?.648:.351,.031,boot)
  if(!high)return
  flex(b,[root,h-.534,track+.077],[x,top+.113,a],.523,.021,copper)
  safety(b,root,h-.564,track)
  box(black,root,h-1.048,track,.254,.119,.237)
  t.turn(oxide,[root,h-1.041,track],[[0,.123],[.051,.172],[.116,.181],
    [.134,.132]],9,[ [0,-1,0],X,Z ])
  t.pipe(scarlet,[root,h-1.096,track],[root,h-1.337,track],.114,9)
  t.pipe(iron,[root,h-1.317,track],[root,h-1.355,track],.134,9)
}
