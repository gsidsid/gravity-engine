import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, across, line, socket } from '../stock.ts'
import { aft, bearing, bezel, bolt, bronzePatina, clip, grease,
  iron, pinhead, slip, stamp, tag, underside, vents, zinc } from '../precision.ts'
import { bitumen, bleed, bluing, copperOxide, rust, salt } from '../aging.ts'
import { barrel, manometer } from './pressure.ts'
import { hang, plate } from './build.ts'
import { limiter } from './limit.ts'
import { pendant } from './illumination.ts'

/** The main is supported separately from the spray heads. A polar rail
 * carries the valve chest, dry-chemical bottles swing on saddles and a
 * wet header is drawn up by threaded stems on split bronze collars. */
function supports(a:Stock){
  const {g,m,fine,cut,frost,dust}=a,n=fine?20:8
  for(const s of signs) {
    const x=.619*s
    plate(a,x,0,.309,.437)
    if(frost){
      g.loft(iron,[[4.061,.108,.054,.016],[4.334,.144,.063,.021],[4.478,.122,.085,.018]],
        [x,0,0],upright)
      g.beam(m.inlay,[x,4.39,-.038],[.414*s,4.222,-.049],.117,.144,cut*.39)
      if(fine)bolt(a,[x,4.327,.143],front,.026)
    }else if(dust){
      g.band(m.frame,[x,4.388,0],-.173,.174,.098,0,cut*.41,fine?14:8,front)
      for(const j of signs){
        const b=j>0?front:aft
        g.beam(m.tread,[x,4.386,.137*j],[.397*s,3.922,.142*j],.059,.072,cut*.39)
        g.beam(iron,[x,4.364,.119*j],[x,4.096,.069*j],.073,.056,cut*.27)
        if(fine)bearing(a,[x,4.391,.174*j],b,.061,m.trim,10)
      }
    }else{
      g.band(iron,[x,4.266,0],-.143,.234,.037,0,.004,fine?12:6,upright)
      for(const y of [4.258,4.42])g.band(zinc,[x,y,0],-.034,.029,.061,0,cut*.28,6,upright)
      for(const j of signs){
        g.beam(iron,[x,4.242,.019*j],[x,4.093,.111*j],.038,.049,cut*.18)
        g.box(bluing,[x,4.091,.122*j],[.191,.052,.079],cut*.26)
        if(fine)for(const k of signs)bolt(a,[x+.062*k,4.065,.122*j],underside,.021)
      }
    }
    g.band(m.trim,[x,4.096,0],-.081,.081,.121,.073,cut*.42,n,across)
  }
}

function deluge(a:Stock){
  const {g,m,fine,cut,frost,dust}=a,n=fine?16:8
  supports(a)
  barrel(a,4.096,0,1.061,.082,m.frame)
  if(dust){
    const bottle:V=[0,3.799,.071]
    g.turn(m.tread,bottle,[[-.619,0],[-.585,.11],[-.472,.183],[.465,.183],[.543,.123],[.581,0]],n,across)
    for(const s of signs){
      const x=.389*s
      g.band(iron,bottle,x-.057,x+.052,.214,.152,.011,n,across)
      g.box(iron,[x,4.014,.036],[.097,.237,.216],cut)
    }
    g.box(m.inlay,[0,3.579,.113],[.341,.142,.217],cut)
    g.turn(iron,[0,3.474,.119],[[-.132,.134],[-.101,.149],[.086,.067],[.096,.043],[-.128,.108]],n,upright)
    // Axial eductor, with a serrated dispersal plate held clear of the
    // outlet. Its pressure takeoff tees into the rear of the regulator.
    g.band(bitumen,[0,3.491,.119],-.067,-.043,.096,0,0,n,upright)
    g.band(m.trim,[0,3.491,.119],-.105,-.076,.106,.068,.004,n,upright)
    g.band(zinc,[0,3.491,.119],-.152,-.131,.08,.023,.004,n,upright)
    g.pipe(slip,[0,3.482,.119],[0,3.337,.119],.026,8)
    g.box(m.frame,[.152,4.168,.019],[.252,.246,.227],cut)
    line(a,bronzePatina,[[-.552,3.806,.076],[-.743,3.814,.172],[-.834,4.068,.013]],.031,.059)
    line(a,copperOxide,[[.47,3.768,.087],[.684,3.779,.143],[.79,4.11,.03]],.026,.073)
    line(a,iron,[[.147,4.177,-.073],[.149,4.149,-.226],[.153,3.833,-.218],[.081,3.841,-.037]],.041,.059)
    if(fine) {
      manometer(a,[.209,3.813,.29],front,.091)
      stamp(a,m.trim,[.149,4.163,.142],front,clip(.212,.161,.022),.041,.007)
      pinhead(a,[.143,4.17,.142],front,.039,iron)
      bleed(a,[.156,4.147,.142],front,.051,.059,m.trim,rust)
      for(const s of signs){
        const x=s*.389
        g.box(iron,[x,3.808,.28],[.143,.101,.048],.008)
        bolt(a,[x,3.811,.304],front,.024)
        g.band(zinc,[x,3.797,.077],.044,.061,.206,.171,.003,12,across)
      }
      for(let j=0;j<8;j++){
        const t=j*Math.PI/4
        g.pipe(zinc,[.067*Math.sin(t),3.349,.119+.067*Math.cos(t)],
          [.113*Math.sin(t),3.358,.119+.113*Math.cos(t)],.009,6)
      }
      const p:V=[-.093,3.786,.261]
      stamp(a,iron,p,front,clip(.251,.152,.017),.041,.007)
      tag(a,add(p,[0,0,.004]),front,.207,'pressure')
    }
  }else{
    if(frost){
      g.box(m.inlay,[0,4.188,.026],[1.152,.375,.321],cut)
      for(const s of signs)g.box(m.panel,[s*.266,4.201,.048],[.464,.262,.328],cut)
      g.box(iron,[0,4.383,-.069],[.753,.154,.271],cut)
      for(const s of signs){
        const x=.266*s
        g.band(m.inlay,[x,4.387,.054],-.096,.096,.096,0,.009,10,upright)
        g.band(m.trim,[x,4.387,.054],.056,.123,.087,0,.009,8,upright)
        line(a,bluing,[[x,4.409,-.006],[x,4.406,-.235],[s*.351,3.81,-.239],[s*.351,3.786,-.069]],.029,.051)
        if(fine)for(const j of signs)pinhead(a,[x+.177*j,4.107,.212],front,.014)
      }
      if(fine) {
        vents(a,[.268,4.193,.221],front,.278,.121,4,iron)
        bezel(a,[-.263,4.226,.225],front,.301,.118,.024,.038,.016,iron,m.glass)
        for(const x of [-.341,-.304,-.267])g.box(x<-.31?m.signal:m.trim,[x,4.224,.219],[.019,.056,.009])
        tag(a,[-.263,4.138,.217],front,.214,'isolation')
        bleed(a,[.443,4.266,.212],front,.047,.107,m.panel,salt)
      }
    }
    for(const i of frost?[-1,1]:[-1,0,1]){
      const x=(frost?.349:.433)*i,p:V=[x,3.899,0]
      g.band(iron,p,-.049,.192,.078,0,cut*.28,n,upright)
      g.turn(frost?m.inlay:bronzePatina,p,[[-.149,.137],[-.097,.112],[.027,.093],[.034,.064],[-.104,.067],[-.161,.108]],n,upright)
      g.band(grease,p,-.119,-.08,.071,0,cut*.51,n,upright)
      g.pipe(m.trim,add(p,[0,-.067,0]),add(p,[0,-.31,0]),.019,9)
      g.band(m.trim,p,-.304,-.279,.102,.017,cut*.18,n,upright)
      if(frost) {
        g.band(m.panel,p,-.161,.115,.147,.076,.013,n,upright)
        if(fine)for(let j=0;j<4;j++)g.band(m.trim,p,j*.041-.118,j*.041-.107,.151,.131,.003,n,upright)
      }else{
        g.band(m.trim,p,.012,.073,.107,0,cut*.28,6,upright)
        g.band(copperOxide,p,-.136,-.092,.124,.074,cut*.28,n,upright)
      }
      for(const s of signs)g.beam(m.frame,add(p,[s*.115,-.101,0]),add(p,[s*.081,-.307,0]),.019,.026,cut*.18)
      g.band(m.accent,p,-.241,-.153,.033,.014,cut*.23,fine?12:6,upright)
      if(!fine)continue
      for(let j=0;j<8;j++) {
        const t=j*Math.PI/4
        g.pipe(zinc,[x+.087*Math.sin(t),3.608,.087*Math.cos(t)],[x+.118*Math.sin(t),3.584,.118*Math.cos(t)],.011,6)
      }
    }
    if(!frost){
      g.box(iron,[.243,4.193,.027],[.281,.23,.206],cut)
      manometer(a,[.243,4.196,.179],front,.102)
      const p:V=[-.218,4.212,-.013]
      g.band(m.inlay,p,-.136,.148,.102,0,.012,n,upright)
      g.band(iron,p,.109,.162,.128,.049,.007,n,upright)
      g.band(zinc,p,.143,.214,.074,0,.006,6,upright)
      line(a,bronzePatina,[[.222,4.207,-.053],[.198,4.27,-.179],
        [-.219,4.282,-.191],[-.217,4.296,-.083]],.024,.05)
      line(a,copperOxide,[[-.212,4.26,.018],[-.223,4.231,.197],
        [-.029,4.127,.209],[0,3.919,.057]],.019,.053)
      if(fine){
        stamp(a,m.frame,[-.206,4.235,.109],front,clip(.156,.121,.018),.061,.007)
        bolt(a,[-.206,4.234,.109],front,.032)
        bleed(a,[-.219,4.213,.109],front,.023,.029,m.frame,rust)
        for(const s of signs)g.band(iron,[s*.809,4.096,0],-.021,.023,.092,.069,.004,n,across)
      }
    }
  }
}

export const safety=[
  hang('inspection-pendant',[1.63,1.05,3.34],[[0,0]],'Hang over the inspection line and away from swinging hoist loads.',[.47,.37,.57,.144],pendant),
  hang('deluge-head',[2.122,.644,3.33],[[-.619,0],[.619,0]],'Run the suppression main across the bay. Keep a clear spray cone below.',[0,.761,.813,.126],deluge,
    signs.map(s=>socket(s<0?'main-in':'main-out',[1.061*s,4.096,0],[s,0,0]))),
  hang('height-limiter',[3.7,.52,3.41],[[-1.417,0],[1.417,0]],'Mount ahead of a low gate. Centre a lane of vehicles under 3.35 m tall.',[.32,.97,.934,.097],limiter),
]
