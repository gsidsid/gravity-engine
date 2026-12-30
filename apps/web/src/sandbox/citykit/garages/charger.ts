import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { formedTube, gland, metal, press } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { distributor } from './distributor'
import { dispenser } from './dispenser'
import { salesMark, type Marque, fastCharge } from '../mobility/marques/registry'
import { castText } from '../letterpress/cast'

const dark=metal.carbon(0x242c2f),seal=metal.elastic(0x171c21),tire=metal.elastic(0x2b3030)
const steel=metal.satin(0x88928f),lip=metal.turned(0xb1b09d),stone=metal.grit(0x655e50)
const ivory=metal.ceramic(0xd7d9cb),light=metal.optic(0xb6dfd4),ready=metal.optic(0x4eb288)
const stop=metal.amber(0xaf3921),brass=metal.amber(0xd39b49)

/** DC source, dispenser and spring drum. +Z faces the operator.
 * The plug seats on (-.256,1.151,.468), with 1.569 m to the stance.
 * An unoccupied head still has the connector captured by its lateral
 * catch. The input cabinet is behind it towards -Z, outside the wheel arc. */
export function chargePost(g:Works,theme:PortTheme,level:number,x=0,y=0,z=0,owner:Marque=fastCharge(theme),recessed=false){
  const t=g.g,fine=level===2,mid=level>0
  const ice=theme==='ice',dry=theme==='badlands'
  const at=(u:number,v:number,w:number):V=>[x+u,y+v,z+w]
  const make=salesMark(theme,owner)
  const body=metal.enamel(make.ground)
  const trim=metal.satin(make.edge)
  const dye=metal.ceramic(make.ink)
  const worn=metal.grit(ice?0x8a938e:dry?0x874828:0x5c5d53)
  const box=(m:Coating,a:number,b:number,c:number,w:number,h:number,d:number,r=0)=>
    t.box(m,at(a,b,c),[w,h,d],fine?r:0)
  const face=(m:Coating,a:number,b:number,c:number,w:number,h:number,d:number,r:number)=>{
    if(!fine){box(m,a,b,c-d*.5,w,h,d);return}
    const edge=Math.min(.008,r*.44,d*.41)
    press(t,m,at(a,b,c),[[-d,w,h,r],[-edge,w,h,r],[0,w-edge*2,h-edge*2,r-edge]],3,true)
  }
  const label=(word:string,u:number,v:number,w:number,width:number,h:number,m=ivory)=>
    castText(t,theme,word,width,h,m,Z,(a,b,d)=>at(u+a,v+b,w+d+.0018))
  // Conduit tray behind the operator, with enough room for the
  // disconnect and cabinet doors to open away from the vehicle.
  box(stone,.173,.072,-.119,1.293,.144,.979,.038)
  // The garage-specific shallow switch cabinet backs onto a service
  // niche. Leave the aisle-side doors, handles, latches and their seat
  // planes fixed. Only reduce the hidden depth of the shell and tray.
  const depth=recessed?.296:0,run=recessed?.162:0
  box(dark,.74-run*.5,.119,-2.064,.416-run,.205,3.351,.031)
  box(dark,.749-depth*.5,.194,-3.35,.628-depth,.304,2.112,.036)
  box(body,.733-depth*.5,1.274,-3.35,.595-depth,2.074,2.027,.043)
  box(dye,.741-depth*.5,2.328,-3.349,.678-depth,.12,2.158,.029)
  box(steel,.406,1.53,-.349,.191,2.959,.236,.029)
  dispenser({g,fine,mid,make,at,box,face,body,trim})
  distributor({g,fine,mid,make,at,box,face,body,trim})
  if(!mid){
    box(dark,.147,1.33,.285,.482,.388,.139)
    t.pipe(dye,at(-.256,1.151,.158),at(-.256,1.151,.468),.093,8)
    return
  }
  // An insulated wiper keeps snow away from the connector. Shade the
  // screen at the pit, with a longer brow than in the forest concession.
  if(ice){
    box(dye,.025,2.218,.018,1.057,.132,.926,.025)
    face(dark,.033,2.135,.461,.825,.058,.183,.024)
    box(light,.017,2.112,.393,.631,.021,.066)
    box(trim,.029,2.146,-.156,.83,.17,.326,.019)
  }else if(dry){
    t.beam(trim,at(.028,2.148,-.397),at(.028,2.312,.637),.075,1.11,.012)
    for(const side of [-1,1])
      t.beam(steel,at(.028+side*.394,1.983,.081),at(.028+side*.394,2.249,.48),.041,.042)
  }
  // The emergency cut-off sits away from the plug latch. A single
  // molded return on the reader shadows both the amount and the key.
  face(seal,.15,1.324,.306,.507,.512,.097,.054)
  face(lip,.15,1.338,.335,.476,.44,.068,.048)
  face(dark,.15,1.365,.355,.433,.348,.056,.035)
  face(ready,.282,1.233,.368,.096,.017,.024,.007)
  face(tire,.144,.983,.294,.448,.13,.073,.035)
  t.pipe(brass,at(.301,.824,.228),at(.301,.824,.327),.068,12)
  t.pipe(stop,at(.301,.824,.314),at(.301,.824,.369),.045,12)
  // The price is the single instruction the operator needs. The lower
  // reader has a contactless symbol and the upper row shows available
  // current, one segment per phase.
  label('24 C / KWH',.14,1.363,.355,.391,.057,light)
  for(let i=0;i<9;i++)box(i<6?ready:steel,-.004+i*.037,1.479,.354,.027,.021,.007)
  if(fine){
    box(dark,.013,.989,.296,.116,.077,.011,.014)
    for(let j=0;j<3;j++)box(j===1?ready:lip,.011,.963+.022*j,.301,.065+.012*j,.008,.006)
    for(let j=0;j<3;j++)box(steel,.23+.028*j,.987,.296,.008,.031+j*.014,.007)
  }
  // The connector profile and its insulated grip share one plug axis.
  // The cable strain relief hooks below it and clears the reader slot.
  const plug=at(-.256,1.151,0)
  t.turn(seal,plug,[[.209,0],[.209,.141],[.278,.141],[.327,.116],[.327,.088]],fine?22:9,[Z,X,Y])
  t.turn(lip,plug,[[.304,.112],[.341,.111],[.354,.097],[.354,.058]],fine?20:9,[Z,X,Y])
  t.turn(dye,plug,[[.324,0],[.324,.082],[.389,.084],[.451,.071],[.468,.044],[.468,0]],fine?20:9,[Z,X,Y])
  t.beam(dye,at(-.256,1.151,.406),at(-.256,.934,.502),.084,.099,.012)
  t.beam(tire,at(-.256,1.097,.447),at(-.256,.957,.513),.092,.095,.019)
  box(brass,-.256,1.238,.404,.038,.035,.078,.008)
  if(fine){
    t.pipe(dark,at(-.257,.954,.498),at(-.374,.802,.511),.042,10,.034)
    gland(t,at(-.36,.818,.511),[.6,.8,0],.034,10)
  }
  if(fine){
    formedTube(t,steel,[at(.429,1.823,-2.619),at(.435,1.832,-1.02),at(.435,2.603,-.986),
      at(.426,2.603,-.388)],.038,.154,9)
  }
  const lead:V[]=[at(-.575,2.972,-2.201),at(-.624,2.755,-2.024),at(-.663,2.594,-1.37),
    at(-.69,2.625,.409),at(-.702,2.431,.548),at(-.66,.641,.548),at(-.507,.629,.533),
    at(-.351,.83,.51),at(-.256,.955,.502)]
  formedTube(t,seal,lead,ice?.037:.031,.074,fine?10:6)
  if(fine){
    for(const h of [2.176,1.969])gland(t,at(-.655-(h-.627)*.024,h,.548),Y,.037,9)
    if(dry)box(worn,.747-depth*.5,.429,-2.319,.474-depth,.184,.055,.029)
    for(let i=0;i<(ice?2:3);i++){
      const count=ice?2:3,pitch=1.934/count
      const zz=-2.383-(i+.5)*pitch
      box(dark,.439,1.291,zz,.091,1.879,pitch-.037,.021)
      box(ice?ivory:steel,.392,1.253,zz,.066,1.718,pitch-.082,.023)
      for(let j=0;j<(ice?4:11);j++)box(steel,.349,.583+.047*j,zz,.049,.027,pitch-.181)
      box(tire,.342,1.535,zz+pitch*.32,.061,.268,.049,.013)
    }
  }
  // Guard posts are socketed into the concrete, with replaceable tyres.
  for(const s of [-1,1]){
    const a=.675*s,b=s<0?.227:.519
    t.pipe(stone,at(a,0,b),at(a,.144,b),.137,8)
    t.pipe(dye,at(a,.113,b),at(a,.829,b),.089,9)
    for(const v of [.54,.729])t.pipe(tire,at(a,v,b),at(a,v+.083,b),.101,10)
    if(fine)t.pipe(lip,at(a,.805,b),at(a,.851,b),.092,11,.074)
  }
}
