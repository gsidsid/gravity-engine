/** Two pressure vessels, a swivelling twin-line reel and a cutting lance
 * docked in spring clips. The winter cradle encloses the delivery hoses. */
import { type Axes, type V, Y, Z, add } from '../../../vessel/geometry.ts'
import { type Stock, upright, front, across, signs, gasket, line } from '../stock.ts'
import {
  aft, bearing, bolt, braid, bronzePatina, chevrons, clip, cubic, ferrule, iron,
  number, pinhead, scuff, side, slip, spot, stamp, tag, vents, zinc,
} from '../precision.ts'
import { bitumen, bleed, bluing, carbon, copperOxide, patch, rust, salt } from '../aging.ts'
import { manometer } from '../overhead/pressure.ts'
import { truck } from './fittings.ts'

function reel(a:Stock,p:V,b:Axes) {
  const {g,m,fine,dust}=a,n=fine?18:9
  const q=(u:number,v:number,z:number)=>spot(p,b,u,v,z)
  g.band(iron,p,-.139,.072,.083,0,.006,n,b)
  g.band(m.frame,p,-.045,-.024,.185,.061,.004,n,b)
  g.band(zinc,p,.042,.085,.069,0,.006,n,b)
  for(const s of signs) {
    const theta=s*.927
    g.beam(m.trim,q(-.181*Math.cos(theta),-.181*Math.sin(theta),.061),
      q(.181*Math.cos(theta),.181*Math.sin(theta),.061),.037,s===1?.031:.026,a.cut*.3)
  }
  const steps=fine?92:36,turns=fine?5:3
  braid(a,Array.from({length:steps+1},(_,i):V=>{
    const t=i/steps,angle=t*2*Math.PI*turns,r=.089+.081*t
    return q(r*Math.cos(angle),r*Math.sin(angle),-.006+.032*t)
  }),fine?.013:.018,gasket,fine?7:5)
  g.band(bluing,p,.044,.071,.183,.165,0,n,b)
  if(fine){
    bearing(a,q(0,0,.084),b,.053,iron)
    g.beam(dust?rust:m.accent,q(0,0,.093),q(-.114,.033,.095),.021,.026,.004)
    g.pipe(bitumen,q(-.116,.033,.085),q(-.116,.033,.139),.016,8)
    for(const s of signs)pinhead(a,q(.173*s,0,.071),b,.007)
  }
}

function winter(a:Stock) {
  const {g,m,cut,fine}=a
  // An open front leaves the valve stems and both gauge faces accessible.
  // Deep side cheeks carry the hood down to the axle, with a hand rail aft.
  for(const s of signs){
    const b=side(s),x=.346*s
    stamp(a,m.inlay,[x,0,0],b,[[s*.23,.153],[-s*.029,.168],[-s*.099,.411],
      [-s*.115,1.426],[-s*.033,1.521],[s*.219,1.519]],.049,.011)
    g.beam(m.trim,[.303*s,.143,-.188],[.293*s,1.532,-.178],.064,.071,cut*.5)
    if(!fine)continue
    const q:V=[x,1.036,-.051]
    stamp(a,m.panel,spot(q,b,0,0,.014),b,clip(.248,.772,.041),.033,.007)
    for(const j of signs)bolt(a,spot(q,b,.064*j,.332,.014),b,.017)
    bleed(a,spot(q,b,.064,.324,.014),b,.037,.21,m.panel,salt)
    vents(a,spot(q,b,0,-.183,.029),b,.151,.267,6,m.inlay)
  }
  g.loft(m.panel,[[1.452,.248,.324,.052],[1.49,.292,.354,.069],[1.557,.271,.342,.063],[1.621,.166,.269,.071]],[0,0,-.046],upright)
  line(a,m.trim,[[.294,1.133,-.171],[.241,1.292,-.332],[-.241,1.292,-.332],[-.294,1.127,-.175]],.03,.072)
  g.band(gasket,[0,1.292,-.332],-.161,.166,.041,0,.006,12)
  g.box(iron,[0,.701,-.172],[.653,.914,.108],cut)
  g.box(m.frame,[0,.677,.192],[.622,.347,.147],cut)
  const q:V=[0,.683,.273]
  stamp(a,m.panel,q,front,clip(.588,.291,.044),.063,.014)
  if(fine){
    vents(a,[.022,1.518,-.339],aft,.371,.082,4,iron)
    tag(a,[-.107,.741,.277],front,.208,'pressure')
    vents(a,[.116,.648,.288],front,.216,.127,4,m.trim)
    for(const s of signs)bolt(a,[s*.241,.768,.273],front,.015)
    g.box(m.trim,[-.115,.632,.286],[.154,.04,.038],.006)
    chevrons(a,[0,1.488,.248],front,.373,.047,7,m.accent)
  }
  reel(a,[0,.711,-.266],aft)
}

function arid(a:Stock){
  const {g,m,cut,fine}=a
  for(const s of signs){
    line(a,iron,[[.268*s,.156,.217],[.329*s,.399,.172],[.302*s,.853,-.131],[.231*s,1.187,-.263]],.026,.086)
    g.beam(m.trim,[.235*s,.324,-.133],[.227*s,1.153,-.259],.082,.067,cut*.41)
  }
  line(a,zinc,[[.224,.913,-.187],[.196,1.231,-.351],[-.177,1.231,-.351],[-.218,.856,-.179]],.028,.083)
  g.pipe(bitumen,[-.128,1.231,-.351],[.121,1.231,-.351],.039,10)
  g.box(m.tread,[0,.632,-.209],[.514,.536,.205],cut)
  g.box(iron,[-.266,.711,-.004],[.091,.398,.362],cut)
  g.box(iron,[0,.606,.169],[.553,.103,.071],cut*.53)
  for(const s of signs)g.pipe(bronzePatina,[.127*s,.588,.22],[.127*s,.67,.212],.033,8)
  line(a,bitumen,[[.127,.614,.219],[-.151,.625,.236],[-.324,.642,.172],[-.324,.709,.091]],.018,.053)
  if(fine){
    patch(a,[.097,.718,-.312],aft,.248,.179,rust)
    vents(a,[-.123,.543,-.324],aft,.19,.166,5,iron)
    for(const s of signs)bolt(a,[.207*s,.611,.205],front,.02)
  }
  reel(a,[-.311,.712,-.006],side(-1))
}

function slope(a:Stock){
  const {g,m,cut,fine}=a
  line(a,m.trim,[[.263,1.133,-.137],[.213,1.413,-.281],[-.213,1.413,-.281],[-.263,1.133,-.137]],.027,.111)
  g.band(gasket,[0,1.413,-.281],-.123,.137,.037,0,.008,12,across)
  g.box(m.frame,[0,.484,-.189],[.527,.43,.162],cut)
  for(const s of signs){
    const x=.147*s
    g.box(iron,[x,.72,.176],[.069,.076,.179],cut*.37)
    g.beam(iron,[.279*s,.123,.185],[.261*s,.612,-.113],.047,.046,cut*.32)
    g.pipe(m.trim,[.254*s,.309,-.183],[-.194*s,.903,-.167],s>0?.019:.014,7)
    const h=s>0?1.558:1.286
    line(a,m.frame,[[.26*s,.82,-.119],[.286*s,h,-.044],[.022*s,h,-.044],[.023*s,.863,-.111]],.019,.063)
    if(fine){
      g.pipe(m.trim,[.094*s,h,-.044],[.18*s,h,-.044],.022,8)
      hingeClip(a,s,.812)
    }
  }
  if(fine){
    g.box(m.inlay,[0,.495,-.268],[.496,.359,.039],.009)
    vents(a,[.106,.496,-.306],aft,.182,.196,5,iron)
    number(a,'A32',[-.102,.518,-.2875],aft,.079)
    bleed(a,[.039,.645,-.2875],aft,.047,.21,m.inlay,carbon)
  }
  reel(a,[0,.721,.252],front)
}

function hingeClip(a:Stock,s:number,y:number) {
  const {g,m}=a,x=.227*s
  g.box(m.frame,[x,y,-.151],[.132,.113,.061],.008)
  g.pipe(slip,[x-.082,y,-.172],[x+.077,y,-.172],.024,9)
  bolt(a,[x,y+.043,-.182],aft,.014)
}

/** Fuel and oxygen stay upright, separately restrained. Gas hoses run from
 * the pressure regulators to the reel and out to the parked cutting lance. */
export function torch(a:Stock){
  const {g,m,fine,frost,dust,cut}=a,n=fine?18:8
  if(dust)truck(a,.353,-.187,.212,.136)
  else truck(a,.363,-.162,.142,.103)
  // The wide desert tyres need relieved deck corners. Carry the mast
  // inside the wheel cheeks and flare the toe beyond the axle.
  if(dust)g.loft(m.frame,[[-.257,.041,.269,.013],[.024,.043,.271,.009],
    [.108,.042,.332,.013],[.271,.039,.329,.017]],[0,.134,0],[Z,Y,[-1,0,0]])
  else g.box(m.frame,[0,.134,.021],[.621,.083,.532],cut*.59)
  g.box(iron,[0,.166,.274],[.603,.076,.047],cut*.46)
  if(fine)chevrons(a,[-.092,.166,.301],front,.302,.042,6,m.accent)
  for(const s of signs){
    const x=.151*s,z=.036
    const foot:V=[.251*s,0,.219]
    g.band(iron,foot,0,.141,.043,0,.009,n,upright)
    g.band(bitumen,foot,.003,.032,.061,.031,.004,8,upright)
    g.beam(m.inlay,[.227*s,.107,.225],[.226*s,.097,-.149],.051,.071,cut*.36)
    g.box(m.inlay,[(dust?.242:.263)*s,.653,-.119],[.071,1.102,.094],cut*.39)
    const h=s<0?(dust?.911:1.102):(frost?1.237:1.374),p:V=[x,h,z]
    const shell=s>0?copperOxide:dust?rust:m.inlay
    g.turn(shell,p,[
      [.158-h,0],[.168-h,.104],[.214-h,.129],[-.107,.13],[-.057,.119],[-.019,.089],[.011,.052],[.039,.048],[.041,0],
    ],n,upright)
    g.band(iron,p,.144-h,.238-h,.143,.097,.009,n,upright)
    g.band(bronzePatina,p,.027,.156,.034,0,.006,n,upright)
    g.band(zinc,p,.081,.122,.053,.023,.007,6,upright)
    g.band(iron,p,.133,.161,.062,.019,.007,n,upright)
    g.pipe(m.trim,add(p,[0,.082,0]),add(p,[0,.082,.127]),.031,n)
    manometer(a,add(p,[0,.079,.136]),front,.064)
    if(fine){
      g.pipe(zinc,add(p,[0,.046,.102]),add(p,[0,-.048,.169]),.021,n)
      g.band(s===1?m.inlay:bluing,p,-.241,-.193,.136,.112,.005,n,upright)
      g.band(iron,p,-.019,.041,.061,.041,.006,n,upright)
    }
    const pipe=s===1?bitumen:rust
    const source:V=[x,h+.068,.147]
    const target:V=frost?[.176*s,.825,.207]:dust?[.127*s,.659,.213]:[.072*s,.859,.297]
    g.pipe(bronzePatina,add(target,[0,.018,0]),add(target,[0,-.091,0]),.024,8)
    if(fine)ferrule(a,target,Y,.015)
    braid(a,cubic(source,add(source,[.14*s,-.092,.074]),[.314*s,.792,.274],target),.012,pipe,fine?8:5)
    if(frost) {
      g.band(m.panel,p,.241-h,-.147,.145,.084,.009,n,upright)
      for(let j=0;j<5;j++)g.band(j===3?zinc:m.trim,p,.319-h+j*.129,.361-h+j*.129,.149,.121,.004,n,upright)
    } else {
      for(const y of [.381,.808]) {
        g.band(dust?m.trim:iron,[x,y,z],-.039,.025,.141,.107,.004,n,upright)
        if(fine)g.box(dust?bluing:scuff,[x,y,.181],[.081,.051,.039],.004)
      }
    }
  }
  for(const y of [.387,.807])g.box(iron,[0,y,-.103],[.552,.092,.077],cut*.5)
  if(frost)winter(a)
  else if(dust)arid(a)
  else slope(a)
  g.pipe(bronzePatina,[.267,.309,.218],[.316,1.102,.232],.019,n)
  g.pipe(iron,[.274,.423,.219],[.294,.69,.223],.037,n)
  line(a,zinc,[[.316,1.089,.232],[.322,1.216,.241],[.411,1.237,.185]],.021,.054)
  const coupling:V=frost?[.107,.541,.209]:dust?[.128,.589,.222]:[.127,.714,.281]
  braid(a,cubic([.267,.319,.218],[.331,.047,.423],[.19,.523,.318],coupling),.016,gasket)
  for(const y of [.421,.694]){
    const x=.267+.062*(y-.309)
    g.box(m.frame,[x,y,.171],[.083,.054,.151],cut*.42)
    g.band(m.trim,[x,y,.225],-.029,.029,.046,.019,.004,10,upright)
    if(fine)pinhead(a,[x+.042,y,.189],side(1),.012)
  }
  if(fine) {
    ferrule(a,coupling,Y,.018)
    for(const s of signs) {
      g.box(iron,[s*.222,.119,-.162],[.092,.19,.137],.009)
      bolt(a,[s*.226,.122,-.23],aft,.019)
    }
    bolt(a,[.294,.517,.255],front,.012)
    g.pipe(m.trim,[.291,.491,.186],[.283,.716,.195],.011,8)
    g.box(m.frame,[.292,.642,.192],[.092,.058,.109],.009)
  }
}

