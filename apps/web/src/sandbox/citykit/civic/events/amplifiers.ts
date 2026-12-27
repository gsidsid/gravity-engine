// Locking street backline. Front latches secure removable power modules.
// The sockets are reachable without dismounting the amplifier from its base.
import { type V, tau } from '../../../vessel/geometry'
import { type Yard, pair, nose } from '../../mobility/coachwork.ts'
import { at, back, brass, cast, charcoal, clock, dark, gun, nickel, rivet, screw, side, steel, top } from '../../mobility/machining.ts'
import { bleed, chip, fretting } from '../../mobility/yardwear.ts'
import { stamp } from '../../mobility/waybill.ts'
import { docket } from '../../mobility/fleet.ts'
import { cover, dial, journal, slideWear, winding } from '../../workshop/tooling.ts'
import { cone, horn } from './drivers.ts'
import { amber, basalt, belt, brassplate, cable, hasp, ivory, knob, led, lens, oxide, pull, shell, slate, socket, stage, timber, trim, wire } from './stock.ts'

function preamp(a:Yard,y:number,z:number) {
  const {g,fine,ice,dust}=a
  const c:V=[0,y,z]
  cover(a,trim(a),c,nose,.537,.156,.047,.019)
  cover(a,gun,[0,y,z+.005],nose,.497,.121,.013,.014)
  const s=dust?-1:1
  socket(a,[-s*.207,y,z+.005],nose,.024)
  for(let i=0;i<5;i++){
    const q:V=[s*(-.143+i*.051),y,z+.005]
    knob(a,q,nose,.018,.722*Math.cos(i*1.422),i===4?oxide:charcoal)
    if(!fine)continue
    stamp(a,at(q,nose,0,-.038),nose,['IN','LO','MID','HI','OUT'][i],.011,ivory)
  }
  if(ice){
    cover(a,lens,[.163,y,z+.011],nose,.114,.083,.012,.01)
    for(let j=0;j<(fine?7:4);j++) {
      const h=.021+.033*Math.sin(.538*j+.12)
      g.box(j>4?amber:led,[.123+j*.013,y-.031+h*.5,z+.012],[.008,h,.004])
    }
  } else dial(a,[s*.167,y,z+.017],nose,.046,'VU',dust?.44:-.531,dust)
  if(!fine)return
  for(const d of pair){
    for(const k of pair)screw(a,[d*.253,y+.053*k,z],nose,.014)
    bleed(a,[d*.253,y+.046,z],nose,.069,.012,d+616)
  }
  fretting(a,[0,y-.048,z+.005],nose,.419,.006,17,511)
  g.band(led,[-s*.211,y+.041,z+.005],-.003,.004,.006,0,.001,12,nose)
}

function combo(a:Yard) {
  const {g,fine,tube}=a
  cover(a,slate,[0,.093,0],top,.746,.602,.093,.058)
  cover(a,basalt,[0,.821,-.022],top,.603,.504,.743,.029)
  cover(a,gun,[0,.381,.239],nose,.556,.502,.029,.026)
  cone(a,[0,.38,.239],.232)
  preamp(a,.725,.26)
  cover(a,timber,[0,.86,-.021],top,.69,.534,.052,.049)
  pull(a,[0,.86,-.014],top,.254)
  for(const s of pair){
    const q:V=[s*.33,.473,-.013]
    cover(a,timber,q,side(s),.541,.751,.047,.031)
    cover(a,steel,[s*.299,.467,.261],nose,.049,.638,.071,.011)
    hasp(a,[s*.299,.234,.272],nose,.86)
    if(!fine)continue
    for(const k of pair) {
      const r=at(q,side(s),.214*k,.267)
      screw(a,r,side(s),.023)
      bleed(a,r,side(s),.127,.026,k+s+283)
      cover(a,cast,[s*.337,.473,k*.23-.013],side(s),.052,.633,.021,.008)
      g.box(gun,[s*.308,.813,k*.228-.012],[.077,.093,.094],.016)
      rivet(a,[s*.308,.8595,k*.228-.012],top,.014,steel)
    }
    slideWear(a,at(q,side(s),0,-.237),side(s),.315,.147,178+s)
    pull(a,q,side(s),.204,belt)
    chip(a,[s*.196,.86,.171],top,.103,.047,415+s)
  }
  if(fine)for(const s of pair) {
    const c:V=[s*.335,.681,-.024],b=side(s)
    cover(a,gun,c,b,.312,.116,.019,.013)
    for(let j=0;j<10;j++){
      const q=at(c,b,-.126+.028*j,0,.004)
      g.box(j===0?brassplate:steel,q,[.021,.01,.079],.002,b)
    }
    const base:V=[s*.198,.091,.159]
    g.box(slate,base,[.111,.024,.131],.004)
    rivet(a,at(base,top,0,0,.012),top,.009)
    g.box(steel,[s*.299,.402,.271],[.029,.054,.021],.004)
    screw(a,[s*.299,.402,.2815],nose,.018)
    bleed(a,[s*.299,.396,.2815],nose,.018,.009,415+s)
    for(const z of [-.228,.213]) {
      const q:V=[s*.294,.86,z]
      screw(a,q,top,.014)
      chip(a,[s*.26,.86,z*.904],top,.053,.017,31+s)
    }
    fretting(a,[s*.17,.86,.204],top,.147,.013,8,131+s)
  }
  // Four valve bottles under a mesh bridge. The heat shield is inset
  // behind a service rail so the envelopes remain individually visible.
  cover(a,cast,[0,.473,-.304],top,.512,.133,.103,.023)
  cover(a,slate,[0,.771,-.297],top,.539,.122,.06,.018)
  for(let i=0;i<4;i++) {
    const p:V=[-.167+i*.112,.471,-.308]
    g.band(charcoal,p,-.019,.041,.046,0,.004,fine?18:7,top)
    g.turn(lens,p,[[.022,.031],[.062,.038],[.163,.036],[.188,.029],[.2,.014],[.203,0]],fine?18:8,top)
    if(!fine)continue
    g.band(brass,p,.037,.05,.04,.031,.002,16,top)
    for(let j=0;j<4;j++)g.box(j===1&&i!==3?amber:brassplate,at(p,top,0,.036,.08+j*.021),[.021,.004,.007],.001)
    g.band(nickel,p,.148,.17,.037,.03,.001,18,top)
  }
  for(const s of pair)tube(steel,[[s*.233,.456,-.297],[s*.233,.529,-.352],[s*.233,.738,-.343]],.011,.028)
  if(!fine)return
  for(let i=0;i<10;i++) {
    const y=.513+i*.021
    g.pipe(dark,[-.241,y,-.352],[.242,y,-.352],.0036,7)
  }
  cover(a,slate,[0,.234,-.281],back,.43,.202,.039,.029)
  for(let j=0;j<5;j++){
    const y=.194+.021*j
    g.box(belt,[0,y,-.282],[.341,.013,.005],.001)
    g.box(steel,[0,y+.005,-.288],[.332,.007,.018],.001)
  }
  for(const s of pair) {
    screw(a,[s*.182,.311,-.281],back,.018)
    bleed(a,[s*.182,.308,-.281],back,.115,.018,104+s)
  }
  docket(a,[0,.413,-.372],back,.261,.063,'Q 120')
  for(const s of pair)socket(a,[s*.179,.414,-.37],back,.022)
}

function sealed(a:Yard) {
  const {g,tube,fine}=a
  // Two-way sealed column on a separate buried-connector plinth.
  cover(a,slate,[0,.125,-.019],top,.691,.594,.125,.084)
  g.loft(shell(a),[[.104,.315,.287,.062],[.27,.309,.278,.058],[.393,.273,.213,.041],
    [1.094,.26,.221,.041],[1.173,.291,.241,.042]],[0,0,-.021],top)
  cover(a,trim(a),[0,1.198,-.032],top,.663,.53,.067,.061)
  cover(a,gun,[0,.711,.212],nose,.458,.672,.044,.053)
  for(const s of pair){
    const y=.693+s*.156
    cone(a,[0,y,.212],.143,true,true)
    for(const d of pair)horn(a,[d*.177,y,.212],.051,.202)
  }
  preamp(a,1.084,.243)
  cover(a,gun,[0,.219,.266],nose,.554,.175,.064,.031)
  for(const s of pair) {
    hasp(a,[s*.217,.215,.278],nose,.93)
    socket(a,[s*.063,.209,.266],nose,.028)
    const x=s*.301
    tube(steel,[[x,.097,-.21],[x,.324,-.191],[x,1.124,-.19],[x,1.139,.184],[x,.991,.211]],.021,.058)
    cover(a,trim(a),[s*.308,.714,-.034],side(s),.317,.593,.069,.054)
    if(!fine)continue
    const q:V=[s*.319,.704,-.043]
    cover(a,gun,q,side(s),.246,.391,.026,.027)
    for(let i=0;i<12;i++)g.box(i===7?brassplate:cast,at(q,side(s),0,-.153+i*.029,.007),[.024,.19,.017],.002,side(s))
    slideWear(a,at(q,side(s),0,.124),side(s),.184,.032,216+s)
    for(const k of pair) {
      const p:V=[s*.308,.714+.248*k,-.035]
      screw(a,p,side(s),.018)
      bleed(a,p,side(s),.031,.016,s+k+337)
    }
  }
  pull(a,[0,1.198,-.024],top,.218)
  // Swappable heater block and return line on the closed rear.
  const c:V=[0,.716,-.272]
  cover(a,slate,c,back,.39,.525,.071,.036)
  for(let i=0;i<7;i++)g.box(trim(a),[-.116+i*.039,.697,-.284],[.022,.344,.049],.004)
  tube(wire(a),[[.139,.46,-.248],[.163,.371,-.309],[.176,.256,-.308],[.073,.171,-.226]],.015,.046)
  if(!fine)return
  docket(a,[0,.917,-.288],back,.217,.061,'RIME')
  for(const s of pair){
    const q:V=[s*.238,1.198,-.021]
    cover(a,slate,at(q,top,0,0,.006),top,.079,.347,.012,.019)
    for(let j=0;j<10;j++)g.box(cast,at(q,top,0,-.13+.029*j,.008),[.059,.008,.017],.002)
    slideWear(a,[s*.139,1.198,.14],top,.111,.071,s+648)
    screw(a,[s*.208,.729,.212],nose,.018)
    tube(cable,[[s*.219,.976,.195],[s*.262,1.019,.218],[s*.303,.986,.171],[s*.292,.868,.07]],.009,.031)
    cover(a,cast,[s*.324,.207,.117],side(s),.169,.131,.054,.019)
    for(const t of pair)screw(a,[s*.324,.207,.117+.053*t],side(s),.016)
  }
}

function field(a:Yard) {
  const {g,fine,tube}=a
  // Shock-mounted cabinet inside a repairable tubular cage. A spare
  // field lead rides on the rear drum beside the passive crossover.
  cover(a,gun,[0,.113,-.022],top,.748,.611,.113,.061)
  cover(a,shell(a),[0,.277,-.04],top,.592,.484,.187,.039)
  cover(a,basalt,[0,.985,-.039],top,.591,.466,.659,.051)
  cover(a,gun,[0,.63,.213],nose,.577,.657,.049,.044)
  horn(a,[0,.839,.213],.49,.156)
  cone(a,[-.075,.53,.213],.183)
  horn(a,[.181,.532,.213],.104,.318)
  preamp(a,.195,.225)
  for(const s of pair) {
    const x=s*.336,b=side(s)
    tube(brassplate,[[x,.087,-.269],[x,1.087,-.26],[x,1.093,.277],[x,.082,.261]],.023,.054)
    g.pipe(cast,[s*.23,.387,-.069],[x,.387,-.069],.037,fine?16:7)
    journal(a,[s*.343,.387,-.069],b,.053)
    g.beam(cast,[x,.383,-.24],[x,.399,.264],.051,.043,.004)
    g.beam(slate,[x,.822,.239],[x,.422,-.247],.047,.026,.005)
    g.beam(gun,[x,.819,.229],[s*.276,.82,.207],.068,.041,.005)
    hasp(a,[x,.376,.284],nose,.819)
    if(!fine)continue
    cover(a,shell(a),[s*.305,.653,-.014],b,.311,.29,.041,.024)
    for(const k of pair) {
      const q:V=[s*.305,.755,.121*k-.017]
      screw(a,q,b,.018)
      bleed(a,q,b,.117,.014,k+s+238)
      g.band(dark,[x,.204,k*.261],-.047,.041,.029,.019,.004,14,top)
    }
    stamp(a,[s*.305,.68,-.014],b,'AX6',.052,ivory)
    fretting(a,[s*.305,.577,-.014],b,.247,.018,9,s+57)
  }
  g.pipe(cast,[-.342,1.092,.067],[.339,1.092,.067],.023,fine?18:7)
  g.band(belt,[0,1.092,.067],-.138,.138,.032,0,.004,fine?18:7)
  const c:V=[-.033,.662,-.289]
  g.band(slate,c,-.076,.022,.161,0,.005,fine?24:10,nose)
  if(fine)winding(a,c,back,.016,.064,.172,.011,2.05,cable)
  else g.band(cable,c,-.066,.009,.179,.143,0,12,nose)
  g.band(brassplate,c,-.081,-.062,.196,.166,.004,fine?28:10,nose)
  for(let j=0;j<4;j++) {
    const b=clock(back,j*tau/4)
    g.beam(cast,at(c,b,.028,0,.064),at(c,b,.19,0,.067),.031,.017,.003)
    if(fine)rivet(a,at(c,b,.175,0,.08),b,.007)
  }
  journal(a,at(c,back,0,0,.075),back,.033)
  if(fine){
    for(const s of pair) {
      cover(a,cast,[.301*s,.206,-.024],side(s),.318,.101,.024,.012)
      for(let j=0;j<7;j++)g.box(dark,[.301*s,.208,-.135+.037*j],[.014,.071,.021],.002)
      tube(wire(a),[[.251*s,.43,-.185],[.286*s,.364,-.205],[.268*s,.258,-.29],[.149*s,.187,-.244]],.012,.035)
      fretting(a,[s*.139,.985,.131],top,.181,.023,11,667+s)
      chip(a,[s*.157,.985,-.093],top,.104,.043,410+s)
    }
    docket(a,[0,.898,-.287],back,.273,.056,'DRIVE 6')
    for(const s of pair)socket(a,[s*.171,.404,-.272],back,.021)
  }
}

export const audioRack=stage(a=>{
  if(a.ice)sealed(a)
  else if(a.dust)field(a)
  else combo(a)
})
