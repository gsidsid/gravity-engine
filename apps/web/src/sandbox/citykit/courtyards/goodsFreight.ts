import { X,Y,Z } from '../../vessel/geometry'
import {
  type Shop,pair,steel,shoe,clamp,alloy,paint,amber,catchRed,canvas,roller,tote,
} from './goodsParts'

// Paired polyurethane load rollers in open slots, a return rod behind
// each heel, and a shared steering axle beneath the hydraulic bottle.
function fork(a:Shop,s:number) {
  const {box,t,body,plate,rod,fine}=a
  const x=s*.231
  box(body,x,.123,.029,.184,.105,.907,.027)
  box(body,x,.118,-.767,.172,.092,.142,.018)
  for(const sign of pair){
    box(body,x+sign*.081,.113,-.555,.025,.113,.373,.009)
    if(fine)box(steel,x+sign*.058,.081,-.566,.018,.073,.243,.012)
  }
  for(const z of [-.488,-.638]){
    roller(a,x,z,.053,.047)
    rod(steel,[x-.101,.053,z],[x+.101,.053,z],.017)
  }
  box(plate,x,.086,.09,.085,.079,.689)
  t.beam(body,[x,.112,.378],[x,.332,.572],.104,.149,fine?.012:0)
  const u=s*.132
  roller(a,u,.672,.106,.049)
  box(clamp,s*.062,.162,.657,.059,.184,.217,.021)
  if(!fine)return
  rod(alloy,[x,.06,-.466],[x,.062,.406],.016)
  box(clamp,x,.124,-.271,.107,.104,.063)
  box(paint,x,.127,-.8,.144,.032,.092)
  box(amber,x,.161,.207,.129,.04,.159)
}

// A short pallet truck locked at the unloaded steering stop. The steel
// toe channel indexes a returnable load carrier and the jack stands on
// its own four fork rollers. The pressure line is visible from the grip.
export function palletPump(a:Shop){
  const {box,t,rod,tube,plate,rim,body,ice,dry,fine}=a
  for(const s of pair)fork(a,s)
  box(rim,0,.234,.469,.643,.083,.217,.017)
  box(body,0,.329,.523,.621,.151,.189,.034)
  rod(alloy,[-.203,.106,.672],[.203,.106,.672],.032)
  t.band(clamp,[0,.174,.67],0,.211,.094,0,.013,fine?18:10,[Y,Z,X])
  box(plate,0,.337,.649,.248,.064,.253,.012)
  box(ice?plate:body,0,.416,.597,.311,.128,.274,.025)
  t.pipe(steel,[0,.413,.608],[0,.509,.608],.084,fine?14:8)
  const p=.909
  t.beam(clamp,[0,.434,.599],[0,1.125,p],.082,.086,.009)
  t.beam(rim,[0,.638,.69],[0,1.071,p-.018],.097,.104,.021)
  for(const s of pair)tube(shoe,[[0,1.058,p-.026],[s*.181,1.154,p+.012],
    [s*.18,1.238,p+.047],[s*.153,1.269,p+.06],[s*.12,1.269,p+.06]],.028)
  rod(shoe,[-.164,1.269,p+.06],[.164,1.269,p+.06],.026)
  rod(catchRed,[0,1.103,p+.034],[0,1.187,p+.064],.017)
  box(catchRed,0,1.19,p+.066,.128,.038,.042,.012)
  // Frost gets an insulated power assist and a covered drive. The
  // pressure gauge and twin bleed nipples stay outside the Copper cover.
  if(ice){
    box(plate,0,.528,.38,.439,.394,.198,.041)
    box(clamp,0,.567,.309,.363,.216,.082)
    for(const s of pair)box(rim,s*.167,.501,.373,.039,.417,.224)
  }else if(dry){
    box(body,0,.39,.451,.487,.098,.201)
    for(const s of pair)box(alloy,s*.183,.44,.451,.079,.069,.113,.013)
  }
  if(!fine)return
  tube(shoe,[[0,1.103,p+.015],[.065,1.05,.884],[.066,.726,.769],
    [.1,.508,.69],[.078,.453,.671]],.011)
  for(const s of pair){
    box(steel,s*.238,.364,.609,.08,.057,.028)
    t.pipe(clamp,[s*.238,.359,.611],[s*.238,.359,.648],.017,6)
    box(shoe,s*.139,.397,.731,.046,.048,.053)
    for(let i=0;i<4;i++)t.band(alloy,[s*(.049+i*.021),1.269,p+.06],-.003,.003,.028,0,0,8)
  }
}

// A reusable stillage. Both fork tunnels clear the loaded jack by 24mm,
// including the return crossbars, with wear shoes under each runner.
export function stillage(a:Shop){
  const {box,plate,body,board,ice,dry,fine}=a
  for(const x of [-.463,0,.463]){
    box(clamp,x,.028,0,.113,.056,1.382,.009)
    box(ice?plate:board,x,.122,0,.133,.196,1.331,.011)
    box(steel,x,.128,.666,.136,.182,.046)
  }
  for(let k=-3;k<=3;k++)box(board,0,.232,k*.196,1.083,.059,.179,.01)
  box(body,0,.279,0,1.047,.041,1.356,.009)
  if(!dry){
    tote(a,0,.299,-.307,.842,ice?.744:.452,.655,true)
    tote(a,0,.299,.363,.886,.542,.565,true)
    if(!ice)tote(a,0,.75,-.306,.751,.385,.608,true)
  }else {
    // Dust-tight roll covers on the water filter returns. A lifting
    // eye and quick twist fitting lie between the paired safety hoops.
    for(const x of [-.221,.221]){
      a.t.turn(body,[x,.298,-.322],[[0,0],[0,.176],[.041,.204],
        [.579,.204],[.629,.171],[.629,0]],fine?28:12,[Y,Z,X])
      for(const y of [.116,.497])a.t.band(steel,[x,.298+y,-.322],-.022,.022,.218,.201,.004,fine?26:12,[Y,Z,X])
      a.t.band(clamp,[x,.925,-.322],-.014,.042,.087,0,.009,fine?16:8,[Y,Z,X])
      if(fine)box(steel,x,.96,-.322,.136,.051,.034)
    }
    tote(a,0,.299,.323,.817,.378,.621,true)
  }
  for(const s of pair){
    const x=s*.307
    // Restrain the front tote separately so the rear cases can be
    // decanted without removing the keeper above the forklift tube.
    const y=dry?.692:.855
    box(canvas,x,y,.341,.059,.028,.713)
    for(const z of [-.008,.685])box(canvas,x,(.2+y)*.5,z,.054,y-.194,.021)
    box(alloy,x,.47,.698,.076,.083,.029,.008)
    if(fine)box(amber,x,.47,.714,.04,.027,.013)
  }
}
