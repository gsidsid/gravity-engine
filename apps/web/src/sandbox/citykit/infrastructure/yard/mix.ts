import { type V, type Axes, X, Y, Z, add, roll } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, across, upright, gasket, oil, down, socket, line } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, clip, cubic, iron,
  scuff, side, spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'
import { bleed, carbon, patch, rust, salt, tangent } from '../aging.ts'
import { isolator, manometer } from '../overhead/pressure.ts'
import { pressureKit } from './pressure.ts'
import { motor, works } from './fittings.ts'
import { rollBender } from './jobsiteBender.ts'

/** Four independent jacks on a rolled frame. The pad centres form a useful
 * lifting template at the edge of a pour. */
export function stands(a:Stock,x:number,z:number,h:number){
  const {g,m,fine,cut}=a
  for(const s of signs){
    g.box(iron,[s*x,h,0],[.117,.104,2*z+.116],cut*.54)
    g.box(m.inlay,[0,h-.039,s*z],[2*x+.019,.083,.091],cut*.43)
    for(const b of signs){
      const p:V=[x*s,0,z*b]
      if(a.frost){
        g.loft(m.inlay,[[0,.094,.097,.023],[.089,.076,.078,.018],[h*.891,.053,.061,.009]],p,upright)
        g.box(m.panel,add(p,[0,.117,0]),[.148,.049,.14],cut*.46)
      }else if(a.dust){
        g.box(m.tread,add(p,[0,.021,0]),[.172,.042,.133],cut*.34)
        g.beam(zinc,add(p,[-.064*s,.021,0]),add(p,[.021*s,h-.119,0]),.026,.069,cut*.23)
      }else g.band(gasket,p,0,.043,.098,0,.007,fine?12:8,upright)
      g.band(zinc,p,.032,h-.039,.039,0,.007,fine?12:8,upright)
      g.band(m.frame,p,h*.29,h+.039,.061,.028,.009,fine?12:8,upright)
      if(!fine)continue
      g.band(m.trim,p,h*.24,h*.43,.071,.027,.009,6,upright)
      g.box(iron,[x*s,h+.051,z*b],[.093,.046,.098],.009)
      bolt(a,[x*s,h+.074,z*b],table,.027)
    }
  }
}

export function pins(x:number,z:number) {
  return signs.flatMap(s=>signs.map(b=>socket('foot-'+(s<0?'l':'r')+(b<0?'b':'f'),[x*s,0,z*b],down)))
}

/** The axial mixer has a hollow rotating drum and welded paddles. A rim
 * gear drives the reduction box. The tilting yoke carries the lower bearing. */
function drum(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?28:12
  stands(a,.612,.436,.247)
  if(frost){
    const p:V=[0,0,-.093]
    g.turn(m.inlay,p,[[.415,0],[.415,.143],[.574,.317],[.693,.471],[1.397,.474],[1.479,.436],[1.479,0]],n,upright)
    g.turn(m.panel,p,[[.631,.367],[.708,.498],[1.302,.501],[1.354,.462]],n,upright)
    for(const s of signs) {
      g.beam(iron,[s*.612,.261,-.423],[s*.524,1.106,-.127],.127,.119,cut)
      g.beam(m.inlay,[s*.612,.261,.413],[s*.521,.915,-.066],.109,.123,cut)
      g.box(m.frame,[s*.479,1.081,-.099],[.189,.151,.271],cut)
      g.band(m.trim,p,1.028+.184*s,1.093+.184*s,.527,.467,.013,n,upright)
      if(fine)bearing(a,[s*.5735,1.081,-.099],side(s),.097,zinc)
    }
    motor(a,[0,1.448,-.104],table,.211,.396,m.inlay)
    g.band(iron,p,1.384,1.467,.521,.399,.014,n,upright)
    g.loft(m.inlay,[[.078,.111,.193,.022,.589],[.474,.119,.186,.031,.544],[.736,.074,.273,.027,.437]],[0,0,0],[Z,Y,[-1,0,0]])
    g.box(oil,[0,.432,.744],[.401,.089,.028],cut)
    const service:V=[0,.969,.453]
    stamp(a,m.frame,service,front,clip(.493,.427,.053),.118,.019)
    if(fine){
      manometer(a,add(service,[-.087,.014,.079]),front,.103)
      vents(a,add(service,[.121,.033,.009]),front,.167,.217,5,zinc)
      for(const j of [1,3,7,21,25]) {
        const {c,axes,w}=tangent(p,upright,.501,n,j,1.201)
        bleed(a,c,axes,.679*w,.234,m.panel,salt)
      }
      line(a,gasket,[[.278,1.21,.177],[.497,1.478,.177],[.357,1.633,-.102],[.113,1.639,-.101]],.032,.088)
    }
    return
  }
  if(dust){
    // Twin horizontal pug shafts. Open top rails double as sack rests.
    g.loft(iron,[[.307,.328,.363,.097],[.718,.499,.58,.149],[1.078,.589,.625,.081]],[0,0,0],upright)
    g.box(m.inlay,[0,.34,0],[1.232,.144,.736],cut)
    g.box(carbon,[0,1.087,0],[1.127,.071,1.076],cut)
    for(const s of signs){
      g.box(m.tread,[s*.576,1.203,0],[.082,.353,1.19],cut)
      g.box(iron,[0,1.178,s*.573],[1.106,.307,.072],cut)
      g.box(zinc,[s*.572,1.354,0],[.128,.071,1.259],cut*.54)
      const shaft:V=[0,1.148,s*.241]
      g.band(m.frame,shaft,-.69,.702,.081,0,.011,n,across)
      g.band(m.trim,shaft,.606*s-.072,.606*s+.072,.159,.057,.014,n,across)
      if(fine)bearing(a,spot(shaft,side(s),0,0,.693),side(s),.097,iron)
      const path:V[]=[]
      const turns=fine?48:21
      for(let j=0;j<=turns;j++){
        const t=j/turns
        path.push(spot(shaft,across,.112*Math.cos(t*6*Math.PI),.112*Math.sin(t*6*Math.PI*s),t-.5))
      }
      braid(a,path,.049,rust,fine?7:5)
      for(const x of [-.426,.327])g.beam(m.inlay,[s*.619,.254,x],[s*.553,1.028,x],.083,.093,cut)
    }
    motor(a,[-.321,.506,-.386],aft,.141,.324,m.inlay)
    const p:V=[0,.872,.583]
    stamp(a,m.inlay,p,front,clip(.884,.311,.022),.141,.017)
    if(fine){
      patch(a,add(p,[.228,.021,0]),front,.212,.181)
      tag(a,add(p,[-.185,.011,.004]),front,.318,'warning')
      for(const s of signs)bolt(a,add(p,[s*.386,0,0]),front,.017)
      for(const x of [-.413,-.079,.437])g.pipe(scuff,[x,1.341,-.592],[x,1.341,.587],.022,8)
    }
    return
  }
  const p:V=[0,1.025,.026],axes=roll(-.401),b:Axes=[axes[2],X,axes[1]]
  const at=(x:number,y:number,z:number)=>spot(p,b,x,y,z)
  g.turn(m.inlay,p,[
    [-.66,0],[-.623,.239],[-.51,.417],[-.37,.487],[.178,.517],[.313,.474],[.637,.298],
    [.703,.293],[.729,.318],[.761,.301],[.761,.261],[.696,.247],[.29,.424],[.14,.462],
    [-.328,.438],[-.5,.306],[-.548,.161],[-.548,0],
  ],n,b)
  g.band(iron,p,-.229,-.094,.556,.452,.013,n,b)
  g.band(iron,p,.105,.162,.528,.467,.007,n,b)
  g.band(m.trim,p,.633,.686,.308,.285,.004,n,b)
  if(fine)for(let j=0;j<8;j++){
    const t=j*Math.PI/4
    const v=(r:number,z:number)=>at(r*Math.sin(t),r*Math.cos(t),z)
    g.beam(j===0?rust:iron,v(.482,.294),v(.294,.646),.027,.019,.004)
    g.pipe(m.trim,v(.462,-.414),v(.52,.146),.013,8)
  }
  g.band(zinc,p,.683,.748,.321,.27,.011,n,b)
  for(const s of signs){
    for(const j of signs)g.beam(m.frame,[.611*s,.211,.407*j],[.61*s,.984,.04],.088,.091,cut*.51)
    g.box(iron,[.623*s,1.017,.038],[.122,.223,.251],cut)
    g.beam(m.inlay,[.57*s,.411,.16],[.584*s,1.012,.022],.094,.091,cut*.47)
    if(fine)bearing(a,[s*.684,1.017,.038],side(s),.101,m.trim)
    g.box(m.frame,at(.527*s,-.051,-.152),[.12,.141,.19],cut,axes)
    g.beam(iron,at(.533*s,-.072,-.157),[.596*s,1.031,.033],.081,.092,cut)
    g.beam(m.trim,at(.238*s,.142,.265),at(.181*s,.237,-.462),.073,.167,cut)
  }
  g.box(m.tread,[0,.291,0],[1.263,.195,.273],cut)
  motor(a,at(.071,-.526,-.076),aft,.176,.313,m.panel)
  isolator(a,[.703,1.019,.039],side(1),.157,m.trim)
  if(!fine)return
  for(let i=0;i<32;i++){
    const t=i*Math.PI/16
    const v=(r:number)=>at(r*Math.cos(t),r*Math.sin(t),-.163)
    g.beam(i===8?rust:scuff,v(.54),v(.589),.038,.081,.006)
  }
  for(const j of signs) {
    const q=at(.087*j,.119,.275)
    g.beam(rust,q,at(.239*j,.224,.18),.041,.074,.005)
    g.pipe(iron,at(.286*j,.066,.631),at(.372*j,.087,.415),.016,7)
  }
  line(a,gasket,[at(-.121,-.619,-.195),[-.407,.397,-.279],[-.597,.512,-.216],[-.601,.842,.014]],.019,.066)
}

/** A line injection pump for filling cracks after a pour. Drive geometry
 * follows the mix. Pistons for slurry, metering screw for dry aggregate. */
function pump(a:Stock) {
  const {g,m,fine,frost,dust,cut}=a,n=fine?18:8
  stands(a,.411,.648,.196)
  g.box(m.frame,[0,.274,0],[.806,.134,1.532],cut)
  const nozzle:V=[0,.452,.898]
  g.box(iron,[0,.343,.642],[.328,.117,.146],cut)
  g.band(m.inlay,[0,.452,.644],-.059,.06,.168,.116,.008,n,front)
  if(fine) {
    g.band(zinc,[0,.452,.644],-.021,.024,.176,.157,.004,n,front)
    for(const j of signs)bolt(a,[.134*j,.343,.715],front,.018)
  }
  g.turn(iron,nozzle,[[-.519,.146],[-.127,.119],[-.067,.121],[-.02,.088],[0,.074],[0,.052],[-.097,.049],[-.118,0]],n,front)
  g.band(scuff,nozzle,-.151,-.089,.141,.094,.009,n,front)
  if(frost){
    g.loft(m.inlay,[[-.728,.184,.316,.046,.539],[-.336,.261,.382,.067,.593],[.523,.21,.314,.037,.561],[.701,.132,.229,.047,.493]],[0,0,0],[Z,Y,[-1,0,0]])
    g.box(m.panel,[0,.841,-.208],[.741,.137,.831],cut)
    for(const s of signs) {
      const q:V=[s*.378,.588,-.134],b=side(s)
      stamp(a,m.panel,q,b,clip(.803,.314,.033),.096,.013)
      if(fine) {
        vents(a,spot(q,b,.132,.026,.016),b,.389,.113,4,iron)
        bleed(a,spot(q,b,-.18,.094),b,.067,.189,m.panel,salt)
      }
    }
    g.pipe(iron,[.014,.693,.522],[.014,.719,.726],.064,a.facets)
    manometer(a,[.014,.718,.758],front,.116)
  }else {
    const bucket:V=[-.064,0,-.432]
    const lift=dust?1.386:1.014
    g.turn(dust?m.tread:m.panel,bucket,[
      [.357,0],[.357,.141],[.584,.169],[lift-.082,.371],[lift,.378],
      [lift,.328],[lift-.091,.311],[.526,.112],[.506,0],
    ],n,upright)
    g.band(iron,bucket,lift-.086,lift-.033,.398,.344,.008,n,upright)
    g.box(m.inlay,[0,.486,-.321],[.417,.337,.636],cut)
    if(fine){
      for(const s of signs){
        const b=side(s)
        const plate:V=[s*.223,.502,-.31]
        stamp(a,iron,plate,b,clip(.483,.219,.02),.056,.011)
        for(const j of signs)bolt(a,spot(plate,b,.176*j,0),b,.017)
        if(s===1)bleed(a,spot(plate,b,.112,.078),b,.051,.145,iron,carbon)
        else vents(a,spot(plate,b,0,0,.011),b,.249,.109,4,zinc)
      }
    }
    if(dust){
      motor(a,[.018,.482,-.118],front,.191,.591,m.tread)
      g.band(zinc,[.018,.482,.467],-.036,.283,.122,.067,.011,n,front)
      for(const s of signs)g.beam(iron,[.411*s,.213,-.61],[.279*s,1.276,-.446],.062,.061,cut)
      line(a,bronzePatina,[[.203,.478,-.427],[.382,.478,-.099],[.382,.478,.392],[.019,.471,.613]],.061,.138)
      if(fine)for(const s of signs)g.pipe(iron,[-.337,lift-.069,-.432+s*.211],[.251,lift-.069,-.432+s*.211],.027,8)
    }else{
      for(const s of signs){
        const p:V=[s*.202,.492,.044]
        motor(a,p,front,.129,.392,m.inlay)
        line(a,scuff,[[s*.202,.492,.355],[s*.202,.492,.549],[s*.038,.452,.619]],.036,.074)
        g.box(iron,[s*.213,.428,.134],[.197,.222,.304],cut)
      }
      for(const s of signs)g.box(iron,[.212*s,.623,.183],[.154,.141,.172],cut)
      g.box(m.frame,[0,.721,.221],[.716,.149,.281],cut)
      manometer(a,[.173,.741,.423],front,.116)
      if(fine)tag(a,[-.122,.736,.366],front,.227,'pressure')
    }
  }
  pressureKit(a)
  if(!fine)return
  const inlet:V=[-.339,.289,.476]
  braid(a,cubic(inlet,[-.58,.223,.672],[-.336,.313,.746],[-.072,.458,.711]),.039,gasket)
  g.band(gasket,nozzle,-.247,-.203,.136,.077,.008,n,front)
  for(let j=0;j<6;j++){
    const t=j*Math.PI/3
    bolt(a,spot(nozzle,front,.119*Math.sin(t),.119*Math.cos(t),-.089),front,.014)
  }
}


function bender(a:Stock) {
  stands(a,.481,.374,.196)
  rollBender(a)
}

export const mix=[
  works('grout-mill',[1.89,1.7,1.89],'Keep the loading lip clear and set the discharge over a catch pan.',[.82,.471,1.152,.861],drum,pins(.612,.436)),
  works('injection-pump',[1.03,1.81,1.39],'Leave space above the feed. Fit the pressure hose to the low nose fitting.',[.721,.432,1.213,.836],pump,
    [...pins(.411,.648),socket('hose',[0,.452,.898],Z)]),
  works('conduit-bender',[1.58,1.28,1.7],'Feed conduit along X. Preserve clear working space at both ends of the material.',[1.719,.816,.716,.583],bender,pins(.481,.374)),
]
