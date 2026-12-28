import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { captive, formedTube, gland, metal, press } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { signature } from '../merchants/lettering'
import { merchant } from '../merchants/shops'
import { castText } from '../letterpress/cast'

const dark=metal.carbon(0x242c2f),seal=metal.elastic(0x171c21),tire=metal.elastic(0x2b3030)
const steel=metal.satin(0x88928f),lip=metal.turned(0xb1b09d),stone=metal.grit(0x655e50)
const ivory=metal.ceramic(0xd7d9cb),light=metal.optic(0xb6dfd4),ready=metal.optic(0x4eb288)
const stop=metal.amber(0xaf3921),brass=metal.amber(0xd39b49)

/** DC source, dispenser and spring drum. +Z faces the operator.
 * The plug seats on (-.256,1.151,.468), with 1.569 m to the stance.
 * An unoccupied head still has the connector captured by its lateral
 * catch. The input cabinet is behind it towards -Z, outside the wheel arc. */
export function chargePost(g:Works,theme:PortTheme,level:number,x=0,y=0,z=0){
  const t=g.g,fine=level===2,mid=level>0
  const ice=theme==='ice',dry=theme==='badlands'
  const at=(u:number,v:number,w:number):V=>[x+u,y+v,z+w]
  const body=metal.enamel(ice?0xcdcdc2:dry?0xa75935:0x385e58)
  const dye=metal.ceramic(ice?0xd58536:dry?0xe2c692:0xc9cbbc)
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
  box(dark,.74,.119,-2.064,.416,.205,3.351,.031)
  box(dark,.749,.194,-3.35,.628,.304,2.112,.036)
  box(body,.733,1.274,-3.35,.595,2.074,2.027,.043)
  box(dye,.741,2.328,-3.349,.678,.12,2.158,.029)
  box(steel,.406,1.53,-.349,.191,2.959,.236,.029)
  box(body,.033,1.151,-.105,.867,1.938,.585,.054)
  face(dark,.033,1.261,.247,.819,1.485,.119,.064)
  face(dye,.033,1.795,.305,.777,.294,.093,.054)
  if(!mid){
    box(steel,-.107,2.919,-.353,1.116,.184,.226)
    box(steel,-.574,2.993,-1.353,.159,.155,2.166)
    box(dark,.147,1.33,.285,.482,.388,.139)
    return
  }
  box(steel,.031,.222,-.083,.953,.169,.694,.019)
  box(seal,.026,.342,.177,.887,.127,.142,.022)
  face(steel,.028,2.114,.307,.974,.079,.745,.035)
  // Frost has a heated rain lip and insulated dry coupler. The quarry
  // yard uses a deeper solar shade with a removable filter cassette.
  if(ice){
    box(dye,.025,2.209,.018,1.057,.132,.926,.025)
    face(dark,.033,2.095,.461,.825,.058,.183,.024)
    box(light,.017,2.059,.393,.631,.021,.066)
    face(body,.012,.651,.28,.767,.371,.098,.036)
  }else if(dry){
    t.beam(dye,at(.028,2.134,-.397),at(.028,2.294,.647),.075,1.11,.012)
    for(const side of [-1,1])
      t.beam(steel,at(.028+side*.394,1.983,.081),at(.028+side*.394,2.233,.48),.041,.042)
    face(stone,.032,.613,.286,.642,.239,.082,.026)
  }else{
    face(body,.031,.718,.269,.705,.353,.094,.036)
    box(dye,-.413,1.516,-.097,.057,1.198,.502,.014)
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
  signature(g,merchant(theme,'CHARGE'),at(.035,1.803,.313),.611,.168,.012,fine?2:1,'seal',Z,dark)
  // The price is the single instruction the operator needs. The lower
  // reader has a contactless symbol and the upper row shows available
  // current, one segment per phase.
  label('24 C / KWH',.14,1.363,.355,.391,.057,light)
  for(let i=0;i<9;i++)box(i<6?ready:steel,-.004+i*.037,1.479,.354,.027,.021,.007)
  if(fine){
    box(dark,.013,.989,.296,.116,.077,.011,.014)
    for(let j=0;j<3;j++)box(j===1?ready:lip,.011,.963+.022*j,.301,.065+.012*j,.008,.006)
    for(let j=0;j<3;j++)box(steel,.23+.028*j,.987,.296,.008,.031+j*.014,.007)
    for(const a of [-.329,.376])for(const b of [1.908,.581])captive(t,at(a,b,b>1?.299:.241),.032,false)
    for(let j=0;j<7;j++)
      box(seal,-.057,.563+.027*j,.28,.335,.012,.022)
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
  // Steel swing arm on a coaxial column. The cabin plug hangs from a
  // separate guide, so the contact cable cannot foul the pivot.
  t.pipe(dark,at(.41,2.741,-.348),at(.41,3.298,-.348),.159,12)
  t.pipe(steel,at(.41,2.953,-.348),at(.41,3.147,-.348),.181,12)
  t.beam(body,at(.407,3.043,-.349),at(-.569,3.043,-.583),.179,.137,.017)
  t.pipe(lip,at(-.574,2.881,-.583),at(-.574,3.219,-.583),.128,12)
  box(steel,-.574,3.012,-1.353,.165,.164,1.666,.027)
  const drum=at(-.573,2.997,-2.227)
  t.turn(dark,drum,[[-.174,0],[-.174,.244],[.173,.244],[.173,0]],fine?18:8)
  if(fine){
    for(const s of [-1,1]){
      t.pipe(dye,at(-.573+s*.128,2.997,-2.227),at(-.573+s*.192,2.997,-2.227),.265,20)
      t.pipe(steel,at(-.573+s*.186,2.997,-2.227),at(-.573+s*.228,2.997,-2.227),.082,12)
    }
    box(dark,-.573,3.11,-1.342,.106,.051,.923,.014)
    for(let j=0;j<3;j++)box(brass,-.576,3.125,-.987-j*.327,.143,.048,.039)
    formedTube(t,steel,[at(.429,1.823,-2.619),at(.435,1.832,-1.02),at(.435,2.603,-.986),
      at(.426,2.603,-.388)],.038,.154,9)
  }
  const lead:V[]=[at(-.575,2.972,-2.201),at(-.624,2.755,-2.024),at(-.663,2.594,-1.37),
    at(-.69,2.625,.409),at(-.702,2.431,.548),at(-.66,.641,.548),at(-.507,.629,.533),
    at(-.351,.83,.51),at(-.256,.955,.502)]
  formedTube(t,seal,lead,ice?.037:.031,.074,fine?10:6)
  if(fine){
    for(const h of [2.176,1.969])gland(t,at(-.655-(h-.627)*.024,h,.548),Y,.037,9)
    if(dry)box(worn,.747,.429,-2.319,.474,.184,.055,.029)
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
