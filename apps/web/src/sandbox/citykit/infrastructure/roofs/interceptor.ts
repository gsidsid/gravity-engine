/** The capture tip, conductor and removable test link form one route to
 * the front-right roof penetration. Side hardware stays below the tip. */
import { type V, add } from '../../../vessel/geometry.ts'
import { type Stock, signs, front, upright, line, gasket, porcelain } from '../stock.ts'
import {
  aft, bezel, bolt, bronzePatina, clip, ferrule, iron, number, pinhead, scuff,
  side, slip, spot, stamp, table, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, copperOxide, rust, salt } from '../aging.ts'
import { bushing } from '../overhead/power.ts'
import { tendon } from '../overhead/pressure.ts'
import { curbs } from './curbs.ts'

const axis:V=[0,0,0]

export function interceptor(a:Stock) {
  const {g,m,fine,dust,frost,cut,facets:n}=a
  curbs(a,.481,.398,.243)
  g.box(iron,[0,.26,0],[.246,.113,.864],cut)
  g.box(m.inlay,[0,.289,0],[1.084,.117,.247],cut)
  g.band(zinc,axis,.271,.434,.234,0,.017,n,upright)
  if(frost)heated(a)
  else if(dust)trestle(a)
  else stayed(a)
  const lug:V=[.486,0,.422]
  g.band(iron,lug,.138,.365,.092,0,.011,n,upright)
  g.band(bronzePatina,lug,.305,.382,.073,0,.007,n,upright)
  line(a,copperOxide,[[.084,.474,.051],[.192,.432,.183],[.484,.409,.416],[.486,.275,.422]],.029,.064)
  if(fine){
    const q:V=[.237,.432,.245]
    g.box(iron,q,[.225,.26,.128],.016)
    stamp(a,m.trim,add(q,[0,0,.073]),front,clip(.197,.206,.017),.037,.007)
    g.box(bronzePatina,add(q,[0,0,.079]),[.062,.18,.027],.006)
    for(const s of signs)bolt(a,add(q,[0,.051*s,.0925]),front,.023)
    bolt(a,[.486,.382,.422],table,.032)
    g.band(gasket,lug,.22,.303,.097,.061,.008,10,upright)
  }
}

/** Four stays take the wind load below the isolation stack. The copper
 * downlead leaves the terminal through the open centre of a grading ring. */
function stayed(a:Stock){
  const {g,m,fine,facets:n}=a,c=axis
  g.turn(m.frame,c,[[.344,.161],[.47,.171],[.697,.133],[1.412,.081],[1.861,.075],[2.161,.052],[2.229,0]],n,upright)
  bushing(a,[0,1.313,0],[0,2.294,0],.164,8,porcelain)
  g.band(iron,c,2.218,2.398,.136,0,.011,n,upright)
  g.pipe(zinc,[0,2.305,0],[0,3.341,0],.073,n,.026)
  g.pipe(slip,[0,3.188,0],[0,3.677,0],.031,n,.005)
  g.band(m.panel,c,1.243,1.419,.141,.066,.012,n,upright)
  g.turn(copperOxide,c,[[2.106,.302],[2.107,.331],[2.124,.349],[2.156,.341],
    [2.166,.316],[2.148,.294],[2.117,.293],[2.106,.302]],fine?28:12,upright)
  for(const s of signs)for(const j of signs){
    const p:V=[.432*s,.301,j*.371]
    tendon(a,p,[.081*s,1.324,.082*j],.014,iron)
    g.pipe(zinc,[.059*s,2.299,.063*j],[.224*s,2.142,.228*j],.017,fine?9:6)
    if(fine)bolt(a,p,table,.022)
  }
  line(a,bronzePatina,[[.081,2.312,.024],[.225,2.212,.077],[.211,1.367,.083],
    [.181,.944,.094],[.184,.603,.166],[.087,.429,.067]],.024,.085)
  const p:V=[.012,.834,.146]
  g.box(m.panel,p,[.317,.392,.191],a.cut)
  if(!fine)return
  for(const y of [.64,1.291,2.371,2.533,3.191]){
    const r=y<1?.172:y<1.4?.147:y<2.4?.142:y<3?.079:.042
    g.band(y===2.533?bronzePatina:scuff,c,y-.027,y+.036,r,.531*r,.006,n,upright)
  }
  for(const y of [1.361,.946]){
    g.pipe(iron,[.047,y,.042],[.208,y,.091],.029,10)
    ferrule(a,[y>1?.211:.181,y,.091],[0,1,0],.029)
  }
  const panel=add(p,[0,0,.112])
  stamp(a,iron,panel,front,clip(.276,.349,.033),.047,.012)
  bezel(a,add(panel,[0,.067,.011]),front,.225,.139,.024,.026,.014,zinc,m.glass)
  number(a,'023',add(panel,[0,.067,.00456]),front,.056)
  tag(a,add(panel,[0,-.062,.004]),front,.186,'warning')
  for(const s of signs)pinhead(a,add(panel,[s*.099,-.126,0]),front,.016)
  bleed(a,add(panel,[-.098,-.129,0]),front,.046,.031,iron)
}

/** Windward shell houses the heater and a folded secondary conductor.
 * A cowl keeps the return line clear of sliding ice. */
function heated(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  const pole:V=[.132,0,-.013]
  g.loft(m.inlay,[[.286,.287,.516,.066],[.463,.346,.561,.103],[1.002,.264,.418,.059],
    [1.873,.214,.266,.054,0,.076],[2.269,.14,.157,.049,0,.132]],axis,upright)
  g.band(iron,pole,2.047,2.462,.127,0,.016,n,upright)
  g.turn(m.panel,pole,[[2.273,.088],[2.328,.138],[2.576,.101],[2.628,.069]],n,upright)
  g.band(m.frame,pole,2.531,2.699,.106,0,.013,n,upright)
  g.pipe(slip,[.132,2.617,-.013],[.132,3.579,-.013],.067,n,.009)
  g.loft(m.panel,[[.875,.306,.445,.061],[.972,.342,.502,.089],
    [1.173,.322,.461,.074,0,.018],[1.986,.183,.206,.046,0,.079],[2.144,.159,.183,.056,0,.099]],axis,upright)
  for(const s of signs){
    const p:V=[.307*s+.041,1.025,.284],q:V=[.121*s+.09,2.07,.155]
    g.beam(s<0?m.inlay:m.trim,p,q,.069,.093,cut*.43)
    if(fine){
      g.box(m.frame,p,[.111,.134,.16],.012)
      bolt(a,add(p,[0,.019,.08]),front,.017)
      line(a,bluing,[p,[.263*s+.066,1.289,.323],[.191*s+.084,1.725,.231],q],.014,.059)
    }
  }
  for(let i=0;i<7;i++){
    const h=1.246+i*.067
    g.box(i===4?scuff:m.inlay,[.067,h,.282-.011*i],[.359-i*.013,.039,.123],cut*.29)
  }
  g.box(iron,[-.434,.632,.003],[.236,.421,.4],cut)
  line(a,m.trim,[[-.413,.551,-.002],[-.612,.842,-.003],[-.593,1.774,-.013],[-.224,2.114,-.013],[.084,2.164,-.013]],.057,.118)
  bushing(a,[-.599,1.221,-.009],[-.595,1.844,-.012],.111,5,m.inlay)
  const face:V=[.083,.663,.385]
  stamp(a,m.panel,face,front,clip(.637,.359,.058),.171,.017)
  if(!fine)return
  for(const y of [2.367,2.416,2.465])g.band(m.trim,pole,y-.014,y+.023,.136,.107,.005,n,upright)
  g.band(m.accent,pole,2.581,2.635,.112,.092,.008,n,upright)
  g.band(m.panel,pole,2.703,2.811,.069,.042,.007,n,upright)
  tag(a,spot(face,front,.13,.043,.004),front,.214,'warning')
  vents(a,spot(face,front,-.123,.012,.011),front,.223,.19,5,m.frame)
  for(const s of signs)bolt(a,add(face,[.228*s,-.103,0]),front,.024)
  bleed(a,add(face,[.228,-.104,0]),front,.041,.061,m.panel,salt)
  line(a,gasket,[[.261,.572,-.166],[.284,.768,-.359],[.214,1.711,-.337],[.132,2.091,-.144]],.024,.077)
  vents(a,[.041,.68,-.346],aft,.423,.184,4,zinc)
}

/** Triangulated tower keeps the grounding strip accessible. A separate
 * arrestor cartridge bridges the outboard service rack. */
function trestle(a:Stock){
  const {g,m,fine,facets:n,cut}=a
  const point=(s:number,h:number,j:number):V=>[s*(.434-.123*h),h,j*(.273-.073*h)]
  for(const s of signs)for(const j of signs){
    g.beam(j>0?m.tread:iron,point(s,.269,j),point(s,2.598,j),.082,.074,cut*.41)
    g.beam(iron,[s*.476,.256,j*.402],point(s,.931,j),.044,.052,cut*.33)
    for(let i=0;i<5;i++){
      const y=.353+.431*i,k=i%2?1:-1
      const a=s===1?point(k,y,j):point(j,y,k),b=s===1?point(-k,y+.431,j):point(j,y+.431,-k)
      g.beam(i===2&&j===1?rust:bluing,a,b,.048,.039,cut*.29)
    }
  }
  for(const y of [.441,1.317,2.154,2.532]){
    const [x,,z]=point(1,y,1)
    for(const j of signs) {
      g.box(iron,[0,y,z*j],[2*x+.101,.083,.069],cut*.44)
      g.box(m.tread,[x*j,y,0],[.072,.082,2*z+.061],cut*.39)
      if(fine)bolt(a,[x*j,y,z+.0345],front,.021)
    }
  }
  g.band(m.frame,axis,2.457,2.681,.188,0,.017,n,upright)
  g.band(m.panel,axis,2.591,2.741,.162,.101,.012,n,upright)
  g.pipe(bronzePatina,[0,2.608,0],[0,3.264,0],.083,n,.044)
  g.pipe(copperOxide,[0,3.089,0],[0,3.637,0],.046,n,.009)
  line(a,bronzePatina,[[.041,2.619,.03],[.149,2.545,.161],[.393,.527,.317],[.464,.367,.427]],.036,.109)
  const rod:V=[-.567,0,.035]
  for(const h of [1.317,2.154]){
    g.box(m.frame,[-.362,h,.039],[.548,.092,.142],cut*.36)
    g.band(iron,rod,h-.088,h+.076,.099,0,.011,n,upright)
  }
  bushing(a,[-.567,1.337,.035],[-.567,2.145,.035],.131,6,m.panel)
  line(a,copperOxide,[[-.567,2.203,.041],[-.511,2.342,.067],[-.074,2.627,.054]],.026,.081)
  line(a,gasket,[[-.567,1.257,.034],[-.55,.971,.125],[-.29,.547,.047],[-.043,.401,.042]],.032,.078)
  if(!fine)return
  for(const y of [.503,1.332,2.216]){
    const q:V=[.457-.121*y,y,.357-.077*y]
    g.box(scuff,q,[.152,.091,.134],.014)
    bolt(a,add(q,[-.04,0,.067]),front,.019)
  }
  g.band(iron,axis,3.13,3.265,.062,.032,.006,n,upright)
  const p:V=[-.126,.854,.292]
  g.box(m.inlay,add(p,[0,0,-.092]),[.343,.39,.174],cut)
  stamp(a,bitumen,p,front,clip(.272,.324,.039),.041,.009)
  tag(a,add(p,[0,.064,.004]),front,.23,'warning')
  for(const j of signs)bolt(a,add(p,[j*.077,-.091,0]),front,.021)
  vents(a,add(p,[-.18,0,-.103]),side(-1),.117,.149,4,zinc)
}
