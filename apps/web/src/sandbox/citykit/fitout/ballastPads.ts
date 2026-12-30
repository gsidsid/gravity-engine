import { toe } from '../kerbs/settling'
import type { Bearing } from './supports'
import { hands } from './supportsKit'
import { type Station, station, drain, mesh, scale, shoe, slag, tar, zinc } from './ballastKit'

// Iron channels at the toe of the Copper gantries intercept handcart
// wheels. Only the sheltered side carries an intake screen. The broad
// upper face is a renewable plate with a sliding dog in one end.
function guard(a:Bearing,p:Station,seat:boolean,s:number){
  const {block,fold,nut,nosing}=p
  const y=a.corner?.426:.322
  const k=a.flip?1:-1
  if(!seat){
    fold(shoe,.016,.982,[[.029,-.011],[.029,.046],[.146,.046],[.192,-.011]],true)
    if(!a.fine)return
    block(slag,-s*.251,.252,.189,.248,-.013,.012)
    block(tar,s*.19,.384,.192,.232,-.009,.008)
    return
  }
  block(mesh,0,.992,.031,y+.023,-.018,.028)
  block(scale,0,.946,y-.053,y+.088,.023,.073)
  if(!a.fine){
    block(zinc,-k*.292,.223,y-.023,y+.061,.061,.098)
    return
  }
  nosing(slag,0,y+.022,.877,.058,.111,a.flip?1:0)
  for(const j of hands){
    block(shoe,.423*j,.113,.052,y-.042,.016,.074)
    nut(zinc,.423*j,y-.125,.074,.037)
  }
  // Dust travels beneath the rain lip. Vertical keys are a short
  // return, not a second trim rail riding above the opening.
  const gap=y-.107
  for(let j=0;j<(a.corner?4:3);j++){
    const t=.047+j*gap/(a.corner?4:3)
    fold(j===0?scale:shoe,0,.764,[[t,.021],[t+.012,.061],[t+.049,.023]])
  }
  const x=-k*.258
  block(tar,x,.181,y-.033,y+.078,.094,.128)
  nut(zinc,x,y+.021,.128,.044,.018)
}

// Range uses a stone shoe. The drain is on the same cheek as its
// vertical collector. A stepped basket and locking ends stand proud
// of the trap; the opposite foot has a sliding expansion tongue.
function spill(a:Bearing,p:Station,seat:boolean,s:number){
  const {block,fold,nut,nosing}=p
  const off=s*(a.corner?.131:.193)
  if(!seat){
    block(shoe,.018*s,.927,.121,.237,-.009,.019)
    if(!a.fine)return
    nosing(drain,.009*s,.177,.814,.007,.054,a.flip?1:0)
    block(tar,s*.248,.074,.126,.226,.049,.068)
    for(const k of hands){
      block(shoe,k*.376,.129,.086,.275,.011,.062)
      nut(zinc,k*.376,.182,.062,.039)
    }
    return
  }
  block(mesh,off*.36,.818,.029,.274,-.012,.022)
  fold(drain,off*.41,.874,[[.223,.015],[.224,.087],[.275,.087],[.314,-.012]],true)
  if(!a.fine)return
  for(let i=-3;i<=3;i++){
    const x=off*.36+i*.071
    block(i===-3?zinc:shoe,x,.029,.044,.234,.017,.068)
  }
  for(const j of hands){
    const x=off*.36+j*.331
    block(shoe,x,.139,.051,.241,.008,.076)
    nut(zinc,x,.144,.076,.042)
  }
  // Brushed toe edge and return. Gap between slots remains visible
  // when the dark concrete is seen against a wet sidewalk.
  block(zinc,off*.35,.541,.043,.064,.056,.079)
}

// Only one dropped paper at a ticket counter, or a piece of packing
// card in the sheltered base of an actual repair shop. No scatter on
// the open pedestrian line or under the lit call panel.
export function arcadeFoot(a:Bearing){
  const {b,hand,at,corner,t}=a
  // The ticket arcade has two deep storm shoes on either side of
  // the public opening. Use the street face, clear of the side traps.
  if(a.fine && !corner && b.id===4){
    const edge=b.dry?.6545:.6115
    toe(t,(u,y,d)=>at(u,y,edge+d),b.dry,hand<0)
  }
  const width=b.dry?.526:.6135
  const active=b.dry?(a.flip?hand:-hand):-hand
  for(const s of hands){
    const p=station(t,at(s*width,0,0),[s,0,0])
    if(b.dry)guard(a,p,s===active,s)
    else spill(a,p,s===active,s)
    const ticket=b.id===4&&!corner&&hand<0
    const delivery=corner&&b.plan.street[hand>0?0:1][1]==='repair'
    if(a.fine&&s===active&&(ticket||delivery))p.scrap(.018,-.003,b.dry?1:-1,delivery)
  }
}
