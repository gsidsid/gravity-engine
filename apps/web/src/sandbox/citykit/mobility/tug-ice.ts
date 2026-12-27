// Tracked cold-chain tug. A cut-down compressor front accepts a removable
// insulated trunk and a separate cell for hot deliveries. Valve train on
// the working side, sliding cover with opening below the lintel opposite.
import { type Axes,type V,X } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Yard,nose,pair,wire } from './coachwork.ts'
import { at,back,cast,dark,die,gun,nickel,ram,rect,rivet,screw,shade,side,steel,top,type XY } from './machining.ts'
import { ash,amber,chalk,docket,primer,tar,tin } from './fleet.ts'
import { induction } from './tramline.ts'
import { gauge,stamp } from './waybill.ts'
import { bleed,fretting,rust } from './yardwear.ts'

const jacket=metal.ceramic(0x8a9699), blue=metal.enamel(0x425764)
const cool=metal.ceramic(0x657479), felt=metal.elastic(0x263745)
const patch=metal.enamel(0x555659),steelBlue=metal.satin(0x394952)

function lockers(a:Yard){
  const {g,fine,tube}=a
  g.loft(steelBlue,[[-1.148,.514,.289,.077,0,1.204],[-.932,.65,.474,.113,0,1.168],
    [.107,.646,.537,.104,0,1.199],[.286,.572,.457,.089,0,1.157]],[0,0,0],nose)
  const path:XY[]=[[-.66,-.281],[-.485,-.393],[.564,-.393],[.661,-.223],
    [.626,.286],[.47,.415],[-.329,.387],[-.648,.211]]
  for(const s of pair) {
    const p:V=[s*.678,1.17,-.444],b=side(s)
    die(a,gun,p,b,path,.194,.047,fine?4:1)
    die(a,blue,at(p,b,0,0,.027),b,path.map(([x,y])=>[x*.963,y*.932]),.052,.037,fine?4:1)
    if(s===1) {
      // A scuffed sliding shutter. The locking bar drops into the sill.
      die(a,cool,at(p,b,.071,-.017,.043),b,rect(.896,.579),.058,.033,fine?4:1)
      g.box(gun,at(p,b,-.266,-.018,.032),[.083,.057,.689],.007,b)
      g.box(jacket,at(p,b,.081,.138,.06),[.053,.796,.082],.007,b)
      for(const k of pair){
        g.box(cast,at(p,b,0,.346*k,.026),[.064,1.069,.047],.005,b)
        if(fine)for(let j=0;j<7;j++)screw(a,at(p,b,j*.143-.434,.346*k,.058),b,.021)
      }
      if(!fine)continue
      docket(a,at(p,b,.108,-.042,.056),b,.481,.129,'SEALED')
      tube(steel,[at(p,b,-.269,.067,.053),at(p,b,-.36,.058,.122),
        at(p,b,-.375,-.122,.128),at(p,b,-.284,-.137,.035)],.021,.033)
      for(let j=0;j<7;j++) {
        const o=at(p,b,.072+j*.057,-.206,.043)
        g.box(j===2?ash:tin,o,[.032,.029,.096],.004,b)
      }
      rust(a,at(p,b,-.123,-.226,.043),b,.188,.087,317)
      bleed(a,at(p,b,.411,.24,.043),b,.404,.039,967)
      continue
    }
    // Field-replaceable condensate traps behind a folding pipe rail.
    for(let i=0;i<3;i++) {
      const u=i*.241-.102
      const q=at(p,b,u,-.146,.057)
      g.turn(i===1?jacket:tin,q,[[-.129,0],[-.123,.067],[-.091,.081],[.192,.082],
        [.207,.072],[.24,.048],[.259,0]],fine?22:7,top)
      g.band(felt,q,.107,.159,.091,.065,.005,fine?18:7,top)
      g.pipe(nickel,at(q,top,0,0,.209),at(q,top,0,0,.353),.029,fine?16:6)
      if(!fine)continue
      g.band(amber,q,-.031,.008,.085,.067,.002,18,top)
      g.band(gun,q,.271,.315,.047,0,.005,8,top)
      g.pipe(steel,at(q,top,0,0,-.082),at(p,b,u,-.349,.045),.023,12)
    }
    g.pipe(steel,at(p,b,-.484,.163,.077),at(p,b,.427,.183,.076),.044,fine?16:7)
    const dial=at(p,b,-.394,.017,.103)
    g.box(tar,at(dial,b,0,0,-.051),[.166,.213,.284],.021,b)
    gauge(a,at(dial,b,0,0,.054),b,.089)
    tube(cast,[at(p,b,-.463,-.23,.037),at(p,b,-.39,-.134,.165),
      at(p,b,.462,-.173,.158),at(p,b,.527,-.244,.016)],.024,.071)
    if(!fine)continue
    for(const sign of pair){
      const c=at(p,b,.443*sign,-.249,.052)
      die(a,cast,c,b,rect(.131,.131),.054,.017)
      for(const t of pair)screw(a,at(c,b,.027*t,.031),b,.019)
    }
    docket(a,at(p,b,.034,.292,.043),b,.531,.088,'COOLANT',steelBlue)
    tube(wire,[at(dial,b,0,-.093,.008),at(p,b,-.27,-.267,.131),
      at(p,b,.387,-.314,.069),at(p,b,.436,-.211,.021)],.017,.054)
  }
  // Roof overhangs the gasket at the rear. A continuous shear fold braces
  // the uphill edge. Heat traces and folding handles sit on separate ribs.
  g.box(felt,[0,1.647,-.367],[1.137,.123,1.367],.026)
  g.loft(jacket,[[-1.131,.41,.048,.02,0,1.62],[-.966,.627,.067,.042,0,1.678],
    [.156,.61,.09,.041,0,1.711],[.313,.531,.076,.026,0,1.674]],[0,0,0],nose)
  for(const s of pair){
    const x=s*.423
    g.beam(gun,[x,1.702,-1.024],[x,1.796,.198],.092,.099,fine?.012:0)
    tube(nickel,[[x,1.7,-.901],[x,1.88,-.856],[x,1.936,-.124],[x,1.712,.013]],.028,.063)
    if(!fine)continue
    for(let j=0;j<7;j++){
      const z=-.832+j*.137
      const c:V=[s*.521,1.737+.05*(z+.832),z]
      g.box(j===2?patch:cool,c,[.094,.046,.098],.008)
      rivet(a,at(c,top,0,0,.023),top,.011)
    }
    g.box(amber,[x,1.897,-.571],[.069,.061,.051],.004)
    g.pipe(steel,[s*.503,1.362,-.921],[s*.512,1.461,-1.168],.028,14)
  }
  const p:V=[0,1.228,-1.169]
  die(a,jacket,p,back,rect(.918,.461),.092,.029,fine?3:1)
  docket(a,at(p,back,.041,.022,.014),back,.629,.196,'NORTH 8',blue)
  if(!fine)return
  rust(a,at(p,back,-.225,-.157),back,.242,.073,311)
  for(const k of pair)for(const j of pair)screw(a,at(p,back,k*.407,j*.163),back,.024)
  for(let j=0;j<5;j++) {
    const x=-.241+j*.121
    g.beam(steel,[x,1.737,-.951],[x,1.802,.126],.026,.049,.003)
  }
}

function plant(a:Yard){
  const {g,m,tube,fine}=a
  g.loft(blue,[[.232,.644,.289,.063,0,.964],[.483,.618,.317,.069,0,.981],
    [.879,.576,.273,.059,0,.934],[1.134,.519,.197,.057,0,.87],
    [1.232,.433,.129,.046,0,.842]],[0,0,0],nose)
  const c:V=[0,.817,1.254]
  die(a,gun,c,nose,rect(.803,.198),.116,.023,fine?3:1)
  g.box(steel,at(c,nose,0,.071,.033),[.826,.043,.112],.008)
  const r:V=[.156,.827,1.282]
  die(a,dark,r,nose,rect(.362,.086),.044,.011,fine?3:1)
  g.box(m.glow,r,[.318,.036,.021],.003)
  for(const s of pair){
    const x=s*.721
    g.box(steelBlue,[x,.626,-.006],[.104,.094,2.29],.011)
    g.box(m.inlay,[x,.727,.027],[.081,.141,2.097],.013)
    g.beam(ash,[x,.727,.284],[s*.591,.939,.478],.087,.113,.009)
    if(!fine)continue
    for(let i=0;i<7;i++){
      const o:V=[s*.776,.647,i*.325-.965]
      g.box(i===5?amber:cast,o,[.042,.122,.166],.015)
      for(const d of pair)screw(a,at(o,side(s),.051*d,0,.021),side(s),.019)
    }
    g.pipe(nickel,[s*.473,.777,1.136],[s*.651,.792,1.067],.044,16)
    g.box(steel,[s*.634,.749,1.081],[.168,.167,.184],.016)
    g.box(amber,[s*.645,.778,1.176],[.104,.028,.015])
  }
  // Cross-flow fan bank is driven from the inside of the insulated trunk.
  const o:V=[-.354,1.323,.677]
  induction(a,o,side(1),.173,.675,blue)
  g.band(steel,o,-.176,.026,.217,0,.019,fine?34:10,side(1))
  g.box(steelBlue,[-.411,1.2,.69],[.281,.261,.38],.019)
  g.box(jacket,[.354,1.196,.674],[.306,.266,.464],.022)
  for(const j of pair){
    tube(steel,[[j*.472,1.189,.541],[j*.483,1.604,.471],
      [j*.435,1.602,.973],[j*.424,1.087,1.049]],.033,.086)
  }
  g.pipe(steel,[-.451,1.594,.938],[.446,1.604,.939],.029,fine?17:7)
  if(!fine)return
  docket(a,[-.223,.817,1.268],nose,.252,.093,'C8',steelBlue)
  for(let j=0;j<6;j++)g.box(steel,[.037+.047*j,.828,1.293],[.011,.067,.016],.002)
  for(const x of [-.253,-.163,-.073,.012,.114]){
    g.pipe(tin,[x,1.259,.765],[x,1.086,.954],.026,14)
    g.band(gun,[x,1.106,.902],-.031,.049,.044,.017,.004,12,top)
  }
  const p:V=[-.541,1.314,.671]
  die(a,steelBlue,p,side(-1),rect(.288,.308),.072,.023)
  for(let k=-3;k<=3;k++)g.box(k===2?tin:tar,at(p,side(-1),0,k*.034,.004),[.019,.193,.015],.003,side(-1))
  tube(wire,[[.311,1.229,.512],[.233,1.434,.355],[.516,1.39,.285],[.532,1.024,.218]],.022,.084)
  const len=Math.hypot(.255,.140)
  const b:Axes=[[0,.255/len,.14/len],X,[0,.14/len,-.255/len]]
  const access:V=[.016,1.159,1.007]
  die(a,gun,access,b,rect(.714,.224),.086,.023)
  die(a,blue,at(access,b,0,0,.013),b,rect(.679,.195),.027,.016)
  for(let j=0;j<11;j++) {
    const x=-.282+j*.033
    g.box(j===9?tin:shade,at(access,b,x,.007,.021),[.031,.019,.113],.004,b)
  }
  stamp(a,at(access,b,.183,.017,.013),b,'B 407',.051,chalk)
  rust(a,at(access,b,.198,-.052,.013),b,.16,.043,731)
  for(const s of pair) {
    const face=side(s),d:V=[s*.617,.966,.712]
    die(a,steelBlue,d,face,rect(.435,.256),.115,.012)
    const label=at(d,face,0,.011,.018)
    die(a,ash,label,face,rect(.309,.187),.039,.008)
    stamp(a,label,face,'TOW',.061,chalk)
    bleed(a,at(d,face,.18,.083),face,.138,.028,516+s)
    tube(dark,[[s*.446,1.452,.47],[s*.344,1.549,.359],
      [s*.256,1.56,.238],[s*.311,1.45,.107]],.018,.073)
    tube(steel,[[s*.503,.894,.232],[s*.661,.966,.39],[s*.693,1.146,.418],
      [s*.561,1.267,.414],[s*.493,1.266,.414]],.023,.068)
    ram(a,[s*.301,.803,1.212],[s*.493,.81,1.156],.029,primer,4)
    const pad:V=[s*.59,1.057,.674]
    g.box(amber,pad,[.167,.029,.051],.004)
    screw(a,[s*.611,1.0715,.674],top,.016)
  }
  fretting(a,[-.234,.776,1.254],nose,.316,.014,10,164)
}

export function tugIce(a:Yard) {
  lockers(a)
  plant(a)
}
