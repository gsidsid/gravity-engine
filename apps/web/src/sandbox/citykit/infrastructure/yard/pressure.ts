import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, gasket, line } from '../stock.ts'
import {
  aft, bolt, bronzePatina, chevrons, clip, iron, pinhead, scuff, side, slip, stamp,
  table, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, rust, salt } from '../aging.ts'
import { isolator } from '../overhead/pressure.ts'

/** Pulsation damper on the delivery header, with a hand-operated bypass
 * back into the mix, above the two independently isolated piston pumps. */
function twin(a:Stock){
  const {g,m,cut,fine,facets}=a
  const p:V=[-.239,0,.187]
  g.turn(m.inlay,p,[[.747,.049],[.838,.066],[.901,.125],[1.209,.124],[1.263,.103],[1.314,.051],[1.318,0]],facets,upright)
  for(const h of [.938,1.201])g.band(iron,p,h-.024,h+.019,.139,.108,.006,facets,upright)
  g.pipe(m.trim,[-.239,1.304,.187],[-.239,1.369,.187],.031,8)
  g.pipe(iron,[-.239,.688,.187],[-.239,.887,.187],.059,8)
  line(a,scuff,[[-.237,.841,.193],[-.244,.859,.519],[-.248,.462,.598],[-.072,.467,.654]],.033,.088)
  line(a,bronzePatina,[[-.277,.858,.522],[-.384,.863,.522],[-.398,.874,-.174],[-.289,.844,-.223]],.026,.084)
  isolator(a,[-.245,.849,.514],front,.103,m.accent)
  for(const s of signs) {
    const q:V=[.357*s,.362,.257]
    g.beam(m.frame,q,[.301*s,.662,.239],.071,.044,cut*.37)
    g.box(m.inlay,[.369*s,.337,.272],[.102,.092,.357],cut*.35)
    if(fine){
      pinhead(a,[.422*s,.337,.294],side(s),.018)
      for(const j of signs)bolt(a,add(q,[0,.022,.131*j]),table,.019)
    }
  }
  if(!fine)return
  // Two rails leave the pour opening clear and support a bag breaker.
  for(const j of signs)g.pipe(zinc,[-.368,.939,-.432+j*.121],[.241,.939,-.432+j*.121],.014,8)
  for(let j=0;j<6;j++){
    const x=-.219+j*.062
    g.beam(iron,[x,.932,-.592],[x-.019,.932,-.27],.026,.015)
  }
  g.band(m.trim,p,.786,.826,.076,.042,0,8,upright)
  tag(a,[.052,.267,.769],front,.257,'warning')
}

/** Heater recirculation loop and lift-out strainer fitted to the insulated
 * hose fill port. The saddle protects the gauge when loading the sled. */
function cold(a:Stock){
  const {g,m,cut,fine}=a
  const p:V=[0,.93,-.419]
  g.band(m.frame,p,-.051,.132,.234,.179,.014,a.facets,upright)
  g.band(m.inlay,p,.114,.163,.273,.151,.011,a.facets,upright)
  g.band(m.trim,p,.027,.101,.182,.157,.005,a.facets,upright)
  for(let i=-2;i<=2;i++){
    const x=i*.054,d=Math.sqrt(.164*.164-x*x)
    g.pipe(i===0?iron:zinc,[x,1.015,-.419-d],[x,1.015,-.419+d],.009,6)
  }
  for(const s of signs){
    g.pipe(m.trim,[.157*s,1.047,-.479],[.157*s,1.153,-.477],.017,7)
    g.pipe(m.inlay,[.157*s,1.148,-.479],[.157*s,1.148,-.367],.021,7)
    g.pipe(m.trim,[.157*s,1.147,-.368],[.157*s,1.045,-.369],.017,7)
    const x=s*.397
    line(a,iron,[[x,.274,-.607],[x,.874,-.596],[.296*s,1.038,-.584],[.143*s,1.043,-.568]],.028,.086)
    g.box(m.trim,[x,.842,-.595],[.1,.074,.126],cut*.42)
    if(fine)bolt(a,[x+.05*s,.842,-.595],side(s),.019)
  }
  g.box(m.inlay,[0,.991,.057],[.588,.234,.254],cut)
  const q:V=[0,1.027,.209]
  stamp(a,m.panel,q,front,clip(.553,.232,.027),.081,.009)
  g.box(m.frame,[0,1.163,.083],[.573,.091,.307],cut*.62)
  for(const s of signs)line(a,bronzePatina,[[s*.196,1.071,.089],[s*.368,1.071,.086],[s*.411,.832,.361],[s*.411,.469,.372],[s*.204,.45,.434]],.019,.073)
  line(a,zinc,[[-.302,.312,.539],[-.317,.869,.479],[.267,.881,.488],[.326,.293,.521]],.027,.083)
  if(!fine)return
  vents(a,[-.069,1.021,.227],front,.262,.117,4,iron)
  tag(a,[.146,1.047,.213],front,.141,'isolation')
  bleed(a,[.197,1.027,.209],front,.054,.077,m.panel,salt)
  g.pipe(m.trim,[-.214,.691,-.714],[.203,.691,-.714],.036,9)
  for(const j of signs)g.pipe(iron,[.183*j,.594,-.657],[.183*j,.697,-.716],.047,8)
}

/** Eccentric shaker supported by a triangular bracket. A separate air
 * reservoir holds pressure while the screw is clearing the hopper. */
function dry(a:Stock){
  const {g,m,fine,cut,facets}=a
  const q:V=[-.279,.903,-.429]
  g.box(m.frame,q,[.151,.243,.359],cut)
  g.band(iron,q,-.164,-.044,.118,0,.011,facets)
  g.band(m.accent,q,-.191,-.106,.102,0,.009,facets)
  g.beam(zinc,[-.393,.262,-.247],[-.37,.918,-.34],.069,.086,cut*.4)
  g.beam(iron,[-.409,.272,-.673],[-.357,.86,-.496],.063,.073,cut*.41)
  const p:V=[-.201,.779,.134]
  g.band(m.inlay,p,-.237,.293,.107,0,.014,facets,front)
  for(const j of signs){
    g.band(m.trim,p,.141*j-.017,.141*j+.017,.119,.096,.005,facets,front)
    g.beam(iron,[-.328,.298,.134+.141*j],[-.239,.778,.134+.141*j],.043,.057,cut*.39)
  }
  line(a,bronzePatina,[[-.208,.77,.396],[-.205,.767,.493],[-.15,.481,.523],[-.021,.469,.599]],.027,.062)
  line(a,bitumen,[[-.405,.892,-.424],[-.451,.655,-.364],[-.361,.444,-.103],[-.269,.764,.049]],.019,.087)
  if(!fine)return
  g.band(scuff,p,.271,.318,.076,.039,.004,14,front)
  for(let j=0;j<6;j++) {
    const t=Math.PI*j/3
    bolt(a,add(q,[-.191,.079*Math.sin(t),.079*Math.cos(t)]),side(-1),.011)
  }
  const frame:V=[-.411,.31,-.028]
  stamp(a,m.tread,frame,side(-1),clip(.633,.124,.026),.093,.007)
  chevrons(a,[-.416,.307,-.061],side(-1),.312,.071,7,m.accent)
  for(const s of signs)bolt(a,add(frame,[0,0,.244*s]),side(-1),.016)
  for(let j=-2;j<=2;j++){
    const x=-.064+.103*j
    g.box(j===1?rust:bluing,[x,1.336,-.432],[.027,.033,.489],cut*.26)
  }
}

export function pressureKit(a:Stock){
  const {g,m,fine}=a
  if(a.frost)cold(a)
  else if(a.dust)dry(a)
  else twin(a)
  // Removable drip tray tucked under the hose connector.
  g.box(iron,[0,.223,.798],[.481,.028,.19],a.cut*.29)
  for(const x of signs)g.box(scuff,[x*.229,.251,.795],[.021,.062,.199],a.cut*.29)
  g.box(m.inlay,[0,.246,.885],[.478,.047,.026],a.cut*.21)
  if(fine)for(let j=-4;j<=4;j++)g.box(j===1?rust:bluing,[.041*j,.238,.811],[.017,.009,.119],.002)
  // Hose rails terminate at a replaceable seal, short of the mating face.
  g.band(gasket,[0,.452,.898],-.021,-.012,.094,.061,0,a.facets,front)
  for(const s of signs){
    g.box(m.frame,[.154*s,.412,.726],[.037,.138,.207],a.cut*.41)
    g.pipe(zinc,[.162*s,.43,.756],[.167*s,.493,.831],.018,8)
    if(fine)bolt(a,[.1725*s,.428,.711],side(s),.018)
  }
  if(fine) {
    const panel:V=[0,.266,-.77]
    stamp(a,m.trim,panel,aft,clip(.629,.095,.016),.06,.004)
    for(const s of signs)pinhead(a,add(panel,[.256*s,0,0]),aft,.016)
    tag(a,[.079,.269,-.773],aft,.201,'warning')
    bleed(a,[-.249,.265,-.77],aft,.027,.022,m.trim,carbon)
    g.pipe(slip,[-.207,.287,.719],[-.21,.292,.827],.024,8)
  }
}
