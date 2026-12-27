// Weather seals, incoming power and the common street-facing wayfinding
// blade. The three towers have independent stiffening and water paths.
import { type V } from '../../vessel/geometry'
import { at, back, cast, dark, gun, nickel, rivet, side, steel } from '../mobility/machining.ts'
import { bleed, chip, fretting } from '../mobility/yardwear.ts'
import { forward, signs, vertical } from './fabrication.ts'
import { chalk, cord, tint } from './joinery.ts'
import { type Lift, amber, label, lead, ochre, soot, strand } from './marketLiftStock.ts'
import { rainTower } from './marketLiftRain.ts'
import { snowTower } from './marketLiftSnow.ts'
import { dustTower } from './marketLiftDust.ts'

function blade(a:Lift) {
  const {g,skin,edge,frame,light,fine}=a
  g.box(frame,[2.468,7.529,3.93],[.122,2.559,.142],fine?.014:0)
  g.box(gun,[2.219,7.497,3.969],[.782,2.386,.239],.046)
  g.box(edge,[2.211,7.49,4.066],[.705,2.271,.108],fine?.021:0)
  g.box(soot,[2.211,7.49,4.128],[.623,2.176,.053],.015)
  for(let j=0;j<4;j++)label(a,[2.212,8.169-.467*j,4.1545],'LIFT'[j],.371,light)
  for(const d of signs){
    g.box(skin,[2.218,7.484+d*1.093,3.958],[.822,.109,.36],fine?.013:0)
    g.box(nickel,[2.199+d*.267,7.49,4.158],[.022,2.082,.023])
    if(fine)for(let j=0;j<10;j++)rivet(a,[2.199+d*.267,6.557+.207*j,4.1695],forward,.009)
  }
  for(let j=0;j<4;j++)g.box(j===2?amber:cast,[2.218,6.563+j*.029,4.16],[.253,.012,.019])
  if(fine){
    fretting(a.shop,[2.489,6.692,4.1545],forward,.012,.383,8,113)
    chip(a.shop,[2.131,8.569,4.138],forward,.125,.032,115)
  }
}

// East service cutoff. The same socket receives a heater branch, a pump
// or a rainwater probe. The cable ladder terminates at the motor plinth.
function isolator(a:Lift) {
  const {g,fine,skin,frame}=a
  const b=side(1),p:V=[2.598,1.481,.32]
  const q=(x:number,y:number,d=0)=>at(p,b,x,y,d)
  g.box(gun,q(0,0,-.251),[.467,.958,1.28],.039,b)
  g.box(skin,q(0,0,-.036),[.072,.896,1.213],fine?.018:0,b)
  g.box(frame,q(0,.58,.027),[.131,.947,.072],fine?.011:0,b)
  g.box(dark,q(-.139,.298,.011),[.04,.487,.293],fine?.011:0,b)
  label(a,q(-.139,.32,.031),'M04',.125,chalk,b)
  g.box(steel,q(.217,.164,.018),[.046,.121,.636],fine?.008:0,b)
  g.box(ochre,q(.217,.292,.061),[.056,.069,.193],fine?.008:0,b)
  for(let i=0;i<6;i++)g.box(lead,q(-.071,-.159-i*.056,.014),[.048,.543,.027],0,b)
  for(const d of signs){
    const z=.311+d*.154
    g.pipe(d===1?lead:frame,[2.408,1.973,z],[2.408,9.137,z],.048,fine?12:6)
    for(const y of [2.202,3.316,4.917,6.483,8.677]){
      g.box(gun,[2.304,y,z],[.403,.073,.169])
      if(fine)g.band(nickel,[2.408,y,z],-.047,.047,.068,.034,.006,12,vertical)
    }
    if(!fine)continue
    cord(g,strand,q(d*.279,-.579,-.184),q(d*.228,-1.21,-.211),q(d*.14,-1.302,-.384),q(.134*d,-1.027,-.469),.024)
    for(const h of [.487,-.521])rivet(a,q(.381*d,h),b,.024)
  }
  if(fine){
    bleed(a.shop,q(-.162,.155),b,.187,.167,172)
    chip(a.shop,q(-.198,-.537),b,.279,.035,239)
  }
}

function rear(a:Lift) {
  const {g,frame,skin,fine,ice,dry}=a
  g.box(frame,[0,4.506,-3.732],[4.295,8.978,.157])
  for(let j=0;j<3;j++){
    const y=1.528+2.922*j
    for(const d of signs)g.box(tint(skin,.814+.067*j),[1.039*d,y,-3.867],[2.047,2.854,.149],fine?.022:0)
    g.box(frame,[0,y+1.352,-3.929],[4.486,.213,.193])
    if(j===0){
      g.box(gun,[.057,1.418,-3.979],[2.869,2.387,.197],.027)
      for(const s of signs) {
        g.box(frame,[.057+s*.681,1.428,-4.073],[1.329,2.249,.086],fine?.017:0)
        g.box(cast,[.057+s*.172,1.223,-4.132],[.066,.393,.082],fine?.013:0)
        if(fine)for(const h of [.623,1.423,2.228])g.box(nickel,[.057+s*1.314,h,-4.131],[.147,.194,.046],.008)
      }
      label(a,[.621,1.92,-4.116],'LOCK',.127,ochre,back)
    }else{
      const n=ice?3:dry?7:5
      for(let k=0;k<n;k++)g.box(k%2?a.edge:frame,[0,y-.793+k*1.654/n,-3.977],[3.842,.677/n,.164],fine?.011:0)
    }
  }
}

export function enclosure(a:Lift) {
  const {g,frame,ice,dry}=a
  for(const s of signs){
    g.box(frame,[s*2.101,4.501,-1.26],[.098,8.963,4.994])
    for(const h of [.461,3.14,4.877,7.999])g.box(frame,[s*2.043,h,-.746],[.118,.129,.215])
  }
  rear(a)
  isolator(a)
  if(ice)snowTower(a)
  else if(dry)dustTower(a)
  else rainTower(a)
  blade(a)
}
