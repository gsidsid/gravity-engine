/** Capsule arrest fittings. Both main tube and air bypass stay in line.
 * A discharge bleed closes the brake, leaving the lower hatch accessible
 * to extract a jam without disturbing the tube couplers. */
import {type V,add,Y} from '../../../vessel/geometry.ts'
import {type Stock,signs,across,front,upright,line,gasket} from '../stock.ts'
import {aft,bearing,bezel,bolt,braid,bronzePatina,clip,cubic,ferrule,iron,pinhead,
  side,slip,spot,stamp,tag,underside,vents,zinc} from '../precision.ts'
import {bitumen,bleed,bluing,copperOxide,rust,salt} from '../aging.ts'
import {manometer} from './pressure.ts'

export function damper(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  // Separate thaw jackets around the inlet and exhaust brake cartridges.
  // A shared heated valve chest keeps the latch clear of condensed ice.
  g.box(m.inlay,[0,4.049,.035],[1.21,.681,.616],cut)
  g.box(m.frame,[0,4.318,.094],[1.159,.177,.499],cut)
  for(const s of signs){
    const x=s*.317,p:V=[x,4.546,.126]
    g.band(m.inlay,p,-.202,.033,.157,0,.011,n,upright)
    g.turn(m.panel,p,[[-.049,.143],[-.023,.201],[.242,.201],[.324,.173],[.35,.107],[.356,0]],n,upright)
    g.band(iron,p,.261,.309,.209,.11,.009,n,upright)
    g.band(m.trim,p,-.067,-.012,.221,.126,.009,n,upright)
    g.band(iron,p,.333,.397,.098,0,.011,8,upright)
    const q:V=[x,4.033,.387]
    stamp(a,m.panel,q,front,clip(.558,.592,[.081,.058,.041,.066]),.137,.017)
    if(fine) {
      for(const j of signs){
        const x0=x+j*.211
        g.pipe(slip,[x0,4.371,.134],[x0,4.833,.134],.023,n)
        g.band(iron,[x0,4.824,.134],-.039,.038,.044,0,.006,6,upright)
        for(const y of [-.213,.197])bolt(a,spot(q,front,.194*j,y),front,.023)
      }
      const vent=add(q,[0,.061,.011])
      vents(a,vent,front,.271,.118,4,iron)
      bleed(a,spot(q,front,.194,.196),front,.044,.316,m.panel,salt)
      if(s===1)tag(a,spot(q,front,-.018,-.137,.005),front,.197,'pressure')
      else {
        bezel(a,spot(q,front,0,-.134,.012),front,.218,.091,.018,.038,.01,zinc,m.glass)
        pinhead(a,spot(q,front,-.062,-.134,.008),front,.019,m.signal)
      }
      line(a,gasket,[[x,4.466,-.182],[x,4.727,-.249],[x,4.899,-.211],[x,4.859,.056]],.026,.063)
      ferrule(a,[x,4.591,-.204],Y,.034)
      const rear:V=[x,4.046,-.287]
      stamp(a,bluing,rear,aft,clip(.369,.421,.048),.068,.012)
      for(const j of signs)bolt(a,spot(rear,aft,.083*j,.14),aft,.022)
    }
  }
  g.pipe(zinc,[-.303,4.691,.029],[.301,4.691,.029],.062,n)
  g.band(iron,[0,4.691,.029],-.056,.063,.103,0,.008,n,across)
  // Feed both cartridge caps from a heated U bend rather than placing a
  // return hose across the service doors. Clamps straddle each cap.
  line(a,m.trim,[[-.317,4.904,.126],[-.317,5.069,.151],[.317,5.069,.151],[.317,4.904,.126]],.039,.071)
  g.box(m.inlay,[0,5.043,.153],[.307,.145,.171],cut)
  if(fine) {
    stamp(a,iron,[0,5.042,.25],front,clip(.257,.107,.022),.039,.009)
    for(const s of signs){
      const x=.317*s
      g.box(m.frame,[x,4.694,.327],[.218,.194,.067],cut*.46)
      g.band(m.frame,[x,4.696,0],.318,.374,.069,0,.008,12,front)
      pinhead(a,[x,4.696,.374],front,.038,m.trim)
      bolt(a,[.094*s,5.042,.25],front,.017)
      line(a,slip,[[x,4.673,.335],[x,4.44,.388],[.48*s,4.36,.349],[.48*s,4.287,.312]],.018,.039)
    }
  }
}

export function governor(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  // A pneumatic piston moves a bell crank from the return air tap. A
  // hand-set sector cam limits the stroke, backed by a second cheek.
  const p:V=[-.366,4.173,.132]
  g.box(bluing,[-.348,4.115,.021],[.487,.271,.569],cut)
  g.band(m.trim,p,-.09,.337,.202,0,.021,n,upright)
  g.band(iron,p,.276,.386,.224,.118,.014,n,upright)
  g.band(slip,p,.316,.549,.086,0,.007,n,upright)
  g.box(iron,[-.366,4.739,.028],[.167,.184,.504],cut)
  for(const j of signs){
    const z=.336*j,b=j>0?front:aft
    const pin:V=[.325,3.943,z],head:V=[-.367,4.739,z]
    g.band(iron,pin,-.108,.101,.231,0,.013,n,front)
    g.beam(j===1?m.inlay:m.trim,head,pin,.116,.071,cut*.51)
    g.band(zinc,head,-.068,.072,.112,0,.013,n,front)
    g.box(iron,[-.366,4.741,.264*j],[.15,.137,.135],cut*.43)
    if(fine){
      const q=add(pin,[0,0,.118*j])
      g.band(bluing,pin,.081,.124,.198,.126,.009,n,b)
      g.band(m.trim,pin,.084,.151,.133,0,.011,n,b)
      bearing(a,spot(q,b,0,0,.032),b,.087,iron)
      bearing(a,spot(head,b,0,0,.069),b,.069,m.trim)
      for(let k=0;k<5;k++){
        const t=k*Math.PI*.4+.196
        bolt(a,spot(pin,b,.169*Math.cos(t),.169*Math.sin(t),.124),b,.021)
      }
      g.pipe(iron,[.421,3.769,.411*j],[.57,4.016,.389*j],.038,n)
      g.pipe(zinc,[-.301,4.616,z],[-.008,4.283,z],.062,n)
    }
  }
  // Friction quadrant at the outside of the crank. The curved lower
  // stop is clear of the jam door even at the end of the marked scale.
  const cam:V=[.325,3.943,.402]
  g.turn(m.tread,cam,[[-.04,.202],[-.04,.318],[.013,.318],[.013,.202]],fine?16:7,front,2.39,4.66)
  g.beam(iron,[.22,4.027,.424],[.093,4.123,.435],.052,.064,cut*.28)
  g.box(iron,[.306,3.663,.354],[.106,.157,.189],cut*.38)
  if(fine){
    for(let j=0;j<5;j++)g.band(iron,p,.052+j*.039,.066+j*.039,.218,.16,.004,n,upright)
    for(let k=0;k<9;k++){
      const t=2.48+k*.254
      const mark=(r:number)=>spot(cam,front,r*Math.cos(t),r*Math.sin(t),.015)
      g.pipe(k===6?m.trim:zinc,mark(k%2?.28:.253),mark(.31),.006,6)
    }
    bolt(a,[.307,3.672,.4485],front,.032)
    bolt(a,[.101,4.112,.461],front,.023)
    line(a,bronzePatina,[[-.426,4.128,.263],[-.404,4.059,.393],[-.306,3.876,.389],[.048,3.873,.389]],.021,.059)
    g.band(iron,p,.411,.478,.117,.064,.007,6,upright)
    const q:V=[.134,4.506,-.183]
    g.box(m.frame,q,[.332,.19,.243],cut)
    manometer(a,add(q,[0,.005,-.161]),aft,.093)
    line(a,copperOxide,[[-.405,4.334,-.048],[-.416,4.351,-.331],[-.146,4.496,-.361],[.074,4.509,-.244]],.031,.077)
  }
}

export function returnValve(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  // The spring bed is fed by a small adjustable clap valve off the bypass.
  const p:V=[-.37,4.36,-.174]
  g.box(iron,p,[.241,.341,.219],cut)
  g.band(m.inlay,p,-.103,.279,.162,0,.012,n,upright)
  g.band(zinc,p,.141,.211,.187,.092,.009,n,upright)
  g.band(iron,p,.254,.313,.094,0,.008,6,upright)
  line(a,bronzePatina,[[-.407,4.564,-.071],[-.401,4.628,.171],[.17,4.648,.133],[.283,4.111,.101]],.031,.068)
  for(const s of signs){
    g.box(m.frame,[-.534,4.09,.305*s],[.128,.197,.234],cut*.44)
    g.box(m.inlay,[.247,4.067,.283*s],[.144,.216,.247],cut*.36)
    g.band(iron,[0,4.082,.358*s],-.501,-.451,.096,.027,.006,n,across)
    g.band(m.trim,[0,4.082,.358*s],.346,.41,.071,.028,.006,n,across)
    // Bed and moving collar carry the guide below the spring. The
    // containment strap intercepts a broken coil on its outboard side.
    g.box(m.frame,[-.15,3.93,.298*s],[.859,.087,.121],cut*.38)
    g.box(bluing,[-.164,4.091,.474*s],[.77,.049,.029],cut*.21)
    for(const x of [-.53,.202])g.box(iron,[x,4.07,.428*s],[.073,.146,.108],cut*.41)
    if(fine){
      const b=s>0?front:aft
      for(const x of [-.53,.202])bolt(a,[x,4.048,.482*s],b,.022)
      for(const j of signs)bolt(a,[-.179+.254*j,3.93,.3585*s],b,.021)
      g.band(zinc,[-.599,4.082,.358*s],-.032,.024,.062,0,.005,6,across)
      g.band(slip,[.42,4.082,.358*s],-.026,.027,.05,0,.005,6,across)
    }
  }
  if(fine){
    g.box(m.frame,[-.386,4.281,-.291],[.207,.157,.121],cut*.31)
    vents(a,[-.39,4.293,-.361],aft,.153,.081,4,zinc)
    g.band(m.trim,[.018,4.643,.147],-.061,.077,.049,.016,.004,n,across)
    g.pipe(gasket,[.155,4.652,.149],[.209,4.457,.121],.036,n)
  }
}

/** Retain the existing pull handle and swing space. The arid cover has
 * a separate grit sump, the polar hatch gets a gasket heater and the
 * mill line has a positive mechanical latch with a witness lever. */
export function recovery(a:Stock){
  const {g,m,frost,dust,cut,fine}=a
  const q:V=[.103,3.508,0]
  if(frost) {
    g.loft(m.inlay,[[3.473,.269,.337,.033],[3.511,.319,.417,.067],
      [3.712,.362,.452,.081]],[.117,0,0],upright)
    for(const s of signs){
      const b=s>0?front:aft
      stamp(a,m.panel,add(q,[0,.085,.357*s]),b,clip(.712,.137,.026),.079,.007)
      if(fine){
        tag(a,add(q,[0,.082,.362*s]),b,.244,'isolation')
        for(const j of signs)bolt(a,add(q,[.298*j,.09,.357*s]),b,.02)
      }
    }
    if(fine)braid(a,cubic([-.236,3.556,.317],[-.468,3.506,.381],[-.512,3.728,.403],[-.51,3.777,.305]),.026,bitumen)
  }else if(dust){
    const p:V=[-.376,3.589,.041]
    g.turn(iron,p,[[-.208,0],[-.208,.094],[-.091,.175],[.082,.172],[.172,.123],[.184,.074]],12,upright)
    g.band(m.trim,p,-.091,-.037,.183,.116,cut*.41,12,upright)
    g.band(m.tread,p,-.238,-.19,.085,0,.007,6,upright)
    if(fine){
      line(a,copperOxide,[[-.381,3.619,.156],[-.4,3.628,.315],[-.357,3.799,.337],[-.366,3.914,.234]],.031,.043)
      const lid:V=[.094,3.526,.306]
      stamp(a,m.trim,lid,front,clip(.206,.141,.027),.051,.007)
      bleed(a,add(lid,[-.071,.049,0]),front,.048,.092,m.trim,rust)
    }
  }else{
    for(const s of signs) {
      const x=.106+s*.217
      g.box(m.inlay,[x,3.567,-.258],[.111,.216,.205],cut*.41)
      g.band(m.frame,[x,3.558,-.322],-.098,.091,.063,0,cut*.34,10,across)
      if(fine)bearing(a,[x+.089*s,3.558,-.322],side(s),.043,zinc,10)
    }
    g.beam(iron,[-.119,3.561,-.367],[.361,3.563,-.37],.034,.051,cut*.41)
    if(fine){
      g.box(m.trim,[.126,3.563,-.379],[.19,.064,.051],.007)
      tag(a,[-.048,3.926,.363],front,.216,'pressure')
    }
  }
  if(fine)for(const s of signs) {
    const p:V=[.119+.203*s,3.425,0]
    stamp(a,iron,p,underside,clip(.112,.242,.017),.024,.004)
    pinhead(a,p,underside,.029)
  }
}

